import {test} from 'node:test';import assert from 'node:assert/strict';import {HomeGateway} from '../clients/network/home.mjs';
const session='a'.repeat(32);
test('ambiguous browser HTTP failure reconciles the exact durable request',async()=>{
 let state={our:'~bud',host:'~nec',session,request:4,pending:null,receipt:null},posts=[];
 const gateway=new HomeGateway({fetcher:async(url,options)=>{
  assert.ok(url.startsWith('/apps/dungeons/hybrid/'));
  if(options.method==='POST'){const request=JSON.parse(options.body);posts.push(request);state={...state,request:request.request,receipt:{ok:true,reason:'accepted'}};throw Error('Response lost after home saved');}
  return{ok:true,json:async()=>structuredClone(state)};
 }});
 const receipt=await gateway.request('sync');assert.equal(receipt.ok,true);assert.equal(posts.length,1);assert.equal(posts[0].request,5);assert.equal(posts[0].session,session);assert.equal(gateway.metrics.retries,1);
});
test('reloaded client waits for a persisted pending outcome before allocating next sequence',async()=>{
 let state={our:'~bud',host:'~nec',session,request:5,pending:{kind:'checkpoint'},receipt:null},gets=0,posts=[];
 const gateway=new HomeGateway({fetcher:async(url,options)=>{
  if(options.method==='POST'){const request=JSON.parse(options.body);posts.push(request);state={...state,request:request.request,pending:null,receipt:{ok:true}};return{ok:true,json:async()=>({queued:true})};}
  else if(++gets===2)state={...state,pending:null,receipt:{ok:true}};
  return{ok:true,json:async()=>structuredClone(state),status:200};
 }});
 assert.equal((await gateway.request('sync')).ok,true);assert.equal(posts[0].request,6);assert.equal(posts[0].session,session);
});
test('default browser fetch retains the Window receiver',async()=>{
 const original=globalThis.fetch,calls=[];
 globalThis.fetch=async function(url){assert.equal(this,globalThis);calls.push(url);return{ok:true,json:async()=>({})};};
 try{const home=new HomeGateway();await home.refresh();const {NetworkArt}=await import('../clients/network/assets.mjs');await new NetworkArt().init();assert.equal(calls.length,2);}
 finally{globalThis.fetch=original;}
});

test('definitive HTTP refusal does not retry forever as ambiguous delivery',async()=>{
 let posts=0;const home=new HomeGateway({fetcher:async(url,options)=>{
  if(options.method==='POST'){posts++;return{ok:false,status:413};}
  return{ok:true,json:async()=>({host:'~nec',session,request:1,pending:null})};
 }});await assert.rejects(home.request('checkpoint',{batch:{}}),/Home HTTP 413/);assert.equal(posts,1);assert.equal(home.metrics.retries,0);
});
