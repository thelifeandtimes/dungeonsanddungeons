import {LIMITS,clone,applyInput,replay,makeBatch} from './rules.mjs';
export class Simulator {
 constructor(snapshot,{clock=()=>performance.now()}={}){
  this.clock=clock;this.committed=clone(snapshot);this.live=clone(snapshot);this.queue=new Map();this.history=[];this.receipts=new Map();this.lastCommit=clock();this.pendingTimes=new Map();this.paused=null;this.inflight=null;this.corrections=0;this.highWater=0;
 }
 enqueue(input){
  const a=this.live.players[input.ship];if(!a||input.session!==a.session)return{accepted:false,reason:'session-mismatch'};
  const cached=this.receipts.get(input.ship+':'+input.seq);if(cached){if(JSON.stringify([cached.input.op,cached.input.dir||''])!==JSON.stringify([input.op,input.dir||'']))return{accepted:false,reason:'id-conflict'};return{...cached.result,duplicate:true};}
  if(input.seq<=a.seq)return{accepted:false,reason:'reconcile-snapshot',reconcile:true};
  if(input.seq!==a.seq+1)return{accepted:false,reason:'sequence-gap'};
  if(this.paused)return{accepted:false,reason:this.paused};
  if(this.queue.has(input.ship))return{accepted:false,reason:'input-pending'};
  this.queue.set(input.ship,clone(input));return{queued:true};
 }
 tick({heartbeat=false}={}){
  const oldest=this.pendingTimes.values().next().value;
  if(this.live.tick-this.committed.tick>=LIMITS.unsavedTicks||(oldest!==undefined&&this.clock()-oldest>=LIMITS.unsavedMs))this.paused='persistence-stalled';
  if(this.paused)return null;
  // The exploration slice has no autonomous monsters or world timers. Empty
  // frames do not require durable replay; an occasional empty tick renews lease.
  if(!this.queue.size&&!heartbeat)return [];
  this.live.tick++;this.pendingTimes.set(this.live.tick,this.clock());const results=[];
  for(const ship of [...this.queue.keys()].sort()){
   const input={...this.queue.get(ship),tick:this.live.tick};this.queue.delete(ship);
   let result;try{result=applyInput(this.live,input);}catch(error){result={ship,session:input.session,seq:input.seq,accepted:false,reason:error.message,reconcile:true};}
   if(!result.reconcile){this.history.push(input);this.receipts.set(ship+':'+input.seq,{input,result});}
   results.push(result);
  }
  for(const ship of Object.keys(this.live.players)){const oldest=this.live.players[ship].seq-LIMITS.receipts;for(const[key,r]of this.receipts)if(r.input.ship===ship&&r.input.seq<=oldest)this.receipts.delete(key);}
  this.highWater=Math.max(this.highWater,this.live.tick-this.committed.tick);return results;
 }
 batch(){
  if(this.inflight||this.live.tick===this.committed.tick)return null;
  let endTick=Math.min(this.live.tick,this.committed.tick+LIMITS.batchTicks),inputs=this.history.filter(i=>i.tick<=endTick);
  // Eight busy actors can exceed 256 inputs before the 40-tick time bound.
  // Cut only between complete frames, retaining the rest for the next commit.
  if(inputs.length>LIMITS.batchInputs){endTick=inputs[LIMITS.batchInputs].tick-1;inputs=inputs.filter(i=>i.tick<=endTick);}
  this.inflight=makeBatch(this.committed,inputs,endTick);return clone(this.inflight);
 }
 commit(snapshot){
  if(snapshot.epoch!==this.live.epoch)throw Error('epoch-changed');
  if(!this.inflight||snapshot.tick!==this.inflight.endTick)throw Error('unexpected-commit');
  this.committed=clone(snapshot);this.history=this.history.filter(i=>i.tick>snapshot.tick);this.inflight=null;this.lastCommit=this.clock();if(this.paused==='persistence-stalled')this.paused=null;
  for(const tick of this.pendingTimes.keys())if(tick<=snapshot.tick)this.pendingTimes.delete(tick);
  // Admission can append actors while a checkpoint is in flight.
  this.rebuild();
 }
 reconcile(snapshot){
  this.inflight=null;const old=this.live;
  if(snapshot.epoch!==old.epoch||snapshot.tick>old.tick){this.committed=clone(snapshot);this.live=clone(snapshot);this.history=[];this.queue.clear();this.receipts.clear();this.pendingTimes.clear();this.lastCommit=this.clock();this.paused=null;this.corrections++;return;}
  this.committed=clone(snapshot);this.history=this.history.filter(i=>i.tick>snapshot.tick);this.rebuild();
  for(const tick of this.pendingTimes.keys())if(tick<=this.committed.tick||tick>this.live.tick)this.pendingTimes.delete(tick);
 }
 rebuild(){
  const end=this.live.tick;if(end===this.committed.tick){this.live=clone(this.committed);return;}
  // Rebuild longer uncommitted suffixes in bounded replay chunks.
  let state=clone(this.committed);
  try{while(state.tick<end){const limit=Math.min(end,state.tick+LIMITS.batchTicks),inputs=this.history.filter(i=>i.tick>state.tick&&i.tick<=limit);state=replay(state,makeBatch(state,inputs,limit)).state;}this.live=state;}
  catch{this.live=clone(this.committed);this.history=[];this.queue.clear();this.receipts.clear();this.corrections++;}
 }
}
