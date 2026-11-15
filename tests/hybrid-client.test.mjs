import {test} from 'node:test';import assert from 'node:assert/strict';
import {NetworkClient} from '../clients/network/client.mjs';import {actor,initial} from '../clients/network/rules.mjs';
const session='a'.repeat(32);
function gateway(){
 const listeners=new Set(),requests=[];
 return{listeners,requests,state:null,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},emit(state){this.state=state;for(const fn of listeners)fn(state);},stop(){},request(kind,data){return new Promise(resolve=>requests.push({kind,data,resolve}));}};
}
function home(epoch,leased=true){return{our:'~bud',host:'~nec',session,signals:[],replica:{revision:1,value:actor(session)},room:{world:{...initial(),epoch,players:{'~bud':actor(session)}},lease:leased?{holder:'~bud',session,epoch,expires:Date.now()+30000}:null}};}
const settle=()=>new Promise(r=>setTimeout(r,0));
test('idle participant refreshes the cached lease without tearing down its healthy RTC channel',async()=>{
 const g=gateway(),c=new NetworkClient({gateway:g});c.links.connect=async()=>{};let probes=0;c.links.heartbeat=()=>probes++;
 const h=home(1);h.room.lease.holder='~nec';h.room.lease.expires=Date.now()+8000;g.emit(h);
 c.maintainConnection(10000);c.maintainConnection(11000);
 assert.equal(g.requests.length,1);assert.equal(g.requests[0].kind,'sync');assert.equal(c.awaitingSnapshot,undefined);
 h.room.lease.expires=Date.now()+28000;g.emit(h);g.requests[0].resolve({ok:true,room:h.room});await settle();
 c.maintainConnection(16000);assert.equal(g.requests.length,1);assert.equal(probes,3);assert.equal(c.state.epoch,1);c.close();
});
test('browser reload recovers through a new committed epoch before simulation starts',async()=>{
 const g=gateway(),client=new NetworkClient({gateway:g});g.emit(home(1));assert.equal(g.requests[0].kind,'recover');assert.equal(client.simulator,null);
 g.emit(home(2));assert.equal(client.simulator,null,'broadcast alone cannot finish our control request');g.requests[0].resolve({ok:true,room:g.state.room});await settle();assert.equal(client.simulator.live.epoch,2);
 g.emit(home(3));assert.equal(client.simulator,null,'a different browser recovery fences this page');assert.equal(g.requests.length,1,'a fenced page cannot enter an automatic recovery loop');client.close();
});
test('claim waits for application receipt, not an observed lease broadcast',async()=>{
 const g=gateway(),client=new NetworkClient({gateway:g});g.emit(home(0,false));const claiming=client.claim();assert.equal(g.requests[0].kind,'claim');g.emit(home(1));assert.equal(client.simulator,null);
 g.requests[0].resolve({ok:true,room:g.state.room});await claiming;assert.equal(client.simulator.live.epoch,1);client.close();
});
test('inactive expedition does not restart a simulator from its old lease',()=>{
 const g=gateway(),client=new NetworkClient({gateway:g}),h=home(2);h.room.world.players['~bud'].active=false;g.emit(h);assert.equal(g.requests.length,0);assert.equal(client.simulator,null);client.close();
});

test('epoch recovery counts rollback of already accepted provisional inputs',()=>{
 const g=gateway(),client=new NetworkClient({gateway:g});const h=home(1,false);g.emit(h);
 client.state.players['~bud'].seq=3;client.state.tick=3;const recovered=home(2,false);recovered.room.world.players['~bud'].seq=1;recovered.room.world.tick=1;g.emit(recovered);
 assert.equal(client.metrics.corrections,1);assert.equal(client.metrics.rollbacks[0].inputs,2);assert.equal(client.state.players['~bud'].seq,1);client.close();
});

test('checkpoint rejection pauses then fences provisional state through recovery',async()=>{
 const g=gateway(),client=new NetworkClient({gateway:g});g.emit(home(0,false));const claimed=client.claim();g.emit(home(1));g.requests[0].resolve({ok:true,room:g.state.room});await claimed;
 client.simulator.enqueue({ship:'~bud',session,seq:1,op:'move',dir:'east'});client.simulator.tick();client.state=client.simulator.live;const old=client.simulator;
 const committing=client.checkpoint();g.requests[1].resolve({ok:false,reason:'claim-mismatch',room:g.state.room});await settle();
 assert.equal(old.paused,'checkpoint-rejected');assert.equal(g.requests[2].kind,'recover');g.emit(home(2));g.requests[2].resolve({ok:true,room:g.state.room});await committing;
 assert.equal(client.state.epoch,2);assert.equal(client.state.players['~bud'].x,4);assert.equal(client.metrics.corrections,1);assert.equal(client.flushing,false);client.close();
});

test('reconnecting a healthy host preserves its simulator and provisional input',async()=>{
 const g=gateway(),client=new NetworkClient({gateway:g});g.emit(home(0,false));const claimed=client.claim();g.emit(home(1));g.requests[0].resolve({ok:true,room:g.state.room});await claimed;
 const original=client.simulator;original.enqueue({ship:'~bud',session,seq:1,op:'move',dir:'east'});original.tick();
 const resumed=client.reconnect();assert.equal(g.requests[1].kind,'sync');g.requests[1].resolve({ok:true,room:g.state.room});await settle();
 assert.equal(g.requests.length,2,'visibility recovery must not fence a healthy host');await resumed;
 assert.equal(client.simulator,original);assert.equal(client.simulator.live.players['~bud'].x,5);client.close();
});

test('reconnect claims an expired lease rather than dialing a dead simulator',async()=>{
 const g=gateway(),client=new NetworkClient({gateway:g});client.links.connect=async()=>assert.fail('must claim an expired lease before dialing');
 const h=home(1);h.room.lease.holder='~nec';h.room.lease.expires=Date.now()-1000;g.emit(h);
 const resumed=client.reconnect();g.requests[0].resolve({ok:true,room:g.state.room});await settle();
 assert.equal(g.requests[1]?.kind,'claim');g.emit(home(2));g.requests[1].resolve({ok:true,room:g.state.room});await resumed;
 assert.equal(client.simulator.live.epoch,2);client.close();
});

test('unanswered movement unlocks and resumes after the simulator lease expires',async()=>{
 const g=gateway(),client=new NetworkClient({gateway:g});client.links.connect=async()=>{};
 const h=home(1);h.room.lease.holder='~nec';g.emit(h);client.links.send=()=>true;
 const movement=client.send('move','east');assert.ok(client.pending);
 h.room.lease.expires=Date.now()-1;g.emit(h);client.tick();
 assert.equal((await movement).reason,'reconnecting');assert.equal(client.pending,null);
 assert.equal(g.requests[0].kind,'sync');g.requests[0].resolve({ok:true,room:g.state.room});await settle();
 assert.equal(g.requests[1].kind,'claim');g.emit(home(2));g.requests[1].resolve({ok:true,room:g.state.room});await client.reconnecting;
 assert.equal(client.simulator.live.epoch,2);client.close();
});

test('reconnected participant waits for a live snapshot before allocating another input',async()=>{
 const g=gateway(),client=new NetworkClient({gateway:g});client.links.connect=async()=>{};client.links.send=()=>true;
 const h=home(1);h.room.lease.holder='~nec';g.emit(h);
 const restored=client.reconnect();g.requests[0].resolve({ok:true,room:g.state.room});await restored;
 assert.equal((await client.send('move','east')).reason,'reconnecting');assert.equal(client.pending,null);
 client.receive('~nec',{type:'state',version:2,map:2,epoch:1,tick:1,committedTick:1,players:{'~bud':{...actor(session),seq:1,x:2}},receipts:[],event:1});
 const movement=client.send('move','east');assert.equal(client.pending.input.seq,2);
 client.receipt({ship:'~bud',seq:2,accepted:true});assert.equal((await movement).accepted,true);client.close();
});

test('late admission into a provisional cell reconciles before exposing overlapping actors',async()=>{
 const g=gateway(),c=new NetworkClient({gateway:g});g.emit(home(0,false));const acquired=c.claim();g.emit(home(1));g.requests[0].resolve({ok:true,room:g.state.room});await acquired;
 c.simulator.enqueue({ship:'~bud',session,seq:1,op:'move',dir:'east'});c.simulator.tick();c.state=c.simulator.live;
 const h=home(1);h.room.world.players['~zod']={...actor('b'.repeat(32)),x:5};g.emit(h);
 assert.equal(c.simulator.paused,'admission-reconcile');assert.equal(g.requests[1].kind,'recover');assert.equal(c.state.players['~zod'],undefined);
 const next=structuredClone(h);next.room.world.epoch=2;g.emit(next);g.requests[1].resolve({ok:true,room:next.room});await settle();
 assert.equal(c.state.players['~bud'].x,4);assert.equal(c.state.players['~zod'].x,5);c.close();
});
