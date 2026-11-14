import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initial,actor,applyInput,claim,makeBatch,replay,blocked} from '../clients/network/rules.mjs';
const session='a'.repeat(32),other='b'.repeat(32);
const start=()=>({...initial(),epoch:1,players:{'~bud':actor(session),'~zod':actor(other)}});
const input=(seq,dir='east',extra={})=>({ship:'~bud',session,seq,tick:seq,op:'move',dir,...extra});
test('collision, rejected sequence consumption and exact duplicate receipts',()=>{
 const s=start();const i=input(1,'west'),r=applyInput(s,i);assert.equal(r.reason,'collision');assert.equal(s.players['~bud'].x,1);assert.equal(s.players['~bud'].seq,1);
 assert.equal(applyInput(s,i).duplicate,true);assert.throws(()=>applyInput(s,input(1,'east')),/id-conflict/);assert.throws(()=>applyInput(s,input(3)),/sequence-gap/);
});
test('outdoor fortress is continuous; keep and dungeon use identical interior collision',()=>{
 const s=start();const steps=['east','east','south','south','east','east'];steps.forEach((d,j)=>applyInput(s,input(j+1,d)));
 assert.deepEqual([s.players['~bud'].zone,s.players['~bud'].x,s.players['~bud'].y],['outdoor',5,3]);
 applyInput(s,input(7,'',{op:'enter'}));assert.equal(s.players['~bud'].zone,'keep');
 applyInput(s,input(8,'',{op:'exit'}));assert.equal(s.players['~bud'].x,5);
 for(let x=0;x<9;x++)for(let y=0;y<9;y++)assert.equal(blocked({zone:'keep',x,y}),blocked({zone:'dungeon',x,y}));
 assert.equal(blocked({zone:'outdoor',x:6,y:4}),true);
});
test('checkpoint replay is atomic, checks full claim, epochs, budgets and input order',()=>{
 const base=start(),before=structuredClone(base),batch=makeBatch(base,[input(1),input(2)],2);assert.equal(replay(base,batch).state.players['~bud'].x,3);assert.deepEqual(base,before);
 const bad=structuredClone(batch);bad.claim['~bud'].hp=101;assert.throws(()=>replay(base,bad),/claim-mismatch/);assert.deepEqual(base,before);
 assert.throws(()=>replay(base,{...batch,epoch:0}),/stale-epoch/);assert.throws(()=>replay(base,{...batch,endTick:41}),/invalid-tick-range/);
 assert.throws(()=>makeBatch(base,[input(1),input(2,'east',{tick:1})],2),/actor-tick-budget/);
 assert.throws(()=>makeBatch(base,[input(1,'east',{tick:2}),input(2,'east',{tick:1})],2),/input-order/);
 assert.throws(()=>makeBatch(base,[input(1,'east',{session:other})],1),/session-mismatch/);
});
test('public checkpoints contain only participant state, including fixed health',()=>{
 const s=start();s.secret='vault';assert.deepEqual(Object.keys(claim(s)['~bud']),['session','active','zone','x','y','seq','hp']);
 assert.equal(applyInput(s,input(1,'',{op:'set-health'})).accepted,false);assert.equal(s.players['~bud'].hp,100);
});
