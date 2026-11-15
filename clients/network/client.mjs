import {HomeGateway} from './home.mjs';
import {PeerLinks} from './rtc.mjs';
import {Simulator} from './simulator.mjs';
import {LIMITS,claim,clone,occupied} from './rules.mjs';
export class NetworkClient {
 constructor({gateway=new HomeGateway(),rtc={},checkpointTicks=20}={}){
  this.gateway=gateway;this.checkpointTicks=checkpointTicks;this.listeners=new Set();this.state=null;this.simulator=null;this.pending=null;this.event=0;this.confirmations=new Map();this.metrics={live:[],fanout:[],commits:[],failures:[],corrections:0,rollbacks:[],queueHigh:0};this.lastCheckpoint=0;this.stopped=false;this.transferring=false;this.booting=false;this.claiming=false;this.ownedEpoch=null;this.recoveryTried=false;this.handoffReadyEpoch=null;this.nextLeaseSync=0;this.leaseSync=null;
  this.links=new PeerLinks(gateway,{configuration:rtc,onMessage:(who,message)=>this.receive(who,message),onChange:peer=>this.peerChanged(peer),onError:error=>this.fail(error)});
  this.unsubscribe=gateway.subscribe(home=>this.observe(home));
 }
 subscribe(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn);}
 notify(){for(const fn of this.listeners)fn(this);}
 fail(error){this.lastError=error.message;this.metrics.failures.push({at:Date.now(),reason:error.message});if(this.metrics.failures.length>100)this.metrics.failures.shift();this.notify();}
 async start(){await this.gateway.start();if(this.home?.replica?.value?.active)await this.sync();this.timer=setInterval(()=>this.tick(),LIMITS.tickMs);this.notify();return this;}
 observe(home){
  this.home=home;const room=home.room;if(!room?.world)return;
  if(room.world.version!==LIMITS.version||room.world.map!==LIMITS.map){this.updateRequired=true;this.simulator=null;this.links.closePeers();this.lastError='World/client versions differ. Reload after the update.';this.notify();return;}
  this.updateRequired=false;
  const context=home.host+'/'+home.session;if(this.context!==context){this.context=context;this.state=null;this.simulator=null;this.ownedEpoch=null;this.recoveryTried=false;this.handoffReadyEpoch=null;}
  const world=room.world,own=world.players[home.our];
  if(!own||own.session!==home.session)return;
  if(!own.active){this.state=clone(world);this.simulator=null;this.notify();return;}
  const isHost=room.lease?.holder===home.our&&room.lease.session===home.session;
  if(this.state?.epoch!==world.epoch){
   const previous=this.state?.players[home.our],next=world.players[home.our];
   if(previous&&next&&previous.seq>next.seq){this.metrics.corrections++;this.metrics.rollbacks.push({fromEpoch:this.state.epoch,toEpoch:world.epoch,fromTick:this.state.tick,toTick:world.tick,inputs:previous.seq-next.seq});}
   if(this.pending){this.pending.resolve({accepted:false,reason:'epoch-reconciled',reconcile:true});this.pending=null;this.metrics.corrections++;}
   this.state=clone(world);this.simulator=null;this.transferring=false;this.confirmations.clear();this.lastCheckpoint=world.tick;
  }
  if(isHost){
   const acquired=this.handoffReadyEpoch===world.epoch-1||this.ownedEpoch===world.epoch;
   if(!acquired){
    if(!this.claiming&&!this.recoveryTried&&this.ownedEpoch===null){this.recoveryTried=true;this.recoverExisting(world.epoch).catch(e=>this.fail(e));}
    this.notify();return;
   }
   if(!this.simulator){this.ownedEpoch=world.epoch;this.simulator=new Simulator(world);this.state=this.simulator.live;}

   // A new member is public durable admission, not a client-supplied actor.
   for(const[ship,a]of Object.entries(world.players))if(!this.simulator.live.players[ship]||this.simulator.live.players[ship].session!==a.session){
    // Admission uses committed positions. If an unsaved move reached that
    // spawn meanwhile, fence and reconcile before showing the new participant.
    if(occupied(this.simulator.live.players,a,ship)){
     this.simulator.paused='admission-reconcile';
     if(!this.claiming)this.recoverExisting(world.epoch).catch(e=>this.fail(e));
     return;
    }
    this.simulator.live.players[ship]=clone(a);this.simulator.committed.players[ship]=clone(a);
   }
  }else{
   this.simulator=null;
   if(!this.state||this.state.tick<=world.tick)this.state=clone(world);
   if(!this.booting&&own.active&&room.lease&&room.lease.expires>Date.now()){
    this.booting=true;this.links.connect().catch(e=>this.fail(e)).finally(()=>{this.booting=false;});
   }
  }
  this.notify();
 }
 async join(host){const result=await this.gateway.join(host);if(!result.ok)throw Error(result.reason);return result;}
 async claim(){this.claiming=true;try{const result=await this.gateway.request('claim');if(!result.ok)throw Error(result.reason);this.ownedEpoch=result.room.world.epoch;this.observe(this.gateway.state);return result;}finally{this.claiming=false;}}
 async recoverExisting(epoch){this.claiming=true;try{const result=await this.gateway.request('recover',{epoch});if(!result.ok)throw Error(result.reason);this.ownedEpoch=result.room.world.epoch;this.observe(this.gateway.state);return result;}finally{this.claiming=false;}}

 async sync(){const result=await this.gateway.request('sync');if(!result.ok)throw Error(result.reason);return result;}
 async reconnect({force=false}={}){
  if(this.reconnecting)return this.reconnecting;
  this.reconnecting=this.restoreConnection(force);
  try{return await this.reconnecting;}finally{this.reconnecting=null;this.notify();}
 }
 async restoreConnection(force,retryClaim=true){
  const synced=await this.sync();
  const room=this.home.room,own=room?.world.players[this.home.our];
  if(!own?.active)return synced;
  // Refresh through the world ship before deciding that a lease has expired.
  // A user reconnecting/moving can resume locally if the hosting browser slept.
  if(!room.lease||room.lease.expires<=Date.now()){
   try{return await this.claim();}
   catch(error){if(retryClaim&&error.message==='lease-active')return this.restoreConnection(force,false);throw error;}
  }
  if(room.lease.holder===this.home.our){
   this.awaitingSnapshot=false;
   // Returning to a healthy host tab must not discard provisional movement,
   // bump the epoch or tear down every participant's RTC connection.
   if(this.simulator&&this.ownedEpoch===room.world.epoch&&this.simulator.paused!=='lease-expired')return synced;
   return this.recoverExisting(room.world.epoch);
  }
  this.awaitingSnapshot=true;
  await this.links.connect({force});this.links.send(room.lease.holder,{type:'snapshot'});
  return synced;
 }
 peerChanged(peer){
  if(peer.ready)this.lastError=null;
  if(peer.ready&&this.simulator)this.links.send(peer.who,this.snapshot([]));
  if(peer.ready&&!this.simulator&&peer.who===this.home?.room?.lease?.holder){this.awaitingSnapshot=true;this.links.send(peer.who,{type:'snapshot'});}
  if(!peer.ready&&this.pending&&!this.simulator){this.pending.resolve({accepted:false,reason:'connection-lost',reconcile:true});this.pending=null;}
  this.notify();
 }
 snapshot(receipts,event=++this.event){return{type:'state',epoch:this.state.epoch,tick:this.state.tick,version:LIMITS.version,map:LIMITS.map,committedTick:this.simulator?.committed.tick??this.home.room.world.tick,players:claim(this.state),receipts,event};}
 receive(who,message){
  if(message.epoch!==this.state?.epoch)return;
  if(this.simulator){
   if(message.type==='input'){
    const player=this.state.players[who];if(!player||message.session!==player.session)return;
    const input={ship:who,session:player.session,seq:message.seq,op:message.op,dir:message.dir||''};
    const result=this.simulator.enqueue(input);if(!result.queued)this.links.send(who,{type:'receipt',result:{...result,ship:who,seq:input.seq}});
   }else if(message.type==='applied'){
    const confirmation=this.confirmations.get(message.event);if(!confirmation||message.tick!==confirmation.tick)return;
    confirmation.waiting.delete(who);this.finishConfirmation(message.event);
   }else if(message.type==='snapshot')this.links.send(who,this.snapshot([]));
   return;
  }
  if(who!==this.home.room.lease?.holder)return;
  if(message.type==='state'){
   if(message.version!==LIMITS.version||message.map!==LIMITS.map)return;
   if(!Number.isInteger(message.tick)||message.tick<this.state.tick)return;
   this.awaitingSnapshot=false;
   // This is live simulator state, visibly distinct from the Hoon checkpoint.
   this.state={version:LIMITS.version,map:LIMITS.map,epoch:message.epoch,tick:message.tick,players:message.players};this.committedTick=message.committedTick;
   for(const result of message.receipts||[])this.receipt(result);
   this.links.send(who,{type:'applied',event:message.event,tick:message.tick});this.notify();
  }else if(message.type==='receipt')this.receipt(message.result);
  else if(message.type==='fanout'){
   const record=this.metrics.live.findLast(r=>r.epoch===message.epoch&&r.seq===message.seq);
   if(record)this.metrics.fanout.push({epoch:message.epoch,seq:message.seq,ms:performance.now()-record.started,participants:message.participants});
  }
 }
 receipt(result){
  if(result.ship!==this.home.our||result.seq!==this.pending?.input.seq)return;
  const pending=this.pending;this.pending=null;
  this.metrics.live.push({epoch:this.state.epoch,seq:result.seq,ms:performance.now()-pending.started,started:pending.started,accepted:!!result.accepted,reason:result.reason,transport:this.simulator?'local-simulator':'webrtc'});
  if(this.metrics.live.length>10000)this.metrics.live.shift();pending.resolve(result);this.notify();
 }
 send(op,dir=''){
  if(this.updateRequired)return Promise.resolve({accepted:false,reason:'client-update-required'});
  const a=this.state?.players[this.home?.our];if(!a?.active)return Promise.resolve({accepted:false,reason:'not-admitted'});
  if(!this.home.room?.lease||this.home.room.lease.expires<=Date.now()){
   this.resumeExpiredLease();
   return Promise.resolve({accepted:false,reason:'reconnecting',reconcile:true});
  }
  if(this.pending)return Promise.resolve({accepted:false,reason:'input-pending'});
  if(!this.simulator&&this.awaitingSnapshot)return Promise.resolve({accepted:false,reason:'reconnecting',reconcile:true});
  if(this.transferring)return Promise.resolve({accepted:false,reason:'handoff-in-progress'});
  const input={ship:this.home.our,session:this.home.session,seq:a.seq+1,op,dir};
  return new Promise(resolve=>{
   this.pending={input,resolve,started:performance.now(),retriedAt:performance.now()};
   if(this.simulator){const result=this.simulator.enqueue(input);if(!result.queued)this.receipt({...result,ship:input.ship,seq:input.seq});}
   else if(!this.links.send(this.home.room.lease?.holder,{type:'input',...input})){this.receipt({ship:input.ship,seq:input.seq,accepted:false,reason:'simulator-disconnected'});}
  });
 }
 resumeExpiredLease(){
  if(this.pending){this.pending.resolve({accepted:false,reason:'reconnecting',reconcile:true});this.pending=null;}
  if(!this.reconnecting)this.reconnect().catch(error=>this.fail(error));
 }
 maintainConnection(now=performance.now()){
  if(this.stopped||this.updateRequired||!this.home?.replica?.value?.active)return;
  this.links.heartbeat(now);
  // Home's room is a cached Ames view. Checkpoints renew the world lease but
  // do not broadcast that lease to idle participants. Refresh it before expiry.
  if(this.simulator||this.reconnecting||this.leaseSync||now<this.nextLeaseSync)return;
  if(this.home.room?.lease?.holder===this.home.our)return; // never fight a fenced host browser
  if((this.home.room?.lease?.expires||0)-Date.now()>10000)return;
  this.nextLeaseSync=now+5000;
  this.leaseSync=(async()=>{
   await this.sync();
   if(!this.stopped&&this.home.replica?.value?.active&&(this.home.room?.lease?.expires||0)<=Date.now())await this.reconnect();
  })().catch(error=>this.fail(error)).finally(()=>{this.leaseSync=null;});
 }
 tick(){
  if(this.stopped)return;
  // An input awaiting a sleeping host must not leave the controls locked
  // forever. Reconcile it before attempting another input or claiming a lease.
  if(this.pending&&this.home.room.lease?.expires<=Date.now())this.resumeExpiredLease();
  this.maintainConnection();
  for(const[event,confirmation]of this.confirmations)if(performance.now()-confirmation.started>3000){this.metrics.failures.push({reason:'participant-ack-timeout',event,participants:[...confirmation.waiting]});this.confirmations.delete(event);}
  if(!this.simulator){
   if(this.pending&&performance.now()-this.pending.retriedAt>1000){this.pending.retriedAt=performance.now();this.links.send(this.home.room.lease?.holder,{type:'input',...this.pending.input});}
   return;
  }
  if(this.home.room.lease?.expires<=Date.now())this.simulator.paused='lease-expired';
  const heartbeat=this.simulator.live.tick===this.simulator.committed.tick&&performance.now()-this.simulator.lastCommit>=5000;
  const results=this.simulator.tick({heartbeat});this.state=this.simulator.live;this.metrics.queueHigh=Math.max(this.metrics.queueHigh,this.simulator.highWater);
  if(results){
   if(results.length||heartbeat){
    const frame=this.snapshot(results),participants=this.links.connected();
    if(results.length)this.confirmations.set(frame.event,{waiting:new Set(participants),participants:participants.length+1,tick:frame.tick,results,started:performance.now()});
    for(const who of participants)if(!this.links.send(who,frame))this.fail(Error('Live send backpressure: '+who));
    for(const result of results)this.receipt(result);
    this.finishConfirmation(frame.event);
   }
  }
  const unsaved=this.state.tick-this.simulator.committed.tick;
  if(!this.transferring&&unsaved>0&&(unsaved>=this.checkpointTicks||performance.now()-this.simulator.lastCommit>=this.checkpointTicks*LIMITS.tickMs))this.checkpoint();
  this.notify();
 }
 finishConfirmation(event){
  const confirmation=this.confirmations.get(event);if(!confirmation||confirmation.waiting.size)return;
  this.confirmations.delete(event);
  for(const r of confirmation.results){const value={type:'fanout',seq:r.seq,participants:confirmation.participants};
   if(r.ship===this.home.our){const record=this.metrics.live.findLast(v=>v.epoch===this.state.epoch&&v.seq===r.seq);if(record)this.metrics.fanout.push({seq:r.seq,epoch:this.state.epoch,ms:performance.now()-record.started,participants:confirmation.participants});}
   else this.links.send(r.ship,value);
  }
 }
 async checkpoint(){
  const simulator=this.simulator;if(!simulator||this.flushing)return;
  const batch=simulator.batch();if(!batch)return;
  this.flushing=true;const started=performance.now();
  try{
   const result=await this.gateway.request('checkpoint',{epoch:batch.epoch,batch});
   if(this.simulator!==simulator)return;
   if(result.ok){simulator.commit(result.room.world);this.metrics.commits.push({baseTick:batch.baseTick,tick:batch.endTick,ms:performance.now()-started,inputs:batch.inputs.length});}
   else{
    // A failed checkpoint invalidates the speculative suffix for every peer.
    // Pause immediately, then recover through a durable epoch change so peers
    // can accept a lower tick/sequence instead of ignoring it as an old frame.
    simulator.paused='checkpoint-rejected';this.fail(Error('Checkpoint rejected: '+result.reason));
    await this.recoverExisting(result.room.world.epoch);return;
   }
   this.state=simulator.live;
   if(result.ok)for(const who of this.links.connected())this.links.send(who,this.snapshot([]));
  }catch(error){simulator.inflight=null;this.fail(error);}
  finally{this.flushing=false;}
 }
 async prepareHandoff(){
  if(!this.simulator)throw Error('Only simulator can prepare handoff');this.transferring=true;this.simulator.paused='handoff';
  while(this.flushing)await new Promise(r=>setTimeout(r,50));
  while(this.simulator.live.tick>this.simulator.committed.tick){await this.checkpoint();if(this.simulator.inflight)throw Error('Checkpoint unresolved');}
  return{epoch:this.state.epoch,tick:this.state.tick};
 }
 async ready(){await this.sync();this.handoffReadyEpoch=this.home.room.world.epoch;return this.gateway.request('ready',{epoch:this.home.room.world.epoch,tick:this.home.room.world.tick});}
 async handoff(to){
  if(!this.transferring||!this.simulator||this.simulator.live.tick!==this.simulator.committed.tick)throw Error('Prepare and commit the handoff first');
  if(!this.links.connected().includes(to))throw Error('Successor must have a connected live channel');
  const result=await this.gateway.request('handoff',{epoch:this.state.epoch,tick:this.state.tick,to,targetSession:this.state.players[to]?.session});
  if(!result.ok)throw Error(result.reason);this.transferring=false;return result;
 }
 close(){this.stopped=true;clearInterval(this.timer);this.unsubscribe();this.links.close();this.gateway.stop();if(this.pending)this.pending.resolve({accepted:false,reason:'client-closed',reconcile:true});this.pending=null;}
}
