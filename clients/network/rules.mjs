import {COLLISION,MAP_VERSION} from './map.mjs';
import {doors} from './layout.mjs';
// Protocol rules and deterministic replay. No wall clock, browser or artwork.
export const LIMITS=Object.freeze({version:2,map:MAP_VERSION,tickMs:50,players:8,batchTicks:40,batchInputs:256,unsavedTicks:80,unsavedMs:6000,bufferedBytes:65536,receipts:32,leaseMs:30000});
export const clone=x=>structuredClone(x);
export function canonical(value){return JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0)):v);}
export function requireRule(condition,reason){if(!condition)throw new Error(reason);}
export function uint(n){return Number.isSafeInteger(n)&&n>=0&&n<2147483648;}
export function validSession(s){return typeof s==='string'&&/^[a-f0-9]{32}$/.test(s);}
export function initial(){return{version:2,map:MAP_VERSION,epoch:0,tick:0,players:{}};}
export function actor(session){requireRule(validSession(session),'invalid-session');return{session,active:true,zone:'outdoor',x:4,y:4,seq:0,hp:100,last:null};}
export function blocked({zone,x,y}){return !uint(x)||!uint(y)||COLLISION[zone]?.[y]?.[x]!=='.';}
export function doorAt(a){return COLLISION[a?.zone]&&!blocked(a)&&doors(a.zone).find(d=>Math.abs(a.x-d.x)<=1&&a.y>=d.y&&a.y<=d.y+1);}
export function occupied(players,position,except){return position.active!==false&&Object.entries(players).some(([ship,a])=>ship!==except&&a.active&&a.zone===position.zone&&a.x===position.x&&a.y===position.y);}
export function spawn(players,session,ship){const a=actor(session);for(const [x,y]of [[4,4],[5,4],[4,5],[3,4],[4,3],[5,5],[3,5],[5,3],[3,3]]){Object.assign(a,{x,y});if(!blocked(a)&&!occupied(players,a,ship))return a;}throw Error('spawn-occupied');}
export function move(previous,{op,dir=''}){
 const a=clone(previous);let reason='accepted';
 if(!a.active)return{actor:a,accepted:false,reason:'not-admitted'};
 if(op==='move'){
  const d={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]}[dir];
  if(!d)reason='invalid-direction';
  else{const p={zone:a.zone,x:a.x+d[0],y:a.y+d[1]};if(blocked(p))reason='collision';else Object.assign(a,p);}
 }else if(op==='enter'){
  const d=doorAt(a);if(a.zone==='outdoor'&&d?.op==='enter')Object.assign(a,{zone:d.to,x:4,y:4});else reason='no-entrance';
 }else if(op==='exit'){
  if(a.zone!=='outdoor'&&doorAt(a)?.op==='exit')Object.assign(a,{zone:'outdoor',x:a.zone==='keep'?16:25,y:10});else reason='no-exit';
 }else if(op==='return')Object.assign(a,{active:false,zone:'outdoor',x:4,y:4});
 else reason='unknown-intent';
 return{actor:a,accepted:reason==='accepted',reason};
}
export function publicActor(a){return{session:a.session,active:a.active,zone:a.zone,x:a.x,y:a.y,seq:a.seq,hp:a.hp};}
export function claim(s){return Object.fromEntries(Object.keys(s.players).sort().map(ship=>[ship,publicActor(s.players[ship])]));}
export function fingerprint(i){return JSON.stringify([i.session,i.seq,i.op,i.dir||'']);}
export function applyInput(s,i){
 requireRule(i&&uint(i.seq)&&i.seq>0&&validSession(i.session)&&typeof i.op==='string'&&i.op.length<=16&&typeof(i.dir??'')==='string'&&(i.dir||'').length<=16,'invalid-input');
 const a=s.players[i.ship];requireRule(a&&a.session===i.session,'session-mismatch');
 const fp=fingerprint(i);
 if(i.seq===a.seq){requireRule(a.last?.fingerprint===fp,'id-conflict');return{...a.last.result,duplicate:true};}
 requireRule(i.seq===a.seq+1,'sequence-gap');
 let result=move(a,i);
 if(result.accepted&&occupied(s.players,result.actor,i.ship))result={actor:clone(a),accepted:false,reason:'occupied'};
 const receipt={ship:i.ship,session:i.session,seq:i.seq,accepted:result.accepted,reason:result.reason};
 s.players[i.ship]={...result.actor,seq:i.seq,last:{fingerprint:fp,result:receipt}};return receipt;
}
export function replay(base,batch){
 requireRule(batch?.version===LIMITS.version&&batch.map===LIMITS.map&&base.version===LIMITS.version&&base.map===LIMITS.map,'version-mismatch');
 requireRule(batch.epoch===base.epoch,'stale-epoch');
 requireRule(batch.baseTick===base.tick&&uint(batch.endTick)&&batch.endTick>base.tick&&batch.endTick-base.tick<=LIMITS.batchTicks,'invalid-tick-range');
 requireRule(Array.isArray(batch.inputs)&&batch.inputs.length<=LIMITS.batchInputs,'input-budget');
 const next=clone(base),results=[];let tick=base.tick;const occupied=new Set();
 for(const i of batch.inputs){
  requireRule(uint(i.tick)&&i.tick>base.tick&&i.tick<=batch.endTick&&i.tick>=tick,'input-order');tick=i.tick;
  const key=i.tick+':'+i.ship;requireRule(!occupied.has(key),'actor-tick-budget');occupied.add(key);
  results.push(applyInput(next,i));
 }
 next.tick=batch.endTick;
 if(batch.claim)requireRule(canonical(claim(next))===canonical(batch.claim),'claim-mismatch');
 return{state:next,results};
}
export function makeBatch(base,inputs,endTick){const batch={version:2,map:MAP_VERSION,epoch:base.epoch,baseTick:base.tick,endTick,inputs:clone(inputs)};batch.claim=claim(replay(base,batch).state);return batch;}
