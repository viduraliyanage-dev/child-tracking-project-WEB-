const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function compile(file, mocks={}) {
  const exports={};
  const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInThisContext('(function(exports,require){'+source+'\n})')(exports,name=>mocks[name]||require(name));
  return exports;
}
function harness(role='teacher', options={}) {
  const values={'users/caller/role':role,'teachers/caller/active':options.active!==false,students:{child:{id:'STU-001',name:'Asha',className:'Nursery',parentName:'Parent',parentEmail:'parent@example.com',phone:'0710000000',parentUid:'private-uid',address:'private address'}},'students/child':{id:'STU-001'},...options.values};
  const writes=[], calls=[];
  const adminDb={ref:(path='')=>({get:async()=>({val:()=>values[path]??null,exists:()=>values[path]!=null}),set:async value=>writes.push({path,value}),update:async value=>writes.push({path,value})})};
  const adminAuth={verifyIdToken:async(token,revoked)=>{assert.equal(revoked,true);if(options.badToken)throw Error('invalid');return {uid:'caller'};},getUserByEmail:async()=>{if(options.existing)return options.existing;throw {code:'auth/user-not-found'};},getUser:async uid=>({...options.existing,uid}),createUser:async payload=>{calls.push(['create',payload]);return {uid:'new-teacher'};},updateUser:async(uid,payload)=>calls.push(['update',uid,payload]),setCustomUserClaims:async(uid,payload)=>calls.push(['claims',uid,payload]),revokeRefreshTokens:async uid=>calls.push(['revoke',uid])};
  const auth=compile('lib/staff-auth.ts',{'@/lib/firebase-admin':{adminServices:()=>({adminAuth,adminDb})}});
  const classroom=compile('lib/classroom.ts',{'./staff-auth':auth});
  const mocks={'@/lib/staff-auth':auth,'@/lib/classroom':classroom,'@/lib/records':compile('lib/records.ts')};
  return {classroom:compile('app/api/classroom/route.ts',mocks),teachers:compile('app/api/teachers/route.ts',mocks),writes,calls};
}
const request=(path='classroom',body,token='token')=>new Request(`http://localhost/api/${path}?date=2026-11-13&month=2026-11`,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
const attendance={action:'attendance',studentKey:'child',date:'2026-11-13',month:'2026-11',status:'present'};

test('classroom rejects anonymous, parent, driver, disabled teacher and invalid token requests',async()=>{
  for(const [role,options,token,status] of [['teacher',{},'',401],['parent',{},'t',403],['driver',{},'t',403],['teacher',{active:false},'t',403],['admin',{badToken:true},'t',401]]) {
    const h=harness(role,options);
    assert.equal((await h.classroom.GET(request('classroom',undefined,token))).status,status);
    assert.equal((await h.classroom.POST(request('classroom',attendance,token))).status,status);assert.equal(h.writes.length,0);
  }
});
test('teacher receives only classroom student and parent contact fields',async()=>{
  const h=harness(),response=await h.classroom.GET(request()),body=await response.json();
  assert.equal(response.status,200);assert.equal(body.students[0].parentEmail,'parent@example.com');
  assert.equal(body.students[0].key,'child');assert.equal(body.students[0].parentUid,undefined);assert.equal(body.students[0].address,undefined);
});
test('teacher attendance writes are dated and attributed to verified caller',async()=>{
  const h=harness();assert.equal((await h.classroom.POST(request('classroom',attendance))).status,200);
  assert.equal(h.writes[0].path,'studentAttendance/2026-11-13/child');assert.equal(h.writes[0].value.updatedBy,'caller');assert.equal(h.writes[0].value.status,'present');
});
test('fee records persist due, paid and monthly balance data',async()=>{
  const h=harness();assert.equal((await h.classroom.POST(request('classroom',{...attendance,action:'fee',due:12000,paid:8000,note:'Partial payment'}))).status,200);
  assert.equal(h.writes[0].path,'studentFees/2026-11/child');assert.equal(h.writes[0].value.due-h.writes[0].value.paid,4000);assert.equal(h.writes[0].value.updatedBy,'caller');
});
test('invalid date, path, status, deleted student and invalid fees cannot write',async()=>{
  for(const patch of [{date:'2026-02-30'},{month:'2026-13'},{studentKey:'../users'},{studentKey:'missing'},{status:'boarded'},{action:'fee',due:-1,paid:0},{action:'fee',due:20,paid:21},{action:'fee',due:'20',paid:0},{action:'fee',due:10.123,paid:0}]) {
    const h=harness();const response=await h.classroom.POST(request('classroom',{...attendance,...patch}));assert.ok([400,404].includes(response.status),JSON.stringify(patch));assert.equal(h.writes.length,0);
  }
});
test('teacher and parent cannot create or list teacher accounts',async()=>{
  for(const role of ['parent','teacher']){const h=harness(role);assert.equal((await h.teachers.GET(request('teachers'))).status,403);assert.equal((await h.teachers.POST(request('teachers',{name:'Teacher',email:'teacher@example.com',password:'secret123'}))).status,403);assert.equal(h.calls.length,0);}
});
test('admin creates teacher account without saving the initial password in database',async()=>{
  const h=harness('admin');assert.equal((await h.teachers.POST(request('teachers',{name:'New Teacher',email:'Teacher@example.com',phone:'0710000000',password:'secret123',active:true}))).status,200);
  assert.equal(h.calls[0][0],'create');assert.equal(h.calls[0][1].email,'teacher@example.com');assert.equal(h.writes[0].value['users/new-teacher/role'],'teacher');assert.ok(!JSON.stringify(h.writes).includes('secret123'));
});
test('existing parent and admin accounts cannot be converted into teacher accounts',async()=>{
  for(const role of ['admin','parent']){const h=harness('admin',{existing:{uid:'existing',email:'teacher@example.com'},values:{'users/existing/role':role}});assert.equal((await h.teachers.POST(request('teachers',{name:'Teacher',email:'teacher@example.com',password:'secret123'}))).status,409);assert.equal(h.calls.length,0);assert.equal(h.writes.length,0);}
});
test('admin can disable and reenable an existing teacher account',async()=>{
  for(const active of [false,true]) {
    const h=harness('admin',{existing:{uid:'existing',email:'teacher@example.com',customClaims:{role:'teacher'}},values:{'users/existing/role':active?null:'teacher','teachers/existing':{active:false}}});
    assert.equal((await h.teachers.POST(request('teachers',{uid:'existing',name:'Teacher',email:'teacher@example.com',active}))).status,200);
    assert.equal(h.writes[0].value['users/existing/role'],active?'teacher':null);assert.ok(h.calls.some(c=>c[0]==='update'&&c[2].disabled===!active));if(!active)assert.ok(h.calls.some(c=>c[0]==='revoke'));
  }
});
test('admin cannot create a teacher with missing or short initial password',async()=>{
  for(const password of ['', '123']){const h=harness('admin');assert.equal((await h.teachers.POST(request('teachers',{name:'Teacher',email:'teacher@example.com',password}))).status,400);assert.equal(h.calls.length,0);}
});
