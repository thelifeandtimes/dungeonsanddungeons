import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initial,actor,applyInput,claim,makeBatch,replay,blocked,spawn,occupied} from '../clients/network/rules.mjs';
const session='a'.repeat(32),other='b'.repeat(32);
const start=()=>({...initial(),epoch:1,players:{'~bud':actor(session),'~zod':actor(other)}});
const input=(seq,dir='east',extra={})=>({ship:'~bud',session,seq,tick:seq,op:'move',dir,...extra});
test('collision, rejected sequence consumption and exact duplicate receipts',()=>{
 const s=start();s.players['~bud'].x=2;const i=input(1,'west'),r=applyInput(s,i);assert.equal(r.reason,'collision');assert.equal(s.players['~bud'].x,2);assert.equal(s.players['~bud'].seq,1);
 assert.equal(applyInput(s,i).duplicate,true);assert.throws(()=>applyInput(s,input(1,'east')),/id-conflict/);assert.throws(()=>applyInput(s,input(3)),/sequence-gap/);
});
test('one metre movement, multi-cell obstacles, and wide door thresholds',()=>{
 const s=start();applyInput(s,input(1));assert.equal(s.players['~bud'].x,5);
 Object.assign(s.players['~bud'],{x:15,y:11});applyInput(s,input(2,'',{op:'enter'}));assert.equal(s.players['~bud'].zone,'keep');
 Object.assign(s.players['~bud'],{x:3,y:5});applyInput(s,input(3,'',{op:'exit'}));assert.equal(s.players['~bud'].x,16);
 for(const x of [18,19,20])assert.equal(blocked({zone:'outdoor',x,y:13}),true);
 assert.equal(blocked({zone:'outdoor',x:15,y:10}),true);assert.equal(blocked({zone:'outdoor',x:16,y:10}),false);
});
test('checkpoint replay is atomic, checks full claim, epochs, budgets and input order',()=>{
 const base=start(),before=structuredClone(base),batch=makeBatch(base,[input(1),input(2)],2);assert.equal(replay(base,batch).state.players['~bud'].x,6);assert.deepEqual(base,before);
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

test('occupied cells block movement and room arrival, while a vacated cell is reusable',()=>{
 const s=initial();s.players={'~zod':actor(session),'~nec':{...actor('b'.repeat(32)),x:5}};
 const input=(ship,seq,op,dir='')=>({ship,session:s.players[ship].session,seq,op,dir});
 assert.equal(applyInput(s,input('~zod',1,'move','east')).reason,'occupied');assert.equal(s.players['~zod'].x,4);
 assert.equal(applyInput(s,input('~nec',1,'move','east')).accepted,true);
 assert.equal(applyInput(s,input('~zod',2,'move','east')).accepted,true);
 Object.assign(s.players['~zod'],{x:16,y:10});Object.assign(s.players['~nec'],{zone:'keep',x:4,y:4});
 assert.equal(applyInput(s,input('~zod',3,'enter')).reason,'occupied');assert.equal(s.players['~zod'].zone,'outdoor');
 s.players['~nec'].active=false;assert.equal(applyInput(s,input('~zod',4,'enter')).accepted,true);
});

test('eight admissions have unique walkable spawn cells',()=>{
 const players={};for(let n=0;n<8;n++){const ship='ship-'+n,a=spawn(players,session,ship);assert.equal(blocked(a),false);assert.equal(occupied(players,a,ship),false);players[ship]=a;}
 assert.equal(new Set(Object.values(players).map(a=>a.x+','+a.y)).size,8);
});
