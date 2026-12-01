const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const src=fs.readFileSync('compose.js','utf8');
const code=src.slice(src.indexOf('  let saveTimer = null;'),src.indexOf('  function activeRound()'));
let alerts=[];
const ctx={state:{rounds:[1]},window:{alert:m=>alerts.push(m)},isEn:()=>false,localStorage:{setItem(){throw Error('quota')},getItem(){return '[]'}},STORE_KEY:'state',HIST_KEY:'history',HIST_MAX:30,clearTimeout(){},setTimeout(){},autoSaveHistory:()=>false};
vm.createContext(ctx);vm.runInContext(code+'\nthis.save=saveState;this.history=saveHistory;',ctx);
assert.equal(ctx.save(true),false); assert.equal(ctx.history([{versions:[1]}]),false); assert.equal(alerts.length,2);
ctx.localStorage.setItem=()=>{}; assert.equal(ctx.save(true),false); assert.equal(ctx.history([]),true);
console.log('compose storage: 4 cases passed');
