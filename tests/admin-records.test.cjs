const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
function compile(file, mocks = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(path.join(__dirname,'..',file),'utf8'), {compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInThisContext('(function(exports,require){'+source+'\n})')(exports, name=>mocks[name]||require(name));
  return exports;
}
const {displayRecords,studentRecords,driverRecords,routeRecords,savedRecords}=compile('lib/records.ts');
const child = {id:'STU-001',name:'Asha',age:4,className:'Nursery',parentName:'Parent',parentEmail:'parent@example.com',accessStatus:'active',status:'waiting'};

test('valid records preserve identity, Firebase keys, and extra metadata',()=>{
  const result=studentRecords({'push-key':{...child,firebaseKey:'forged',absentUntil:10000}})[0];
  assert.equal(result.id,'STU-001');assert.equal(result.name,'Asha');assert.equal(result.firebaseKey,'push-key');assert.equal(result.absentUntil,10000);
});
test('missing fields and object-valued fields become safe display values',()=>{
  const [record]=studentRecords({child:{name:{first:'Asha'},parentName:{first:'Parent'},parentEmail:[],id:{id:'bad'},age:{years:4},className:true}});
  assert.equal(record.name,'Unnamed student');assert.equal(record.parentName,'');assert.equal(record.id,'');assert.equal(record.age,0);assert.equal(record.className,'');
  assert.equal(record.status,'waiting');assert.equal(record.accessStatus,'pending');
});
test('non-record metadata is skipped and empty snapshots are safe',()=>{
  for(const value of [null,undefined,'text',123]) assert.equal(displayRecords(value,'students').length,0);
  assert.equal(studentRecords({a:null,b:true,c:'text',d:[],valid:child}).length,1);
});
test('legacy numeric IDs and age strings remain readable without fabricating IDs',()=>{
  const [record]=studentRecords({one:{...child,id:123,age:'4'},two:{name:'Another child'}});
  assert.equal(record.id,'123');assert.equal(record.age,4);assert.equal(studentRecords({two:{name:'Another child'}})[0].id,'');
});
test('route stop lists tolerate legacy strings and malformed list members',()=>{
  assert.deepEqual(routeRecords({r:{name:'Morning',stops:' Nawala, , School Lane '}})[0].stops,['Nawala','School Lane']);
  assert.deepEqual(routeRecords({r:{name:'Morning',stops:['Nawala',null,{name:'bad'},42,'']}})[0].stops,['Nawala']);
  assert.deepEqual(routeRecords({r:{stops:{one:'Nawala'}}})[0].stops,[]);
});
test('corrupted local data and non-array local data cannot crash management',()=>{
  assert.equal(savedRecords('{broken','students').length,0);assert.equal(savedRecords('null','students').length,0);
  assert.equal(savedRecords(JSON.stringify([null,child]),'students').length,1);
});
test('malformed access status cannot grant access or throw during conversion',()=>{
  const [record]=displayRecords({one:{name:'Asha',accessStatus:{toString:null}}},'students');
  assert.equal(record.accessStatus,'pending');assert.equal(driverRecords({one:{status:{value:'active'}}})[0].status,'off-duty');
});
test('actual admin component reproduces the object-as-child crash and renders normalized records',()=>{
  let data={students:[{...child,name:{first:'Asha'}}],drivers:[],routes:[],loading:false,error:''};
  const Page=compile('app/admin/page.tsx',{
    'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},
    '@/components/dashboard-shell':{DashboardShell:({children})=>React.createElement('main',null,children)},
    '@/components/icons':require('lucide-react'),
    '@/components/use-firebase-data':{useFirebaseData:()=>data},
  }).default;
  assert.throws(()=>renderToStaticMarkup(React.createElement(Page)),/Objects are not valid as a React child/);
  data={students:studentRecords({bad:{name:{first:'Asha'},parentName:{name:'Parent'},age:{}},missing:{id:'STU-002'}}),drivers:driverRecords({bad:{name:[],status:{value:'active'}}}),routes:routeRecords({bad:{name:{name:'Route'},start:{place:'Home'},destination:[],driverId:{id:'DRV-1'}}}),loading:false,error:''};
  const output=renderToStaticMarkup(React.createElement(Page));assert.match(output,/Admin dashboard/);assert.match(output,/Unnamed student/);assert.match(output,/Unnamed route/);
});
