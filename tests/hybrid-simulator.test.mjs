import {test} from 'node:test';import assert from 'node:assert/strict';
import {initial,actor,replay} from '../clients/network/rules.mjs';import {Simulator} from '../clients/network/simulator.mjs';
const session='a'.repeat(32),base=()=>({...initial(),epoch:1,players:{'~bud':actor(session)}}),input=seq=>({ship:'~bud',session,seq,op:'move',dir:'east'});
test('live outcomes precede bounded checkpoints; duplicate input has no extra movement',()=>{
 const s=new Simulator(base());assert.equal(s.enqueue(input(1)).queued,true);assert.equal(s.enqueue(input(2)).reason,'sequence-gap');s.tick();assert.equal(s.live.players['~bud'].x,5);assert.equal(s.committed.players['~bud'].x,4);assert.equal(s.enqueue(input(1)).duplicate,true);
 const batch=s.batch();assert.equal(s.batch(),null);s.enqueue(input(2));s.tick();s.commit(replay(base(),batch).state);assert.equal(s.live.players['~bud'].x,6);assert.equal(s.history.length,1);
});
test('unsaved wall time and ticks pause simulation; confirmed commit permits progress',()=>{
 let now=0;const s=new Simulator(base(),{clock:()=>now});s.tick({heartbeat:true});const b=s.batch();now=6001;assert.equal(s.tick(),null);assert.equal(s.paused,'persistence-stalled');s.commit(replay(base(),b).state);assert.equal(s.paused,null);s.tick();
 for(let i=0;i<100;i++)s.tick({heartbeat:true});assert.equal(s.live.tick-s.committed.tick,80);assert.equal(s.highWater,80);
});
test('new epoch fences speculative suffix and pending inputs on simulator recovery',()=>{
 const s=new Simulator(base());s.enqueue(input(1));s.tick();s.enqueue(input(2));s.reconcile({...base(),epoch:2});assert.equal(s.live.players['~bud'].x,4);assert.equal(s.queue.size,0);assert.equal(s.history.length,0);assert.equal(s.corrections,1);
});
test('admission during a checkpoint rebases the public roster without trusting positions',()=>{
 const s=new Simulator(base());s.enqueue(input(1));s.tick();s.batch();const updated=base();updated.players['~zod']=actor('b'.repeat(32));s.reconcile(updated);assert.equal(s.live.players['~bud'].x,5);assert.ok(s.live.players['~zod']);assert.equal(s.batch().claim['~zod'].x,4);
});
test('idle browser suspension does not invent unsaved age or permanently pause a fresh checkpoint',()=>{
 let now=0;const s=new Simulator(base(),{clock:()=>now});now=30000;assert.ok(s.tick({heartbeat:true}));assert.equal(s.paused,null);now=37000;assert.equal(s.tick(),null);assert.equal(s.paused,'persistence-stalled');s.reconcile({...base(),epoch:2});assert.equal(s.paused,null);assert.ok(s.tick());
});

test('eight busy actors split checkpoints at the input budget without losing a frame',()=>{
 const state={...initial(),epoch:1,players:Object.fromEntries(['~bud','~zod','~nec','~wes','~sev','~per','~sut','~let'].map((ship,n)=>[ship,{...actor(session),y:18+n}]))};
 const s=new Simulator(state,{clock:()=>0});for(let seq=1;seq<=40;seq++){for(const ship of Object.keys(state.players))s.enqueue({ship,session,seq,op:'move',dir:seq%2?'east':'west'});s.tick();}
 const first=s.batch();assert.equal(first.inputs.length,256);assert.equal(first.endTick,32);s.commit(replay(state,first).state);
 const second=s.batch();assert.equal(second.inputs.length,64);assert.equal(second.baseTick,32);assert.equal(second.endTick,40);s.commit(replay(s.committed,second).state);assert.equal(s.history.length,0);for(const a of Object.values(s.committed.players)){assert.equal(a.seq,40);assert.equal(a.x,4);}
});
