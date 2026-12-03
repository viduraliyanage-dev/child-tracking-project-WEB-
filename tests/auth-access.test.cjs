const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function compile(file, mocks) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInThisContext('(function(exports,require){'+source+'\n})')(exports, name => mocks[name] || require(name));
  return exports;
}
function harness(storedRole, options = {}) {
  const state = [], effects = [];
  let cursor = 0, authChanged, roleChanged, roleFailed, signouts = 0;
  const currentUser = {uid:'account-uid', email:'account@example.com'};
  const mocks = {
    react:{createContext:()=>({Provider:'provider'}), useState:initial=>{const i=cursor++; if (!(i in state)) state[i]=initial; return [state[i], value=>{state[i]=value}];}, useEffect:fn=>effects.push(fn)},
    'firebase/auth':{onAuthStateChanged:(_, cb)=>{authChanged=cb; return ()=>{};}, signInWithEmailAndPassword:async()=>({user:currentUser}), signOut:async()=>{signouts++; authChanged(null);}},
    'firebase/database':{ref:(_, path)=>{assert.equal(path,'users/account-uid/role');return path;},get:async()=>{if(options.readError)throw Error('permission denied');return {val:()=>storedRole};},onValue:(_,cb,fail)=>{roleChanged=cb;roleFailed=fail;return ()=>{};}},
    '@/lib/firebase':{auth:{},database:{},firebaseReady:true}
  };
  const {AuthProvider} = compile('components/auth-provider.tsx',mocks);
  const render=()=>{cursor=0;return AuthProvider({children:null}).props.value;};
  const session=render(); effects[0]();
  return {session, render, restore:()=>{authChanged(currentUser);roleChanged({val:()=>storedRole});}, changeRole:r=>roleChanged({val:()=>r}), failRole:()=>roleFailed(Error('denied')), get signouts(){return signouts;}};
}
test('parent, driver, absent and malformed roles cannot log in as admin', async()=>{
  for(const role of ['parent','teacher','driver',null,{role:'admin'}]) {
    const h=harness(role);
    await assert.rejects(h.session.login('parent@example.com','secret','admin'),/does not have admin access/);
    assert.equal(h.signouts,1); assert.equal(h.render().role,null); assert.equal(h.render().user,null);
  }
});
test('admin, parent and teacher logins accept only their stored role',async()=>{
  for(const role of ['admin','parent','teacher']) {
    const h=harness(role);await h.session.login('account@example.com','secret',role);
    assert.equal(h.render().role,role);assert.equal(h.signouts,0);
  }
  const h=harness('admin');await assert.rejects(h.session.login('account@example.com','secret','parent'),/does not have parent access/);
});
test('database failure denies login and signs out',async()=>{
  const h=harness('admin',{readError:true});await assert.rejects(h.session.login('account@example.com','secret','admin'),/permission denied/);
  assert.equal(h.signouts,1);assert.equal(h.render().role,null);
});
test('reload restores database role and revocation removes admin access',()=>{
  const h=harness('admin');h.restore();assert.equal(h.render().role,'admin');assert.equal(h.render().loading,false);
  h.changeRole('parent');assert.equal(h.render().role,'parent');h.failRole();assert.equal(h.render().role,null);
});
test('admin layout hides children and redirects unauthorized sessions',()=>{
  for(const session of [{loading:true,role:null},{loading:false,role:null},{loading:false,role:'parent'},{loading:false,role:'admin'}]) {
    const redirects=[],effects=[];
    const {default:Layout}=compile('app/admin/layout.tsx',{'react':{useEffect:fn=>effects.push(fn)},'next/navigation':{useRouter:()=>({replace:path=>redirects.push(path)})},'@/components/auth-provider':{useAuth:()=>session}});
    const result=Layout({children:'PRIVATE ADMIN CONTENT'});effects[0]();
    assert.equal(result.props.children==='PRIVATE ADMIN CONTENT',session.role==='admin'&&!session.loading);
    assert.equal(redirects.length,!session.loading&&session.role!=='admin'?1:0);
  }
});
