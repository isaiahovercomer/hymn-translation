const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const entries = new Map([['index.html', 'HOME'], ['./', 'HOME'], ['privacy.html', 'PRIVACY']]);
const cache = { put: async (key, value) => entries.set(typeof key === 'string' ? key : new URL(key.url).pathname.split('/').pop(), value.body), match: async key => { const name = typeof key === 'string' ? key : new URL(key.url).pathname.split('/').pop(); return entries.has(name) ? {body: entries.get(name)} : undefined; } };
let online = true;
const context = { URL, self: { registration: { scope: 'https://example.com/app/' }, location: {origin: 'https://example.com'}, addEventListener() {} }, caches: { open: async () => cache }, fetch: async request => { if (!online) throw Error('offline'); return {ok:true, body:'PRIVACY NEW', clone() { return this; }}; }, Response: class {} };
vm.runInNewContext(fs.readFileSync('sw.js', 'utf8'), context);
(async () => { await context.networkFirstNavigation({url:'https://example.com/app/privacy.html'}); online = false; assert.equal((await context.networkFirstNavigation({url:'https://example.com/app/index.html'})).body, 'HOME'); assert.equal((await context.networkFirstNavigation({url:'https://example.com/app/privacy.html'})).body, 'PRIVACY NEW'); })().catch(e => { console.error(e); process.exitCode = 1; });
