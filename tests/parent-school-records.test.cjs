const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
const React=require('react');
const rules=JSON.parse(fs.readFileSync('firebase.database.rules.json','utf8')).rules;
function snapshot(value){return{child:key=>snapshot(value?.[key]),val:()=>value??null};}
const data={users:{parentA:{role:'parent'},parentB:{role:'parent'},teacher:{role:'teacher'},admin:{role:'admin'},driver:{role:'driver'}},students:{childA:{parentUid:'parentA',accessStatus:'active'},childB:{parentUid:'parentB',accessStatus:'active'},revoked:{parentUid:'parentA',accessStatus:'revoked'},pending:{parentUid:'parentA',accessStatus:'pending'}}};
function evaluate(expression,uid,key){return new Function('auth','root','$studentKey',`return (${expression});`)(uid?{uid}:null,snapshot(data),key);}
for(const [branch,periodKey] of [['studentFees','$month'],['studentAttendance','$date']]){
  test(`${branch}: parent can read own active student's record only`,()=>{
    const recordRule=rules[branch][periodKey].$studentKey['.read'];
    assert.equal(evaluate(recordRule,'parentA','childA'),true);
    for(const [uid,key] of [['parentA','childB'],['parentB','childA'],['parentA','revoked'],['parentA','pending'],['parentA','missing'],['teacher','childA'],['driver','childA'],[null,'childA']])assert.equal(evaluate(recordRule,uid,key),false,`${uid}/${key}`);
    assert.equal(evaluate(rules[branch]['.read'],'parentA','childA'),false,'parent cannot enumerate all student records');
    assert.equal(rules[branch][periodKey]['.read'],undefined,'period read is not granted');
    assert.equal(rules[branch]['.write'],false,'parents cannot change teacher records');
    assert.equal(rules[branch][periodKey].$studentKey['.write'],undefined);
    assert.equal(evaluate(rules[branch]['.read'],'admin','childA'),true);
  });
}
function compile(file,mocks){const exports={};const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;vm.runInThisContext('(function(exports,require){'+source+'\n})')(exports,name=>mocks[name]||require(name));return exports;}
function nodes(element){if(!element)return[];if(Array.isArray(element))return element.flatMap(nodes);if(typeof element!=='object')return[];return[element,...nodes(element.props?.children)];}
function content(element){if(element==null)return'';if(Array.isArray(element))return element.map(content).join(' ');if(typeof element==='string'||typeof element==='number')return String(element);return content(element.props?.children);}
function harness(mobile=false){
  let cursor=0;const slots=[],effects=[],listeners=[];
  const session={user:{uid:'parentA'},role:'parent'};
  const fakeReact={...React,useState:initial=>{const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],next=>{slots[i]=typeof next==='function'?next(slots[i]):next;}];},useEffect:(effect,deps)=>{const i=cursor++,old=slots[i];if(!old||deps.some((d,j)=>d!==old.deps[j]))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:effect()};});}};
  const firebase={ref:(_,path)=>path,onValue:(path,callback,fail)=>{const entry={path,callback,fail,stopped:false};listeners.push(entry);return()=>{entry.stopped=true;};}};
  const mocks={react:fakeReact,'firebase/database':firebase,'@/lib/firebase':{database:{}},'./auth-provider':{useAuth:()=>session},'./auth':{useAuth:()=>session},'./firebase':{db:{}},'./theme':{C:{},s:{}},'@expo/vector-icons':{Ionicons:'icon'},'react-native':{View:'view',Text:'text',Pressable:'pressable',ActivityIndicator:'loading',StyleSheet:{create:value=>value}}};
  const Component=compile(mobile?'mobile/src/parent-school-records.tsx':'components/parent-school-records.tsx',mocks).ParentSchoolRecords;
  const children=[{firebaseKey:'childA',id:'STU-A',name:'Own child',parentUid:'parentA',accessStatus:'active',className:'Nursery'},{firebaseKey:'sibling',id:'STU-S',name:'Own sibling',parentUid:'parentA',accessStatus:'active',className:'Nursery'},{firebaseKey:'childB',id:'STU-B',name:'OTHER PARENT CHILD',parentUid:'parentB',accessStatus:'active'},{firebaseKey:'revoked',id:'STU-R',name:'REVOKED CHILD',parentUid:'parentA',accessStatus:'revoked'}];
  const props={students:children,tab:'fees'};
  function render(){cursor=0;const tree=Component(props);while(effects.length)effects.shift()();return tree;}
  const fee={due:12000,paid:8000,note:'Teacher payment note',updatedAt:1800000000000};
  const emit=()=>listeners.filter(l=>!l.stopped).forEach(l=>l.callback({val:()=>l.path.startsWith('studentFees')?fee:{status:'present',updatedAt:1800000000000}}));
  return{render,emit,props,listeners,session,fee};
}
for(const mobile of [false,true]){
 const name=mobile?'mobile':'web';
 test(`${name}: reads child-specific paths and displays teacher fee details read-only`,()=>{const h=harness(mobile);h.render();assert.equal(h.listeners.length,2);assert.ok(h.listeners.every(l=>l.path.endsWith('/childA')));h.emit();const tree=h.render(),text=content(tree);assert.ok(text.includes('12,000.00'));assert.ok(text.includes('8,000.00'));assert.ok(text.includes('4,000.00'));assert.ok(text.includes('Teacher payment note'));assert.ok(!text.includes('OTHER PARENT CHILD'));assert.ok(!text.includes('REVOKED CHILD'));assert.ok(!nodes(tree).some(n=>n.type==='form'));});
 test(`${name}: changing child hides previous fees and ignores late callbacks`,()=>{const h=harness(mobile);h.render();h.emit();let tree=h.render();assert.ok(content(tree).includes('Teacher payment note'));
  if(mobile)nodes(tree).find(n=>n.type==='pressable'&&content(n)==='Own sibling').props.onPress();else nodes(tree).find(n=>n.type==='select').props.onChange({target:{value:'sibling'}});
  const old=h.listeners.slice();tree=h.render();assert.ok(!content(tree).includes('Teacher payment note'));assert.ok(old.every(l=>l.stopped));old.forEach(l=>l.callback({val:()=>h.fee}));assert.ok(!content(h.render()).includes('Teacher payment note'));assert.ok(h.listeners.slice(-2).every(l=>l.path.endsWith('/sibling')));
 });
 test(`${name}: switching parent cannot display previous parent's data`,()=>{const h=harness(mobile);h.render();h.emit();assert.ok(content(h.render()).includes('Teacher payment note'));h.session.user={uid:'parentB'};const tree=h.render();assert.ok(!content(tree).includes('Teacher payment note'));assert.ok(h.listeners.slice(-2).every(l=>l.path.endsWith('/childB')));});
 test(`${name}: teacher attendance appears and permission failure clears fee data`,()=>{const h=harness(mobile);h.render();h.emit();let tree=h.render();if(mobile)nodes(tree).find(n=>n.type==='pressable'&&content(n)==='Attendance').props.onPress();else h.props.tab='attendance';tree=h.render();assert.ok(content(tree).toLowerCase().includes('present'));h.listeners.find(l=>!l.stopped).fail(Error('permission denied'));tree=h.render();assert.ok(content(tree).includes('Could not load'));assert.ok(!content(tree).includes('Teacher payment note'));assert.ok(!content(tree).includes('12,000.00'));});
}
