import {PLAYER,HOME,RECIPES,ITEMS,lookup,RATINGS,SLOTS} from './catalog.mjs';
import * as Inv from './inventory.mjs';
import {findObject,findNode,nearObject} from './world.mjs';
import {requireRule,id,integer,safeName} from './util.mjs';
import {emit,actorReady,recordAcquisition,train} from './events.mjs';

export function harvest(state,nodeId) {
 const actor=actorReady(state),node=findNode(state,nodeId);requireRule(node,'That resource node is unavailable');
 requireRule(actor.position.map===actor.world+'/exterior'&&nodeId.startsWith('node:'+actor.world+':'),'This node is in another world');
 requireRule(nearObject(actor,node),'Move closer to harvest');
 const world=state.worlds[actor.world];let stored=world.nodes[nodeId];
 if(!stored)stored=world.nodes[nodeId]={remaining:node.quantity,cycle:0,respawnAt:0};
 if(!stored.remaining&&state.now>=stored.respawnAt){stored.remaining=node.quantity;stored.cycle++;}
 requireRule(stored.remaining>0,`This node regrows in ${Math.ceil((stored.respawnAt-state.now)/1000)} seconds`);
 const quantity=Math.min(2,stored.remaining);requireRule(Inv.hasCapacity(state,PLAYER,ITEMS[node.resource].weight*quantity),'Your pack is too heavy');
 const receipt=id(state,'harvest');
 const item=Inv.mint(state,node.resource,quantity,`backpack:${PLAYER}`,{issuer:world.owner,creator:world.owner,source:{world:world.id,biome:world.biome,node:node.id,receipt}});
 Inv.usable(state,item);stored.remaining-=quantity;if(!stored.remaining)stored.respawnAt=state.now+60000;
 recordAcquisition(state,item,'harvest');train(state,PLAYER,'craft',`${nodeId}:${stored.cycle}`,1);
 emit(state,'harvest',`Gathered ${quantity} ${ITEMS[node.resource].name.toLowerCase()}.`);
}
export function beginJob(state,recipeId,stationId) {
 const actor=actorReady(state),recipe=lookup(RECIPES,recipeId),station=findObject(state,stationId);
 requireRule(recipe&&station?.station===recipe.station,'This station cannot make that recipe');
 requireRule(station.map===actor.position.map&&nearObject(actor,station),'Move closer to the station');
 requireRule(Object.values(state.jobs).filter(j=>j.status==='pending'&&j.actor===PLAYER).length<4,'At most four local jobs can be queued');
 requireRule(Inv.at(state,'container:'+stationId).length+Object.values(state.jobs).filter(j=>j.station===stationId&&j.status==='pending').length<(station.capacity||32),'Collect output to free station capacity');
 if(recipe.expedition)requireRule(actor.milestones.some(m=>m.materials.some(def=>Object.keys(recipe.inputs).includes(def))),'Complete a foreign expedition with a required material first');
 const key=id(state,'job');Inv.reserveIngredients(state,actor,recipe.inputs,key);
 const job={id:key,recipe:recipeId,actor:PLAYER,world:actor.world,map:actor.position.map,station:stationId,started:state.now,due:state.now+recipe.duration,status:'pending'};
 state.jobs[key]=job;emit(state,'production',`${recipe.name} queued. Ingredients are reserved; output will remain in the station.`);return job;
}
export function cancelJob(state,key) {
 const job=state.jobs[key];requireRule(job?.actor===PLAYER&&job.status==='pending','Only an unfinished job can be cancelled');
 delete state.reservations[key];job.status='cancelled';emit(state,'production','Production cancelled; unconsumed inputs released.');
}
export function advanceJobs(state) {
 for(const job of Object.values(state.jobs))if(job.status==='pending'&&job.due<=state.now) {
  const station=findObject(state,job.station);if(Inv.at(state,'container:'+job.station).length>=(station?.capacity||32)){if(!job.capacityBlocked)emit(state,'production','Station output is full. Reserved work waits for a free slot.');job.capacityBlocked=true;continue;}job.capacityBlocked=false;
  const recipe=lookup(RECIPES,job.recipe),actor=state.actors[job.actor],world=state.worlds[job.world];
  const entries=state.reservations[job.id]?.entries;
  if(!entries||Object.keys(entries).some(key=>!state.items[key]||Inv.policyProblem(world,state.items[key]))||world.policy.bannedVisitors.includes(actor.owner)) {
   delete state.reservations[job.id];job.status='cancelled';job.reason='Inputs no longer eligible under the current policy';emit(state,'production',job.reason);continue;
  }
  const provenance=Inv.consumeReservation(state,job.id);
  const item=Inv.mint(state,recipe.output,recipe.quantity,'container:'+job.station,{issuer:world.owner,creator:world.owner,owner:actor.owner,...provenance,source:{world:world.id,recipe:recipe.id,version:1,job:job.id}});
  job.status='completed';job.output=item.id;job.receipt=id(state,'production-receipt');train(state,job.actor,recipe.station==='alchemy'?'alchemy':'craft',job.id,2);
  emit(state,'production',`${recipe.name} completed. Collect the output from the lootable station.`,{item:item.id});
 }
}
export function consumeItem(state,itemId) {
 const actor=actorReady(state),item=Inv.usable(state,state.items[itemId]),def=Inv.definition(state,item);
 requireRule(item.location===`backpack:${PLAYER}`&&def.kind==='consumable','Choose a consumable in your backpack');
 requireRule(Inv.available(state,item)>=1,'That consumable is reserved');requireRule(state.now-actor.lastConsumable>=def.cooldown,'Your consumable is on cooldown');
 const key=id(state,'consume');state.reservations[key]={kind:'consume',entries:{[itemId]:1}};
 actor.pending={id:key,kind:'consume',item:itemId,started:state.now,due:state.now+400,recovery:350,map:actor.position.map};
 emit(state,'action',`Using ${def.name.toLowerCase()}…`);
}
export function repair(state,itemId,stationId) {
 const actor=actorReady(state),item=Inv.usable(state,state.items[itemId]),def=Inv.definition(state,item),station=findObject(state,stationId);
 requireRule(Inv.carried(state).some(i=>i.id===item.id)&&def.durability,'Choose your carried equipment');
 requireRule(station?.station==='forge'&&station.map===actor.position.map&&nearObject(actor,station),'Repair at a nearby forge');
 requireRule(Inv.available(state,item)===1,'That item is reserved');requireRule(item.durability<def.durability,'Already fully repaired');
 const key=id(state,'repair');Inv.reserveIngredients(state,actor,{stone:1,wood:1},key);Inv.consumeReservation(state,key);item.durability=def.durability;
 emit(state,'inventory',`${def.name} repaired.`);
}
export function createItemDefinition(state,input) {
 const actor=actorReady(state);requireRule(actor.world===HOME,'Design an item at home');
 const name=safeName(input.name);requireRule(name.length>=2,'Give the item a name');
 requireRule(Object.keys(state.definitions).length<30,'Local custom definition limit reached');
 const base=ITEMS[input.base];requireRule(base&&['gear','decor'].includes(base.kind),'Choose an equipment or decoration base');
 const mods={};let budget=0;
 for(const [key,value]of Object.entries(input.mods||{})){requireRule(RATINGS.some(r=>r.id===key),'Unknown rating');integer(value,0,6,'Bonus');mods[key]=value;budget+=value;}
 requireRule(budget<=12,'Custom items have a 12-point modifier budget');
 const key=id(state,'custom'),payment=id(state,'design');Inv.reserveIngredients(state,actor,{wood:2,stone:2},payment);const provenance=Inv.consumeReservation(state,payment);
 state.definitions[key]={...base,name,mods,custom:true};
 const item=Inv.mint(state,key,1,`backpack:${PLAYER}`,{...provenance,source:{world:HOME,definition:key,ruleVersion:1}});
 requireRule(Inv.hasCapacity(state,PLAYER),'Not enough carrying capacity');emit(state,'craft',`${name} created with retained material provenance.`,{item:item.id});return item;
}
