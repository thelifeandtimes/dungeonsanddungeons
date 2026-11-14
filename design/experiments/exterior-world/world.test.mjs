import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CHUNK_SIZE, generateChunk, validateChunk, chunkAt, chunkKey, groundHeight, ChunkStream, localProvider, httpProvider, REVISION} from './world.mjs';

test('negative coordinates, world bounds, deterministic regeneration and continuous height', () => {
  assert.deepEqual(chunkAt(-.001, -24.001), [-1, -2]);
  assert.deepEqual(chunkAt(24, 0), [1, 0]);
  for (const [x,z] of [[0,0],[-64,-64],[63,63],[-23,11],[43,-51]]) {
    assert.deepEqual(generateChunk(x,z), generateChunk(x,z));
    assert.equal(validateChunk(generateChunk(x,z),x,z).cx,x);
  }
  assert.throws(()=>generateChunk(64,0)); assert.throws(()=>generateChunk(-65,0));
  for(const x of [-96,-24,0,24,96]) for (let z=-100;z<100;z+=3) assert.ok(Math.abs(groundHeight(x-1e-6,z)-groundHeight(x+1e-6,z))<1e-5);
  const malformed=generateChunk(0,0);malformed.objects[0].scale=Infinity;
  assert.throws(()=>validateChunk(malformed,0,0),/Invalid object/);
});

test('100 distant regions keep active, cache, request and mounted-resource counts bounded', async () => {
  let pending=0,maxPending=0;const handles=new Set();
  const provider=localProvider(()=>0);
  const stream=new ChunkStream({provider:async(...args)=>{pending++;maxPending=Math.max(maxPending,pending);try{return await provider(...args);}finally{pending--;}} ,
    mount:data=>{const handle={key:chunkKey(data.cx,data.cz)};handles.add(handle);return handle;},
    unmount:handle=>assert.ok(handles.delete(handle))});
  for(let n=0;n<100;n++) {
    stream.focus((-50+n)*CHUNK_SIZE+12,((n*7)%100-50)*CHUNK_SIZE+12);
    await stream.idle();
    assert.equal(stream.active.size,9);assert.equal(handles.size,9);
    assert.ok(stream.cache.size<=24);assert.equal(stream.errors.size,0);
  }
  assert.ok(maxPending<=2);assert.ok(stream.stats.retired>800);
  stream.dispose();assert.equal(handles.size,0);assert.equal(stream.cache.size,0);
});

test('nearby return reuses cached descriptions and world-edge residency is smaller',async()=>{
  const stream=new ChunkStream({provider:localProvider(()=>0)});
  stream.focus(12,12);await stream.idle();const original=stream.active.get('0,0').data;
  stream.focus(60,12);await stream.idle();const generated=stream.stats.generated;
  stream.focus(12,12);await stream.idle();assert.equal(stream.stats.generated,generated);
  assert.deepEqual(stream.active.get('0,0').data,original);assert.ok(stream.stats.cacheHits>=6);
  stream.focus(-64*24+.5,-64*24+.5);await stream.idle();assert.equal(stream.active.size,4);
  stream.dispose();
});

test('late replies after a jump never mount obsolete regions',async()=>{
  const waiting=[];const mounted=[];
  const stream=new ChunkStream({provider:(x,z)=>new Promise(resolve=>waiting.push(()=>resolve(generateChunk(x,z)))),mount:data=>mounted.push([data.cx,data.cz])});
  stream.focus(12,12);await Promise.resolve();
  stream.focus(500,500);
  for(let i=0;i<20;i++){while(waiting.length)waiting.shift()();await Promise.resolve();await Promise.resolve();await Promise.resolve();}
  await stream.idle();
  assert.equal(stream.active.size,9);assert.ok(mounted.every(([x,z])=>x>=19&&z>=19));
  assert.equal(stream.stats.cancelled,2);stream.dispose();
});

test('abort, failure, explicit retry, and unloaded collision boundaries',async()=>{
  const controller=new AbortController(),promise=localProvider(()=>50)(0,0,{signal:controller.signal});controller.abort();
  await assert.rejects(promise,{name:'AbortError'});
  const stream=new ChunkStream({provider:async()=>{throw new Error('Disconnected');}});
  stream.focus(12,14);await stream.idle();assert.equal(stream.errors.size,9);assert.equal(stream.active.size,0);
  assert.equal(stream.blocked(12,14),true);assert.equal(stream.pending.size,0);
  stream.provider=localProvider(()=>0);stream.retry();await stream.idle();assert.equal(stream.errors.size,0);
  assert.equal(stream.blocked(12,14),false);assert.equal(stream.blocked(8,4),true);assert.equal(stream.blocked(500,500),true);
  stream.dispose();
});

test('HTTP adapter requests exactly one revisioned chunk and validates the reply',async()=>{
  const controller=new AbortController();let request;
  const provider=httpProvider('/world/',async(url,options)=>{request={url,options};return{ok:true,json:async()=>generateChunk(-2,3)};});
  assert.deepEqual(await provider(-2,3,{signal:controller.signal}),generateChunk(-2,3));
  assert.equal(request.url,`/world/${REVISION}/-2/3.json`);assert.equal(request.options.signal,controller.signal);
  await assert.rejects(httpProvider('/world',async()=>({ok:false,status:503}))(0,0,{signal:controller.signal}),/503/);
});
