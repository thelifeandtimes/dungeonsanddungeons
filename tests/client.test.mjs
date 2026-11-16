import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {AssetQueue,validateBytes,blocked,nextCommand} from '../clients/web/core.mjs';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('shared outdoor coordinates; interior collision is art-independent',()=>{
 assert.equal(blocked('outdoor',3,3),false);assert.equal(blocked('outdoor',4,3),false);
 assert.equal(blocked('outdoor',5,2),true);assert.equal(blocked('outdoor',8,3),false);
 for(const zone of ['keep','dungeon']){assert.equal(blocked(zone,3,3),true);assert.equal(blocked(zone,2,2),false);}
});
test('reconnect command identity is stable and admission advances epoch',()=>{
 const s={epoch:3,seq:14,revision:8};const pending=nextCommand(s,'move','east');
 assert.deepEqual(JSON.parse(JSON.stringify(pending)),pending);
 assert.deepEqual(nextCommand(s,'admit'),{epoch:4,seq:1,expected:8,op:'admit',dir:''});
});
test('asset scheduler bounds work, prioritizes queued visibility, and deduplicates',async()=>{
 const started=[],release=new Map();const q=new AssetQueue(k=>{started.push(k);return new Promise(r=>release.set(k,r));},{concurrency:1,maxQueued:3,maxBytes:100});
 const a=q.request('a',100,2);assert.equal(q.request('a',100,0),a);
 const b=q.request('cosmetic',100,2);const c=q.request('visible',100,0);await tick();
 assert.deepEqual(started,['a']);release.get('a')();await a;await tick();
 assert.deepEqual(started,['a','visible']);release.get('visible')();await c;await tick();release.get('cosmetic')();await b;await tick();
 assert.equal(q.high,1);assert.equal(q.bytes,0);assert.equal(q.tasks.size,0);
});
test('queued and active cancellation frees the bounded queue',async()=>{
 const q=new AssetQueue((k,signal)=>new Promise((r,j)=>signal.addEventListener('abort',()=>j(new DOMException('Canceled','AbortError')))),{concurrency:1,maxQueued:1});
 const a=q.request('active',10).catch(e=>e.name);await tick();const b=q.request('queued',10).catch(e=>e.name);
 await assert.rejects(q.request('overflow',10),/queue full/);q.cancelExcept(new Set());
 assert.equal(await a,'AbortError');assert.equal(await b,'AbortError');await tick();assert.equal(q.tasks.size,0);assert.equal(q.bytes,0);
});
test('byte digest and dimensions gate trusted art; corruption is rejected',async()=>{
 const m=JSON.parse(await readFile(new URL('../assets/manifest.json',import.meta.url)));
 const b=await readFile(new URL('../assets/tiny.png',import.meta.url));const bytes=Uint8Array.from(b).buffer;
 await validateBytes(bytes,m.packs.tiny,m);
 const corrupt=bytes.slice(0);new Uint8Array(corrupt)[32]^=1;await assert.rejects(validateBytes(corrupt,m.packs.tiny,m),/digest/);
 await assert.rejects(validateBytes(bytes.slice(0,-1),m.packs.tiny,m),/size/);
 await assert.rejects(validateBytes(bytes,m.packs.tiny,{...m,width:128}),/dimensions/);
});
