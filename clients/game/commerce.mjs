import {PLAYER,HOME,ITEMS} from './catalog.mjs';
import * as Inv from './inventory.mjs';
import {findObject,nearObject} from './world.mjs';
import {requireRule,id,distance,integer} from './util.mjs';
import {emit,recordAcquisition,train,actorReady} from './events.mjs';

export function preflight(state,worldId) {
 const world=state.worlds[worldId],actor=state.actors[PLAYER];requireRule(world,'Destination world is missing');
 const rejected=Inv.carried(state).map(item=>({id:item.id,name:Inv.definition(state,item).name,reason:Inv.policyProblem(world,item)})).filter(x=>x.reason);
 return{world:world.id,policyRevision:world.policyRevision,visitorBlocked:world.policy.bannedVisitors.includes(actor.owner),rejected,allowed:!world.policy.bannedVisitors.includes(actor.owner)&&!rejected.length};
}
export function travel(state,worldId,acknowledged) {
 const actor=actorReady(state);requireRule(!state.trade||!['open','decided'].includes(state.trade.status),'Finish or cancel the trade first');
 requireRule(!state.editor,'Close the builder before traveling');
 requireRule(!Object.values(state.jobs).some(j=>j.actor===PLAYER&&j.status==='pending'),'Finish or cancel your reserved production jobs');
 requireRule(actor.world===HOME||worldId===HOME,'Return home before starting a different expedition');
 requireRule(state.now-actor.lastCombat>4500,'Leave combat before traveling');
 if(worldId===HOME)return returnHome(state);
 requireRule(acknowledged,'Acknowledge the full-loot expedition risk');
 const result=preflight(state,worldId);requireRule(!result.visitorBlocked,'This destination has banned your visiting ship');requireRule(!result.rejected.length,'Leave rejected cargo at home before traveling');
 const world=state.worlds[worldId];state.session.epoch++;state.session.host=world.owner;state.session.policyRevision=world.policyRevision;
 state.expedition={id:id(state,'expedition'),world:worldId,departure:Inv.carried(state).map(i=>i.id),acquisitions:[],started:state.now};
 actor.world=worldId;actor.position={map:worldId+'/exterior',x:12,z:21};actor.activity='exploring';
 emit(state,'travel',`Admitted to ${world.name}. Carried and worn possessions are at risk.`,{stub:true});
}
export function returnHome(state,{recovery=false}={}) {
 const actor=state.actors[PLAYER];requireRule(recovery||state.trade?.status!=='decided','Trade replication is pending; reconcile its committed outcome first');
 if(state.expedition&&!recovery) {
  const returned=Inv.carried(state),eligible=state.expedition.acquisitions.filter(a=>returned.some(i=>i.id===a.id||i.lineage.includes(a.id)));
  if(eligible.length){actor.milestones.push({id:state.expedition.id,world:state.expedition.world,materials:[...new Set(eligible.map(a=>a.definition))],time:state.now});train(state,PLAYER,'luck',state.expedition.id,2);if(Inv.weight(state,PLAYER)>=10)train(state,PLAYER,'carry',state.expedition.id+':carry',2);emit(state,'progress','Foreign expedition settled. Construction milestone earned.');}
 }
 state.expedition=null;state.editor=null;state.session.epoch++;state.session.host=state.worlds[HOME].owner;state.session.policyRevision=state.worlds[HOME].policyRevision;
 actor.world=HOME;actor.position={map:HOME+'/exterior',x:12,z:21};actor.activity='exploring';actor.pending=null;
 emit(state,'travel','Returned to the Hearth with the surviving inventory.');
}
export function abortTrade(state,reason='Trade cancelled') {
 if(state.trade?.status!=='open')return;
 delete state.reservations[state.trade.id];state.trade.status='cancelled';state.trade.reason=reason;state.trade.confirmations=[];emit(state,'trade',reason);
}
export function death(state,actorId,cause='defeated') {
 const actor=state.actors[actorId];if(!actor?.alive)return;
 if(actor.pending?.kind==='consume')delete state.reservations[actor.pending.id];
 actor.alive=false;actor.diedAt=state.now;actor.hp=0;actor.activity='dead';actor.pending=null;
 if(state.trade?.participants.includes(actorId)&&state.trade.status==='open')abortTrade(state,'Trade aborted by a death before commit.');
 for(const job of Object.values(state.jobs))if(job.actor===actorId&&job.status==='pending'){delete state.reservations[job.id];job.status='cancelled';job.reason='Owner defeated';}
 if(actor.monster) {emit(state,'combat',`${actor.name} was defeated.`,{actor:actorId});return;}
 const cache={id:id(state,'corpse'),world:actor.world,map:actor.position.map,x:actor.position.x,z:actor.position.z,owner:actor.owner,cause,created:state.now};state.caches[cache.id]=cache;
 for(const item of Inv.carried(state,actorId)) {
  for(const reservation of Object.values(state.reservations))delete reservation.entries[item.id];
  item.location='cache:'+cache.id;
 }
 if(actorId===PLAYER){state.expedition=null;state.challenge=null;state.editor=null;emit(state,'death',`You ${cause}. Backpack and equipped items are in a lootable cache. The vault is unchanged.`,{cache:cache.id});}
 else emit(state,'death',`${actor.name} dropped carried and worn possessions.`,{cache:cache.id});
}
export function respawn(state) {
 const actor=state.actors[PLAYER];requireRule(!actor.alive,'You are already alive');
 // A committed trade is retained even if its participant dies before replication.
 actor.alive=true;actor.effects=[];actor.lastCombat=-100000;
 const caps=Inv.derived(state,actor);actor.hp=caps.hp;actor.mana=caps.mana;actor.stamina=caps.stamina;
 returnHome(state,{recovery:true});
 emit(state,'recovery','Control restored. Lost equipment was not recreated.');
}
export function recoverHost(state) {
 const actor=state.actors[PLAYER];requireRule(actor.world!==HOME,'Already in the home world');
 if(actor.pending?.kind==='consume')delete state.reservations[actor.pending.id];
 abortTrade(state,'Uncommitted offer cancelled during host recovery.');
 for(const job of Object.values(state.jobs))if(job.actor===PLAYER&&job.status==='pending'){delete state.reservations[job.id];job.status='cancelled';job.reason='Host recovery';}
 for(const item of Inv.carried(state))item.location='custody:'+state.session.epoch;
 const record={id:id(state,'recovery'),epoch:state.session.epoch,world:actor.world,status:'pending',items:Object.values(state.items).filter(i=>i.location==='custody:'+state.session.epoch).map(i=>i.id)};
 state.recoveries.push(record);if(state.trade?.status==='decided')state.trade.status='pending-recovery';
 state.challenge=null;actor.alive=true;actor.effects=[];state.network.online=true;state.network.hostAvailable=true;returnHome(state,{recovery:true});
 const caps=Inv.derived(state,actor);actor.hp=caps.hp;actor.stamina=caps.stamina;
 emit(state,'recovery','Control recovered at home. Unresolved possessions remain in inaccessible custody.',{stub:true});
}
export function settleRecovery(state,recordId,lost=false) {
 const record=state.recoveries.find(r=>r.id===recordId);requireRule(record?.status==='pending','This recovery is already settled');
 record.status=lost?'loss-confirmed':'returned';
 for(const key of record.items){const item=state.items[key];if(item?.location.startsWith('custody:'))item.location=lost?'settled-loss:'+record.id:'vault:'+state.actors[PLAYER].owner;}
 emit(state,'recovery',lost?'Simulated host receipt confirms the loss.':'Simulated host receipt returns surviving items to the home vault.',{stub:true});
}
function tradingActors(state) {
 const trade=state.trade;requireRule(trade?.status==='open','No open trade');
 const actors=trade.participants.map(id=>state.actors[id]);
 requireRule(actors.every(a=>a?.alive&&a.activity!=='puzzle-bound'),'Both traders must be alive and free to act');
 requireRule(actors[0].position.map===actors[1].position.map&&distance(actors[0].position,actors[1].position)<=3.5,'The traders are no longer in reach');
 for(const actor of actors)requireRule(!state.worlds[actor.world].policy.bannedVisitors.includes(actor.owner),'A trader is no longer admitted');
 return actors;
}
export function startTrade(state,partnerId) {
 actorReady(state);requireRule(!state.trade||!['open','decided'].includes(state.trade.status),'Another trade is unresolved');
 const other=state.actors[partnerId];requireRule(other&&!other.monster&&other.id!==PLAYER,'Choose a nearby trader');
 state.trade={id:id(state,'trade'),participants:[PLAYER,partnerId],revision:1,offers:{[PLAYER]:{},[partnerId]:{}},confirmations:[],status:'open',policyRevision:state.worlds[other.world].policyRevision};
 tradingActors(state);state.reservations[state.trade.id]={kind:'trade',entries:{}};emit(state,'trade',`Trade opened with ${other.name}. Combat continues while this panel is open.`,{stub:true});
}
export function offer(state,actorId,itemId,quantity) {
 tradingActors(state);const trade=state.trade;requireRule(trade.participants.includes(actorId),'Not a trade participant');
 const item=state.items[itemId],actor=state.actors[actorId];requireRule(item?.location===`backpack:${actorId}`&&item.owner===actor.owner,'Offers come only from the participant’s backpack');
 usableOffer(state,item,actor.world);integer(quantity,0,item.quantity,'Offer quantity');
 requireRule(quantity<=Inv.available(state,item,trade.id),'This quantity is reserved elsewhere');
 if(quantity)trade.offers[actorId][itemId]=quantity;else delete trade.offers[actorId][itemId];
 trade.revision++;trade.confirmations=[];
 state.reservations[trade.id].entries=Object.assign({},...Object.values(trade.offers));
 emit(state,'trade','Offer changed; both confirmations were cleared.');
}
function usableOffer(state,item,world){Inv.usable(state,item,world);requireRule(item.durability!==0,'Repair broken gear before offering it');}
export function confirmTrade(state,actorId,revision) {
 const actors=tradingActors(state),trade=state.trade;requireRule(trade.participants.includes(actorId),'Not a trade participant');
 requireRule(revision===trade.revision,'The offer changed; inspect the new revision');
 requireRule(Object.values(trade.offers).some(o=>Object.keys(o).length),'Add something to the offer');
 if(!trade.confirmations.includes(actorId))trade.confirmations.push(actorId);
 if(trade.confirmations.length<2){emit(state,'trade','First confirmation recorded. Waiting for the other trader.');return;}
 const [a,b]=actors;
 for(const [source,target]of [[a,b],[b,a]]) {
  let outgoing=0,incoming=0;
  for(const [key,n]of Object.entries(trade.offers[source.id])) {const item=state.items[key];requireRule(item?.location===`backpack:${source.id}`&&item.owner===source.owner,'An offered item moved');usableOffer(state,item,source.world);requireRule(Inv.available(state,item,trade.id)>=n,'An offered quantity changed');outgoing+=Inv.definition(state,item).weight*n;}
  for(const [key,n]of Object.entries(trade.offers[target.id]))incoming+=Inv.definition(state,state.items[key]).weight*n;
  requireRule(Inv.hasCapacity(state,source.id,incoming-outgoing),`${source.name} cannot carry this exchange`);
 }
 for(const [source,target]of [[a,b],[b,a]])for(const [key,n]of Object.entries(trade.offers[source.id])) {
  const moved=Inv.moveQuantity(state,key,n,`backpack:${target.id}`,{owner:target.owner,reservation:trade.id});if(target.id===PLAYER)recordAcquisition(state,moved,'trade');
 }
 delete state.reservations[trade.id];trade.status='decided';trade.receipt=id(state,'trade-receipt');trade.committedAt=state.now;
 emit(state,'trade','Exchange committed atomically. Simulated cross-player replication is pending.',{stub:true,receipt:trade.receipt});
}
export function moveStorage(state,itemId,quantity,destination,objectId=null) {
 const actor=actorReady(state),item=state.items[itemId];requireRule(item,'Item no longer exists');
 requireRule(!state.worlds[actor.world].activeRaid||!Inv.reserved(state,itemId),'This item is reserved by an active raid');
 const backpack=`backpack:${PLAYER}`,vault='vault:'+actor.owner,object=objectId?findObject(state,objectId):null;
 if(destination==='vault'||item.location===vault) {
  requireRule(actor.world===HOME&&actor.position.map===HOME+'/keep','The protected vault is accessible only inside your own keep');
  const vaultObject=findObject(state,HOME+'/keep:vault');requireRule(nearObject(actor,vaultObject),'Move closer to the core vault');
 }
 let target;
 if(destination==='vault'){requireRule(item.location===backpack,'Deposit from your backpack');target=vault;}
 else if(destination==='display'){
  requireRule(actor.world===HOME&&object?.display&&object.map===actor.position.map&&nearObject(actor,object),'Use a nearby display in your own keep');
  requireRule(item.location===backpack&&Inv.at(state,'display:'+object.id).length===0,'The display must be empty; choose a backpack item');Inv.usable(state,item);target='display:'+object.id;
 }else if(destination==='container'){
  requireRule(object?.container&&object.map===actor.position.map&&nearObject(actor,object)&&!object.locked,'Use a nearby unlocked chest');requireRule(item.location===backpack,'Store items from your backpack');Inv.usable(state,item);target='container:'+object.id;
  requireRule(Inv.at(state,target).length<(object.capacity||32),'This container has no free lot slots');
 }else {
  target=backpack;requireRule(item.location!==backpack,'Already in your backpack');
  if(item.location.startsWith('vault:'))requireRule(item.location===vault,'A visitor cannot enumerate or withdraw another vault');
  else if(item.location.startsWith('cache:')) {
   const cache=state.caches[item.location.slice(6)];requireRule(cache&&cache.map===actor.position.map&&distance(cache,actor.position)<3.2,'Move closer to the loot cache');
  }else {
   const sourceId=item.location.replace(/^(display|container):/,'');const source=findObject(state,sourceId);
   requireRule(source&&source.map===actor.position.map&&nearObject(actor,source),'Move closer to that possession');requireRule(!source.protected&&!source.locked,'This container is protected or locked');
  }
  Inv.usable(state,item);requireRule(Inv.hasCapacity(state,PLAYER,Inv.definition(state,item).weight*quantity),'Not enough carrying capacity');
 }
 const moved=Inv.moveQuantity(state,itemId,quantity,target,{owner:actor.owner});
 if(destination==='display')object && (state.maps[object.map].objects.find(o=>o.id===object.id).itemId=moved.id);
 if(target===backpack&&actor.world!==HOME)recordAcquisition(state,moved,'raid');
 emit(state,'inventory',`${Inv.definition(state,moved).name} moved ${target===backpack?'to your backpack':destination==='vault'?'into protected storage':'to lootable storage'}.`);
}
export function changePolicy(state,worldId,{kind,ship,remove=false,simulate=false}) {
 const world=state.worlds[worldId];requireRule(world,'Unknown world');requireRule(worldId===HOME||simulate,'Only the owner can edit this world’s policy');
 requireRule(['visitors','creators'].includes(kind),'Unknown policy kind');requireRule(/^~[a-z-]{3,40}$/.test(ship),'Use a ship identity such as ~nec');
 requireRule(ship!==world.owner||kind==='creators','An owner cannot ban their own admission');
 const list=world.policy[kind==='visitors'?'bannedVisitors':'bannedCreators'];if(remove){const index=list.indexOf(ship);if(index>=0)list.splice(index,1);}else if(!list.includes(ship)){requireRule(list.length<64,'Policy limit reached');list.push(ship);}
 world.policyRevision++;
 if(state.trade?.status==='open'&&state.actors[PLAYER].world===worldId)abortTrade(state,'Trade cancelled because the host policy changed.');
 for(const actor of Object.values(state.actors))if(actor.world===worldId&&!actor.monster&&world.policy.bannedVisitors.includes(actor.owner)) {
  if(actor.id===PLAYER){actor.activity='ejected';emit(state,'policy','Visitor ban applied. Resolve host recovery to restore control; belongings are not confiscated.',{stub:simulate});}
 }
 const hero=state.actors[PLAYER];if(hero.world===worldId){const caps=Inv.derived(state,hero);hero.hp=Math.min(hero.hp,caps.hp);hero.mana=Math.min(hero.mana,caps.mana);hero.stamina=Math.min(hero.stamina,caps.stamina);}
 emit(state,'policy',`Policy revision ${world.policyRevision} recorded. Creator restrictions also apply to ingredient ancestry.`,{stub:simulate});
}
