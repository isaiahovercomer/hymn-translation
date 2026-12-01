const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('compose.js', 'utf8');
const code = source.slice(source.indexOf('  // ---- 雲端同步：'), source.indexOf('  // ---- 本機版本紀錄'));
const tick = () => new Promise(resolve => setImmediate(resolve));
function setup() {
 let records = [], updates = [], alerts = [], answers = [], nextId = 0;
 const snap = title => ({id:'a',form:{title,lang:'zh'},rounds:[{result:{title}}]});
 const account = {isLoggedIn:()=>true, createCloud:async()=>({id:'cloud-a',version:1}), updateCloud:async(id,body)=>{updates.push({id,body}); return {version:body.base_version+1};}, getCloud:async()=>({version:2,data:{snapshot:snap('remote')}})};
 const ctx = {window:{HymnAccount:account,alert:x=>alerts.push(x),confirm:()=>answers.shift() || false,addEventListener(){}}, state:snap('local'), loadHistory:()=>JSON.parse(JSON.stringify(records)), saveHistory:x=>(records=JSON.parse(JSON.stringify(x)),true), saveState:()=>true, pushLocalVersion:()=>[], lineText:()=>'', tc:()=>'', isEn:()=>false, defaultForm:()=>({}), uuid:()=>`backup-${++nextId}`, location:{}, setTimeout:()=>1,clearTimeout(){},Map,Promise,JSON,Date};
 vm.createContext(ctx); vm.runInContext(code+'\nthis.save=autoSaveHistory; this.retry=syncLocalToCloud; this.open=openEntry; this.sync=syncDraft;',ctx);
 return {ctx,account,alerts,updates,answers,get records(){return records},set records(x){records=x}};
}
(async()=>{
 {
  const t=setup(); t.ctx.save(); await t.ctx.retry(); assert.equal(t.records[0].cloud_version,1); assert.equal(t.records[0].pending_sync,false);
  t.ctx.state.form.title='changed'; const update=t.account.updateCloud; t.account.updateCloud=async(id,body)=>{ t.updates.push({id,body}); throw Error('offline'); }; t.ctx.save(); await t.ctx.retry();
  assert.equal(t.records[0].pending_sync,true); assert.equal(t.updates.at(-1).body.base_version,1); assert.ok(t.alerts.length);
  t.account.updateCloud=update; await t.ctx.retry(); assert.equal(t.records[0].pending_sync,false); assert.equal(t.records[0].cloud_version,2);
 }
 {
  const t=setup(); let resolve; t.account.createCloud=()=>new Promise(r=>resolve=r); t.ctx.save(); const first=t.ctx.retry(); await tick();
  t.ctx.state={id:'b',form:{title:'second'},rounds:[{result:{title:'second'}}]}; resolve({id:'cloud-a',version:1}); await first;
  assert.equal(t.records[0].cloud_id,'cloud-a'); assert.equal(t.ctx.state.cloud_id,undefined);
 }
 {
  const t=setup(); t.ctx.save(); await t.ctx.retry(); t.ctx.state.form.title='offline'; t.ctx.save();
  t.account.getCloud=async()=>({version:3,data:{snapshot:{id:'a',form:{title:'remote'},rounds:[{result:{title:'remote'}}]}}});
  await t.ctx.open({id:'a',cloud_id:'cloud-a'}); assert.equal(t.ctx.state.form.title,'offline'); assert.equal(t.records[0].pending_sync,true);
  t.answers.push(true); await t.ctx.open({id:'a',cloud_id:'cloud-a'}); assert.equal(t.ctx.state.form.title,'remote'); assert.equal(t.records.find(x=>x.id.startsWith('backup-')).snapshot.form.title,'offline');
 }
 {
  const t=setup(); t.ctx.save(); await t.ctx.retry(); t.ctx.state.form.title='offline'; t.ctx.save(); t.account.updateCloud=async()=>{throw Object.assign(Error('conflict'),{status:409,data:{current_version:9}})};
  await t.ctx.retry(); assert.equal(t.records[0].sync_conflict,true); assert.equal(t.records[0].pending_sync,true); assert.equal(t.records[0].snapshot.form.title,'offline');
 }
 {
  const t=setup(); t.ctx.save(); t.records[0].cloud_id='legacy'; delete t.records[0].cloud_version; await t.ctx.retry();
  assert.equal(t.updates.length,0); assert.equal(t.records[0].sync_conflict,true);
 }
 {
  const t=setup(); t.ctx.save(); await t.ctx.retry(); t.ctx.state.form.title='one'; t.ctx.save(); let finish; let calls=0;
  t.account.updateCloud=async(id,body)=>{calls++; if(calls===1) await new Promise(r=>finish=r); return {version:body.base_version+1};};
  const first=t.ctx.sync('a'); await tick(); t.ctx.state.form.title='two'; t.ctx.save(); const second=t.ctx.sync('a'); await tick(); assert.equal(calls,1); finish(); await Promise.all([first,second]);
  assert.equal(calls,2); assert.equal(t.records[0].pending_sync,false); assert.equal(t.records[0].snapshot.form.title,'two');
 }
 console.log('compose sync: 6 cases passed');
})().catch(e=>{console.error(e);process.exitCode=1});
