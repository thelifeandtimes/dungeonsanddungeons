import {createState,transition,commandEnvelope,advance,validateSave,act} from './engine.mjs';
import {requireRule,clone} from './util.mjs';
import {validateCustomAssets,validatePending} from './validation.mjs';

export const STORAGE_KEY='dungeons-client-local-v1';
export class OrderedEvents {
 constructor({revision=0,snapshot,apply}){this.revision=revision;this.snapshot=snapshot;this.apply=apply;this.gaps=0;}
 async receive(delta) {
  if(delta.revision<=this.revision)return 'duplicate';
  if(delta.revision!==this.revision+1){this.gaps++;const state=await this.snapshot();this.revision=state.revision;this.apply(state);return 'snapshot';}
  this.revision=delta.revision;this.apply(delta);return 'delta';
 }
}
export class LocalAdapter {
 constructor({storage=null,clock=()=>Date.now(),initial=null}={}) {
  this.storage=storage;this.clock=clock;this.listeners=new Set();this.pending=null;this.assets={};this.status='ready';this.storageStatus=storage?'saved':'memory';this.lastError='';this.lastSave=0;
  this.state=initial||createState({now:clock()});
  if(!initial&&storage)try {
   const raw=storage.getItem(STORAGE_KEY);
   if(raw){const saved=JSON.parse(raw);requireRule(saved.schema===1,'Unsupported save package');validateSave(saved.game);validateCustomAssets(saved.assets);validatePending(saved.game,saved.pending);this.state=saved.game;this.pending=saved.pending||null;this.assets=saved.assets||{};
    const elapsed=Math.min(3600000,Math.max(0,clock()-saved.savedAt));this.state=advance(this.state,elapsed);
    // A locally saved command retains its exact envelope across reloads.
    this.status=this.pending?'pending':'ready';}
  }catch(error){this.lastError='Saved game could not be loaded: '+error.message;this.storageStatus='unavailable';}
  this.lastClock=clock();this.diagnostics={submitted:0,acknowledged:0,accepted:0,rejected:0,replayed:0,gaps:0};
 }
 subscribe(listener){this.listeners.add(listener);return()=>this.listeners.delete(listener);}
 notify(meta){for(const listener of this.listeners)listener(this.state,{...meta,status:this.status});}
 save() {
  if(!this.storage)return false;
  try{this.storage.setItem(STORAGE_KEY,JSON.stringify({schema:1,game:this.state,pending:this.pending,assets:this.assets,savedAt:this.clock()}));this.storageStatus='saved';this.lastSave=this.clock();return true;}
  catch(error){this.storageStatus='unavailable';this.lastError='Local storage unavailable. Export a save to keep this session.';return false;}
 }
 async send(input) {
  let abandoned=null;
  const control=input.type==='demo'&&['reconnect','disconnect','host-loss'].includes(input.scenario);
  if(control) {
   if(input.scenario==='disconnect'){this.state.network.online=false;this.status=this.pending?'pending':'offline';this.save();this.notify({type:'network'});return{accepted:true,stub:true};}
   if(input.scenario==='host-loss'){this.state.network.hostAvailable=false;this.save();this.notify({type:'network'});return{accepted:true,stub:true};}
   this.state.network.online=true;this.state.network.hostAvailable=true;
   if(this.pending)await this.resolvePending();
  }
  if(this.pending&&input.type==='recover'&&this.state.actors.hero.world!=='hearth'){
   abandoned=clone(this.pending);this.pending=null;
   // Recovery is a home-side control operation. Fence the unanswered host intent
   // without pretending to know whether the remote outcome accepted it.
   this.state.commandSeq++;this.state.actors.hero.revision++;this.state.revision++;
   this.state.receipts.push({id:abandoned.id,fingerprint:JSON.stringify(abandoned),result:{accepted:false,pendingRecovery:true,reason:'Outcome unresolved; held for host recovery',seq:this.state.commandSeq,epoch:this.state.session.epoch,revision:this.state.revision}});this.state.receipts=this.state.receipts.slice(-128);
  }
  if(this.pending)return{accepted:false,pending:true,reason:'A command is pending. Reconnect to reconcile it first, or recover a foreign session with cargo held in custody.'};
  const localRecovery=['recover','settle-recovery','respawn','settings'].includes(input.type);
  if(!this.state.network.online&&!control&&!localRecovery)return{accepted:false,reason:'Simulated connection is offline. Reconnect to submit commands.'};
  this.pending=commandEnvelope(this.state,clone(input));this.status='sending';this.diagnostics.submitted++;this.save();this.notify({type:'pending',intent:input});
  const submitted=this.pending,previousOutcome=()=>({...this.state.receipts.find(r=>r.id===submitted.id)?.result,duplicate:true});
  const delay=localRecovery?0:this.state.network.delay;
  await new Promise(resolve=>setTimeout(resolve,Math.min(35,delay)));
  if(this.pending?.id!==submitted.id)return previousOutcome();
  this.status='acknowledged';this.diagnostics.acknowledged++;this.notify({type:'ack',intent:input});
  if(delay>35)await new Promise(resolve=>setTimeout(resolve,delay-35));
  if(this.pending?.id!==submitted.id)return previousOutcome();
  if((!this.state.network.online||!this.state.network.hostAvailable)&&!localRecovery){this.status='pending';this.save();this.notify({type:'network'});return{accepted:false,pending:true,reason:'Transport acknowledged; gameplay outcome remains pending.'};}
  const result=await this.resolvePending();if(abandoned&&result.accepted){this.state.recoveries.at(-1).unansweredCommand=abandoned;this.save();}return result;
 }
 async resolvePending() {
  if(!this.pending)return{accepted:true};
  const command=this.pending,{state,result}=transition(this.state,command);this.state=state;this.pending=null;this.status=this.state.network.online?'ready':'offline';
  if(result.duplicate)this.diagnostics.replayed++;if(result.accepted)this.diagnostics.accepted++;else this.diagnostics.rejected++;
  this.save();this.notify({type:'receipt',result,intent:command.intent});return result;
 }
 tick() {
  const now=this.clock(),elapsed=Math.min(3600000,Math.max(0,now-this.lastClock));this.lastClock=now;
  if(!elapsed)return;this.state=advance(this.state,elapsed);this.notify({type:'tick'});
  if(now-this.lastSave>=2000)this.save();
 }
 exportSave(){return JSON.stringify({schema:1,game:this.state,pending:this.pending,assets:this.assets,savedAt:this.clock()},null,2);}
 importSave(value) {
  requireRule(value&&value.schema===1&&value.game,'Invalid save package');validateSave(value.game);
  validateCustomAssets(value.assets);validatePending(value.game,value.pending);
  this.state=clone(value.game);this.assets=clone(value.assets||{});this.pending=clone(value.pending||null);this.lastClock=this.clock();this.status=this.pending?'pending':'ready';this.save();this.notify({type:'reload'});
 }
 reset(){this.state=createState({now:this.clock()});this.pending=null;this.assets={};this.status='ready';this.lastClock=this.clock();this.save();this.notify({type:'reload'});}
 async demonstrateGap(){const ordered=new OrderedEvents({revision:this.state.revision,snapshot:async()=>this.state,apply:()=>{}});await ordered.receive({revision:this.state.revision+2});this.diagnostics.gaps+=ordered.gaps;this.notify({type:'network'});return 'Missing event detected; full local snapshot reapplied.';}
}
