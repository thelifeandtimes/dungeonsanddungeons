// Presentation-only derivations for the UI. Nothing here mutates game state or
// grants permission: the engine still validates every intent. These helpers
// predict outcomes so the interface can explain them before the player acts.
import * as C from './catalog.mjs';
import * as I from './inventory.mjs';
import * as W from './world.mjs';
import {validateDraft} from './building.mjs';
import {distance} from './util.mjs';

export const pretty=value=>String(value||'').replaceAll('_',' ').replaceAll('-',' ');
const ratingName=id=>C.RATINGS.find(r=>r.id===id)?.name||pretty(id);
const hostile=a=>!!(a&&(a.monster||a.hostileController));

/** Resolve a pick to its live record on the hero's current map (or the draft). */
export function resolvePick(state,pick) {
 if(!pick)return null;
 if(pick.kind==='actor'){const a=state.actors[pick.id];return a?{record:a,x:a.position.x,z:a.position.z,map:a.position.map,name:a.name}:null;}
 if(pick.kind==='node'){const n=W.findNode(state,pick.id);return n?{record:n,x:n.x,z:n.z,map:n.id.split(':')[1]+'/exterior',name:C.ITEMS[n.resource]?.name||n.name}:null;}
 if(pick.kind==='cache'){const c=state.caches[pick.id];return c?{record:c,x:c.x,z:c.z,map:c.map,name:c.cause?`${c.cause} · remains`:'Loot cache'}:null;}
 const draft=state.editor?.objects.find(o=>o.id===pick.id);if(draft)return{record:draft,x:draft.x,z:draft.z,map:state.editor.map,name:draft.name||pretty(draft.kind)};
 const o=W.findObject(state,pick.id);return o?{record:o,x:o.x,z:o.z,map:o.map,name:o.name||pretty(o.kind)}:null;
}

/** The single primary verb a target offers. Mirrors controller.interact(). */
export function verbFor(state,pick) {
 const hit=resolvePick(state,pick);if(!hit)return null;const o=hit.record;
 if(pick.kind==='actor')return o.id===C.PLAYER?null:o.trader?'Trade':hostile(o)?(o.alive?'Attack':null):null;
 if(pick.kind==='node')return 'Gather';
 if(pick.kind==='cache')return 'Loot';
 if(o.kind==='keep')return 'Enter keep';
 if(o.door)return o.locked?'Try door':'Enter';
 if(o.kind==='vault')return 'Open vault';
 if(o.station)return 'Craft here';
 if(o.puzzle)return o.escape?'Attempt seal':'Play';
 if(o.kind==='travel')return 'Plan travel';
 if(o.container||o.kind==='mimic')return o.locked?'Unlock':'Open';
 if(o.display)return 'Inspect';
 if(o.kind==='switch')return 'Use';
 if(['wall','broken-wall','pillar','floor','torch','gate'].includes(o.kind))return null;
 return 'Use';
}

/** Distance at which the controller acts without walking first. */
export function reachFor(state,pick) {
 const hit=resolvePick(state,pick);if(!hit)return 2.7;
 if(pick.kind==='actor')return hit.record.trader?3:Math.max(.8,attackRange(state,'strike')-.4);
 return hit.record.kind==='keep'?2.5:2.7;
}
export function attackRange(state,abilityId) {
 const spec=C.lookup(C.ABILITIES,abilityId);if(!spec)return 0;
 if(abilityId!=='strike')return spec.range;
 const main=I.activeEquipment(state,C.PLAYER).main;return I.definition(state,main)?.range||spec.range;
}

/** Where the hero stands relative to a target: on another map, in reach, or a walk away. */
export function proximity(state,pick) {
 const hit=resolvePick(state,pick),hero=state.actors[C.PLAYER];if(!hit)return null;
 if(hit.map&&hit.map!==hero.position.map)return{elsewhere:true,label:'In another area'};
 const point=hit.record.kind==='keep'&&hit.record.door?hit.record.door:hit,d=distance(hero.position,point),reach=reachFor(state,pick);
 return{distance:d,inReach:d<=reach+.05,label:d<=reach+.05?'Within reach':`${Math.round(d)} m away · will walk there`};
}

const SELF=new Set(['guard','cleanse','conceal','mend']);
/**
 * A readable readiness hint for one action-bar ability. Presentation only: the
 * button still submits and the engine returns the authoritative reason.
 */
export function abilityHint(state,abilityId,targetId) {
 const s=state,hero=s.actors[C.PLAYER],spec=C.lookup(C.ABILITIES,abilityId);
 if(!hero?.alive)return{state:'blocked',label:'Defeated'};
 if(hero.activity==='puzzle-bound')return{state:'blocked',label:'Bound'};
 if(hero.pending&&hero.pending.ability===abilityId){const total=Math.max(1,hero.pending.due-hero.pending.started);return{state:'windup',label:'Preparing',progress:Math.min(1,Math.max(0,(s.now-hero.pending.started)/total))};}
 if(hero.cooldownUntil>s.now)return{state:'cooldown',label:`${((hero.cooldownUntil-s.now)/1000).toFixed(1)}s`};
 if(hero.pending)return{state:'busy',label:'Busy'};
 const gear=I.activeEquipment(s,C.PLAYER),caps=I.derived(s,hero);
 if(abilityId==='shoot'&&gear.main?.definition!=='bow')return{state:'gear',label:'No bow'};
 if((abilityId==='guard'||abilityId==='bash')&&gear.off?.definition!=='shield')return{state:'gear',label:'No shield'};
 if(spec.unlock&&!Object.entries(spec.unlock).every(([k,v])=>caps.ratings[k]>=v)&&!hero.unlocks.includes(abilityId))return{state:'locked',label:'Locked'};
 const mana=Math.max(0,(spec.mana||0)-Math.floor(caps.ratings.intellect/8));
 if(hero.mana<mana)return{state:'short',label:`${mana} MP`};
 if(hero.stamina<(spec.stamina||0))return{state:'short',label:`${spec.stamina} SP`};
 if(SELF.has(abilityId))return{state:'ready',label:spec.mana?`${mana} MP`:`${spec.stamina} SP`};
 const target=s.actors[targetId];
 if(!target?.alive||!hostile(target))return{state:'no-target',label:'No foe'};
 const range=attackRange(s,abilityId);
 if(distance(hero.position,target.position)>range+.1)return{state:'far',label:'Approach'};
 return{state:'ready',label:spec.mana?`${mana} MP`:`${spec.stamina} SP`};
}

/** Rating deltas and side effects of equipping an item from the backpack. */
export function compareGear(state,itemId,slot=null) {
 const item=state.items[itemId];if(!item)return null;const d=I.definition(state,item);if(d.kind!=='gear')return null;
 const target=slot||d.slot,worn=I.equipment(state,C.PLAYER),current=worn[target],displaced=[];
 if(current&&current.id!==item.id)displaced.push(current);
 if(target==='main'&&d.twoHanded&&worn.off)displaced.push(worn.off);
 if(target==='off'&&worn.main&&I.definition(state,worn.main).twoHanded)displaced.push(worn.main);
 const totals={};const add=(mods,sign)=>{for(const [k,v]of Object.entries(mods||{}))totals[k]=(totals[k]||0)+sign*v;};
 add(d.mods,1);for(const old of displaced)add(I.definition(state,old).mods,-1);
 const base=I.ratingValues(state,state.actors[C.PLAYER],{gear:false});
 return{slot:target,current:current&&current.id!==item.id?current:null,displaced,
  deltas:Object.entries(totals).filter(([,v])=>v).map(([rating,delta])=>({rating,name:ratingName(rating),delta})).sort((a,b)=>b.delta-a.delta),
  unmet:Object.entries(d.requires||{}).filter(([k,v])=>base[k]<v).map(([rating,need])=>({rating,name:ratingName(rating),need,have:base[rating]}))};
}

/** Count available (unreserved) backpack quantities by item definition. */
export function carriedCounts(state) {
 const out={};for(const item of I.at(state,'backpack:'+C.PLAYER))out[item.definition]=(out[item.definition]||0)+I.available(state,item);return out;
}

/** Owned furnishing items still available for a draft placement. */
export function possessionsAvailable(state,partId) {
 const part=C.lookup(C.BUILD_PARTS,partId);if(part?.kind!=='possession'||!state.editor)return null;
 const map=state.maps[state.editor.map],used=new Set(state.editor.objects.map(o=>o.itemId));
 return Object.values(state.items).filter(i=>i.owner===state.actors[C.PLAYER].owner&&i.definition===part.item&&!used.has(i.id)&&I.available(state,i)===1&&(i.location==='backpack:'+C.PLAYER||i.location.startsWith('display:'+map.id+':'))).length;
}

/** Snap builder coordinates to the half-metre grid the builder uses. */
export const snap=(value,step=.5)=>Math.round(value/step)*step;

/**
 * Predict whether a draft placement would publish. Mirrors the checks in
 * building.validateDraft and world.checkPlacement for immediate feedback.
 */
export function previewPlacement(state,{part,x,z,rotation=0,ignore=null,monster=null}) {
 const draft=state.editor;if(!draft)return{valid:false,reason:'Open a builder first'};
 const spec=C.lookup(C.BUILD_PARTS,part),map=state.maps[draft.map];if(!spec)return{valid:false,reason:'Choose a piece'};
 if(!spec.modes.includes(map.mode))return{valid:false,reason:`${spec.name} belongs ${map.mode==='exterior'?'indoors':'outdoors'}`};
 if(map.mode==='exterior'?!W.inFortress(x,z):!(Math.abs(x)<map.width/2-.5&&Math.abs(z)<map.depth/2-.5))return{valid:false,reason:map.mode==='exterior'?'Outside your fortress grounds':'Outside the room'};
 if(!ignore&&spec.kind==='possession'&&!possessionsAvailable(state,part))return{valid:false,reason:`Carry an available ${spec.name.toLowerCase()} first`};
 if(spec.id==='monster'){const budget=draft.objects.filter(o=>o.kind==='monster'&&o.id!==ignore).reduce((n,o)=>n+(C.lookup(C.MONSTERS,o.monster)?.budget||0),0)+(C.lookup(C.MONSTERS,monster||'sentinel')?.budget||0);if(budget>14)return{valid:false,reason:`Monster budget ${budget} / 14`};}
 const size=rotation%2?[...spec.size].reverse():spec.size;
 if(!spec.walkable&&spec.id!=='floor'){
  for(const o of draft.objects){if(o.id===ignore||!o.size||o.walkable||o.kind==='floor')continue;
   if(Math.abs(x-o.x)<(size[0]+o.size[0])/2-.05&&Math.abs(z-o.z)<(size[1]+o.size[1])/2-.05)return{valid:false,reason:`Overlaps ${o.name||pretty(o.kind)}`};}
  if(Math.abs(map.entry.x-x)<size[0]/2+.28&&Math.abs(map.entry.z-z)<size[1]/2+.28)return{valid:false,reason:'Blocks the recovery entry'};
 }
 return{valid:true,reason:spec.cost&&Object.keys(spec.cost).length?'Costs '+costText(spec.cost)+' at publish':spec.kind==='possession'?'Uses an owned item':'Free'};
}
export function previewPaint(state,x,z) {
 return W.inFortress(Math.round(x),Math.round(z))?{valid:true,reason:'Paints a 3 × 3 patch'}:{valid:false,reason:'Outside your fortress grounds'};
}
export const costText=cost=>Object.entries(cost||{}).map(([id,n])=>`${n} ${C.ITEMS[id]?.name.toLowerCase()||id}`).join(' + ')||'free';

/** Draft status: change count, publish cost vs carried materials and validation. */
export function draftSummary(state) {
 const draft=state.editor;if(!draft)return null;const map=state.maps[draft.map],old=new Set(map.objects.map(o=>o.id)),cost={};
 for(const o of draft.objects)if(!old.has(o.id))for(const [k,n]of Object.entries(C.lookup(C.BUILD_PARTS,o.kind)?.cost||{}))cost[k]=(cost[k]||0)+n;
 const have=carriedCounts(state),short=Object.entries(cost).filter(([k,n])=>(have[k]||0)<n).map(([k,n])=>({id:k,name:C.ITEMS[k]?.name||k,need:n,have:have[k]||0}));
 let validation={ok:true,reason:'Ready to publish'};try{validateDraft(state);}catch(error){validation={ok:false,reason:error.message};}
 if(validation.ok&&short.length)validation={ok:false,reason:`Carry ${short.map(s=>`${s.need-s.have} more ${s.name.toLowerCase()}`).join(', ')}`};
 return{map,changes:draft.history.length,dirty:draft.dirty,canUndo:draft.history.length>0,canRedo:draft.future.length>0,cost,have,short,validation,added:draft.objects.filter(o=>!old.has(o.id)).length};
}

const LABELS={action:i=>C.lookup(C.ABILITIES,i.ability)?.name||'Action',interact:()=>'Interact',harvest:()=>'Gather',equip:()=>'Equip',unequip:()=>'Unequip',consume:()=>'Use item',storage:i=>({vault:'Deposit in vault',backpack:'Take to backpack',container:'Store in chest',display:'Place on display'})[i.destination]||'Move item',
 travel:i=>i.world===C.HOME?'Return home':'Travel',craft:()=>'Start production','cancel-job':()=>'Cancel production','trade-start':()=>'Open trade','trade-offer':()=>'Change offer','trade-confirm':()=>'Confirm trade','trade-cancel':()=>'Cancel trade',
 'editor-start':()=>'Open builder','editor-place':i=>'Place '+(C.lookup(C.BUILD_PARTS,i.part)?.name.toLowerCase()||'piece'),'editor-update':i=>i.remove?'Remove piece':i.x!==undefined?'Move piece':i.rotation!==undefined?'Rotate piece':'Configure piece','editor-paint':i=>'Paint '+i.brush,'editor-undo':i=>i.redo?'Redo':'Undo','editor-publish':()=>'Publish layout','editor-close':()=>'Discard draft','editor-room':()=>'Create room','editor-import':()=>'Import blueprint',
 'puzzle-start':()=>'Start puzzle','puzzle-input':()=>'Puzzle move','puzzle-hint':()=>'Hint','puzzle-surrender':()=>'Surrender',respawn:()=>'Respawn',recover:()=>'Recover control','settle-recovery':()=>'Settle recovery',demo:i=>'Simulate '+pretty(i.scenario),settings:()=>'Settings','unlock-container':()=>'Unlock',create:()=>'Create character',appearance:()=>'Save appearance',respec:()=>'Reallocate',unlock:()=>'Learn ability',drop:()=>'Drop',split:()=>'Split lot',merge:()=>'Merge lots',repair:()=>'Repair',upgrade:()=>'Apply upgrade',policy:()=>'Change policy','create-item':()=>'Craft item'};
export const intentLabel=intent=>(LABELS[intent?.type]||(()=>pretty(intent?.type)))(intent||{});
/** Map an adapter result to one of the distinct outcome states shown to the player. */
export function outcomeState(result) {
 if(!result)return 'sending';if(result.duplicate)return 'replayed';if(result.accepted)return 'accepted';if(result.pending)return 'pending';return 'rejected';
}

export const ABILITY_ICONS={strike:'⚔',shoot:'➶',ember:'✹',mend:'✚',guard:'⛨',cleanse:'✧',conceal:'◐',bash:'⛊'};
const ATTACKS=[['strike','Melee'],['bash','Melee · stun'],['shoot','Ranged'],['ember','Magic · area']];
const SUPPORT=[['guard','Block'],['mend','Heal'],['cleanse','Cure'],['conceal','Hide']];
/** The foe an attack would aim at: the selected hostile, else the nearest visible one. */
export function attackTarget(state,{nearby=[],selection=null}={}) {
 const picked=selection?.kind==='actor'?state.actors[selection.id]:null;
 if(hostile(picked)&&picked.alive)return picked.id;
 return nearby.find(o=>o.pick.kind==='actor'&&o.distance<14&&hostile(state.actors[o.pick.id])&&state.actors[o.pick.id].alive)?.pick.id||null;
}
/**
 * The intent tree behind the action wheel: top-level intents (attack, gather,
 * interact, support, items), each with leaves the player can choose. `nearby` is
 * the controller's interactables() list. Leaves describe an intent to send; the
 * engine still accepts or rejects it.
 */
export function intentTree(state,{nearby=[],selection=null}={}) {
 const s=state,foe=attackTarget(s,{nearby,selection}),foeName=foe?s.actors[foe].name:null;
 const ability=(id,sub,target)=>{const spec=C.lookup(C.ABILITIES,id),h=abilityHint(s,id,target);return{id:'ability:'+id,ability:id,label:spec.name,sub,icon:ABILITY_ICONS[id]||'✦',key:spec.key,state:h.state,hint:h.label,run:{kind:'ability',ability:id,target}};};
 const near=o=>`${Math.max(0,Math.round(o.distance))} m`;
 const pickLeaf=(o,label,sub,icon)=>({id:'pick:'+o.pick.kind+'|'+o.pick.id,label,sub,icon,state:'ready',hint:near(o),run:{kind:'pick',pick:o.pick}});
 const nodes=nearby.filter(o=>o.pick.kind==='node'&&o.distance<25).slice(0,4).map(o=>pickLeaf(o,resolvePick(s,o.pick)?.name||o.name,'Gather','◆'));
 const things=nearby.filter(o=>o.pick.kind!=='node'&&o.distance<25&&!(o.pick.kind==='actor'&&hostile(s.actors[o.pick.id]))&&verbFor(s,o.pick));
 const chosen=selection&&things.find(o=>o.pick.kind===selection.kind&&o.pick.id===selection.id);
 const uses=[...(chosen?[chosen]:[]),...things.filter(o=>o!==chosen)].slice(0,4).map(o=>pickLeaf(o,verbFor(s,o.pick),resolvePick(s,o.pick)?.name||o.name,'✋'));
 const lots=new Map();for(const item of I.at(s,'backpack:'+C.PLAYER)){const d=I.definition(s,item);if(d.kind==='consumable'&&!lots.has(item.definition))lots.set(item.definition,{item,d,total:0});if(lots.has(item.definition))lots.get(item.definition).total+=item.quantity;}
 const items=[...lots.values()].slice(0,4).map(({item,d,total})=>({id:'item:'+item.id,label:d.name,sub:'Use',icon:'◈',state:'ready',hint:'×'+total,run:{kind:'consume',item:item.id}}));
 const branch=(id,label,icon,children,empty,sub)=>({id,label,icon,sub,children,state:children.length?'ready':'empty',hint:children.length?'':empty});
 return [
  branch('items','Items','◈',items,'No consumables carried','Tonics & food'),
  branch('gather','Gather','◆',nodes,s.maps[s.actors[C.PLAYER].position.map]?.mode==='exterior'?'Nothing to gather nearby':'Resources grow outdoors','Nearby resources'),
  branch('attack','Attack','⚔',ATTACKS.map(([id,sub])=>ability(id,sub,foe)),'',foeName?'At '+foeName:'No foe nearby'),
  branch('interact','Interact','✋',uses,'Nothing to use nearby','Open, enter, trade'),
  branch('support','Support','⛨',SUPPORT.map(([id,sub])=>ability(id,sub,null)),'','Guard, heal, cure'),
 ];
}
