import {ITEMS,RATINGS,SLOTS,PLAYER,HOME,POINT_BUDGET,RATING_CAP} from './catalog.mjs';
import {requireRule,id,clamp,integer} from './util.mjs';

export const definition=(state,item)=>state.definitions[item?.definition]||ITEMS[item?.definition];
export const at=(state,location)=>Object.values(state.items).filter(i=>i.location===location);
export const carried=(state,actor=PLAYER)=>Object.values(state.items).filter(i=>i.location===`backpack:${actor}`||i.location.startsWith(`equipped:${actor}:`));
export function creators(item) {
 if(!item||typeof item.issuer!=='string'||typeof item.creator!=='string'||!Array.isArray(item.creators)||item.creators.length>16||!item.creators.includes(item.issuer)||!item.creators.includes(item.creator)||!Array.isArray(item.lineage)||item.lineage.length>32)return null;
 return item.creators;
}
export function policyProblem(world,item) {
 const ancestry=creators(item);if(!ancestry)return 'Unverifiable or over-budget provenance';
 const blocked=ancestry.find(ship=>world.policy.bannedCreators.includes(ship));return blocked?`Creator ${blocked} is banned`:null;
}
export function usable(state,item,worldId=state.actors[PLAYER].world) {
 requireRule(item&&definition(state,item),'Unknown item');
 const problem=policyProblem(state.worlds[worldId],item);requireRule(!problem,problem);return item;
}
export function reserved(state,itemId,except=null) {
 return Object.entries(state.reservations).reduce((sum,[key,res])=>sum+(key===except?0:(res.entries[itemId]||0)),0);
}
export function available(state,item,except=null){return item.quantity-reserved(state,item.id,except);}
export function mint(state,def,quantity,location,{issuer=state.worlds[HOME].owner,creator=issuer,owner=state.actors[PLAYER]?.owner||issuer,creators:ancestry=[],lineage=[],source=null}={}) {
 const d=state.definitions[def]||ITEMS[def];requireRule(d,'Unknown item definition');integer(quantity,1,9999,'Quantity');
 requireRule(['resource','consumable'].includes(d.kind)||quantity===1,'Equipment and possessions are individual instances');
 const inherited=[...new Set([issuer,creator,...ancestry])];requireRule(inherited.length<=16&&lineage.length<=32,'Provenance budget exceeded');
 const item={id:id(state,issuer+'/item'),definition:def,quantity,owner,issuer,creator,creators:inherited,lineage:[...lineage],source,location,issuedAt:state.now,durability:d.durability??null};
 state.items[item.id]=item;return item;
}
export function moveQuantity(state,itemId,quantity,location,{owner=null,reservation=null}={}) {
 const item=state.items[itemId];requireRule(item,'Item no longer exists');integer(quantity,1,item.quantity,'Quantity');
 requireRule(available(state,item,reservation)>=quantity,'Those items are reserved for another operation');
 if(quantity===item.quantity){item.location=location;if(owner)item.owner=owner;return item;}
 item.quantity-=quantity;
 const newItem={...structuredClone(item),id:id(state,item.issuer+'/lot'),quantity,location,owner:owner||item.owner};
 state.items[newItem.id]=newItem;return newItem;
}
export function consume(state,itemId,quantity,{reservation=null}={}) {
 const item=state.items[itemId];requireRule(item,'Item no longer exists');integer(quantity,1,item.quantity,'Quantity');
 requireRule(available(state,item,reservation)>=quantity,'Those items are reserved');
 item.quantity-=quantity;if(!item.quantity)delete state.items[itemId];
}
export function ratingValues(state,actor=state.actors[PLAYER],{gear=true}={}) {
 const result=Object.fromEntries(RATINGS.map(r=>[r.id,1+(actor.allocation?.[r.id]||0)+(actor.training?.[r.id]||0)]));
 if(gear)for(const item of carried(state,actor.id).filter(i=>i.location.startsWith('equipped:'))) {
  if(policyProblem(state.worlds[actor.world],item)||item.durability===0)continue;
  for(const [key,value]of Object.entries(definition(state,item).mods||{}))result[key]=(result[key]||0)+value;
 }
 for(const effect of actor.effects||[])if(effect.until>state.now&&effect.kind==='fed'&&!effect.creators?.some(c=>state.worlds[actor.world].policy.bannedCreators.includes(c)))result.recovery+=effect.amount;
 return result;
}
export function derived(state,actor=state.actors[PLAYER]) {
 const r=ratingValues(state,actor);return{hp:actor.monster?actor.maxHp:80+r.vitality*6,mana:actor.monster?80:20+r.mana*4,stamina:40+r.stamina*3,
  capacity:30+r.carry*5,hit:clamp(.72+r.accuracy*.008,.1,.98),crit:clamp(.04+r.critChance*.008,0,.5),recovery:clamp(1-r.speed*.012,.45,1),ratings:r};
}
export function weight(state,actor=PLAYER) {return carried(state,actor).reduce((sum,item)=>sum+definition(state,item).weight*item.quantity,0);}
export function hasCapacity(state,actor,extra=0) {return weight(state,actor)+extra<=derived(state,state.actors[actor]).capacity+.0001;}
export function checkAllocation(points) {
 requireRule(points&&Object.keys(points).length===24,'Allocate all 24 ratings');
 for(const r of RATINGS)integer(points[r.id],0,RATING_CAP-1,r.name);
 requireRule(Object.values(points).reduce((sum,v)=>sum+v,0)===POINT_BUDGET,`Spend exactly ${POINT_BUDGET} allocation points`);return true;
}
export function equipment(state,actor=PLAYER) {return Object.fromEntries(SLOTS.map(([slot])=>[slot,at(state,`equipped:${actor}:${slot}`)[0]||null]));}
export function activeEquipment(state,actor=PLAYER) {
 const world=state.worlds[state.actors[actor].world];return Object.fromEntries(Object.entries(equipment(state,actor)).map(([slot,item])=>[slot,item&&!policyProblem(world,item)&&item.durability!==0?item:null]));
}
export function equip(state,actorId,itemId,slot=null) {
 const actor=state.actors[actorId],item=usable(state,state.items[itemId],actor.world),d=definition(state,item),slots=equipment(state,actorId);
 requireRule(item.owner===actor.owner&&item.location===`backpack:${actorId}`,'Only your backpack gear can be equipped');
 requireRule(d.kind==='gear','This item is not equipment');requireRule(available(state,item)===1,'This gear is reserved');
 const target=slot||d.slot;requireRule(SLOTS.some(([key])=>key===target),'Unknown equipment slot');
 requireRule(target===d.slot||(target==='off'&&d.off),'Item does not fit that slot');
 if(target==='off'&&d.off)requireRule(actor.unlocks.includes('dual-wield'),'Unlock dual wield before using an off-hand weapon');
 const base=ratingValues(state,actor,{gear:false});for(const [key,value]of Object.entries(d.requires||{}))requireRule(base[key]>=value,`Requires ${value} ${key}`);
 requireRule(d.durability===undefined||item.durability>0,'Repair this broken item first');
 const remove=new Set();if(slots[target])remove.add(slots[target].id);
 if(target==='main'&&d.twoHanded&&slots.off)remove.add(slots.off.id);
 if(target==='off'&&slots.main&&definition(state,slots.main).twoHanded)remove.add(slots.main.id);
 for(const key of remove){requireRule(available(state,state.items[key])===1,'Conflicting equipment is reserved');state.items[key].location=`backpack:${actorId}`;}
 item.location=`equipped:${actorId}:${target}`;
 const caps=derived(state,actor);actor.hp=Math.min(actor.hp,caps.hp);actor.mana=Math.min(actor.mana,caps.mana);actor.stamina=Math.min(actor.stamina,caps.stamina);
}
export function reserveIngredients(state,actor,requirements,key) {
 const entries={},items=at(state,`backpack:${actor.id}`);
 for(const [def,quantity]of Object.entries(requirements)) {
  let left=quantity;
  for(const item of items.filter(i=>i.definition===def)) {
   usable(state,item,actor.world);const take=Math.min(left,available(state,item));if(take>0){entries[item.id]=take;left-=take;}if(!left)break;
  }requireRule(left===0,`Need ${quantity} ${ITEMS[def]?.name||def}`);
 }
 state.reservations[key]={kind:'production',entries};return entries;
}
export function consumeReservation(state,key) {
 const reservation=state.reservations[key];requireRule(reservation,'Reservation was lost');
 const items=Object.keys(reservation.entries).map(id=>state.items[id]);requireRule(items.every(Boolean),'Reserved input is missing');
 const ancestry=[...new Set(items.flatMap(item=>creators(item)||[]))],lineage=items.map(item=>item.id);
 requireRule(ancestry.length<=16&&lineage.length<=32,'Provenance budget exceeded');
 for(const [itemId,quantity]of Object.entries(reservation.entries))consume(state,itemId,quantity,{reservation:key});
 delete state.reservations[key];return {creators:ancestry,lineage};
}
export function validateLedger(state) {
 const occupied=new Set();
 for(const [key,item]of Object.entries(state.items)) {
  requireRule(item.id===key&&definition(state,item),'Invalid item identity');integer(item.quantity,1,9999,'Item quantity');requireRule(creators(item),'Invalid item provenance');
  requireRule(typeof item.location==='string'&&item.location.length<200,'Invalid item location');
  if(item.location.startsWith('equipped:')) {requireRule(item.quantity===1&&!occupied.has(item.location),'Duplicate equipment slot');occupied.add(item.location);}
  requireRule(reserved(state,item.id)<=item.quantity,'Over-reserved item quantity');
 }
 for(const reservation of Object.values(state.reservations))for(const [key,n]of Object.entries(reservation.entries)){requireRule(state.items[key],'Reservation points to a missing item');integer(n,1,state.items[key].quantity,'Reserved quantity');}
 for(const actor of Object.values(state.actors)) {
  const gear=equipment(state,actor.id);requireRule(!(gear.main&&definition(state,gear.main).twoHanded&&gear.off),'Two-handed equipment conflicts');
 }
 return true;
}
