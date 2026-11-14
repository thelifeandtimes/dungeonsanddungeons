import {test} from 'node:test';import assert from 'node:assert/strict';
import {NetworkClient} from '../clients/network/client.mjs';import {actor,initial} from '../clients/network/rules.mjs';
const session='a'.repeat(32);
function gateway(){
 const listeners=new Set(),requests=[];
 return{listeners,requests,state:null,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},emit(state){this.state=state;for(const fn of listeners)fn(state);},stop(){},request(kind,data){return new Promise(resolve=>requests.push({kind,data,resolve}));}};
}
function home(epoch,leased=true){return{our:'~bud',host:'~nec',session,signals:[],replica:{revision:1,value:actor(session)},room:{world:{...initial(),epoch,players:{'~bud':actor(session)}},lease:leased?{holder:'~bud',session,epoch,expires:Date.now()+30000}:null}};}
const settle=()=>new Promise(r=>setTimeout(r,0));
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
 assert.equal(client.state.epoch,2);assert.equal(client.state.players['~bud'].x,1);assert.equal(client.metrics.corrections,1);assert.equal(client.flushing,false);client.close();
});
