const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('compose.js', 'utf8');
const code = source.slice(source.indexOf('  const syncTimers = new Map();'), source.indexOf('  // 「我的詩歌」用'));
let resolvePush;
const history = [{id:'a'}, {id:'b'}];
const context = { state: {id:'a', rounds:[1]}, loggedIn:()=>true, loadHistory:()=>history, saveHistory:()=>true, saveState:()=>true, pushCloud:()=>new Promise(resolve=>{ resolvePush=resolve; }), window: {alert() {}}, isEn:()=>false, setTimeout: (fn)=>{queueMicrotask(fn); return 1;}, clearTimeout(){}, Promise, Map, JSON };
vm.createContext(context);
vm.runInContext(code + '\nthis.schedule = scheduleCloudSync;', context);
(async () => {
  context.schedule();
  await new Promise(resolve=>setImmediate(resolve));
  context.state = {id:'b', rounds:[1]};
  resolvePush('cloud-a');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(history[0].cloud_id, 'cloud-a');
  assert.equal(context.state.cloud_id, undefined);
})().catch(e=>{console.error(e); process.exitCode=1;});
