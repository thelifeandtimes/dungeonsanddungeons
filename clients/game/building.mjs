import {HOME,PLAYER,BUILD_PARTS,MONSTERS,lookup} from './catalog.mjs';
import * as Inv from './inventory.mjs';
import {checkPlacement,collision,inFortress} from './world.mjs';
import {puzzleDefinition,validatePuzzle} from './puzzles.mjs';
import {requireRule,id,finite,integer,clone,safeName} from './util.mjs';
import {emit,actorReady} from './events.mjs';
import {spawnMonster} from './combat.mjs';

export function startEditor(state,mapId) {
 const actor=actorReady(state),map=state.maps[mapId];requireRule(map?.world===HOME,'Only your own world can be edited');
 requireRule(actor.world===HOME,'Return home before building');
 requireRule(state.now-actor.lastCombat>4500,'Leave combat before building');
 state.editor={map:mapId,baseRevision:map.revision,objects:clone(map.objects),terrain:clone(state.worlds[HOME].terrain),history:[],future:[],selection:null,dirty:false};
 emit(state,'builder',`Editing ${map.name}. Changes remain a draft until published.`);
}
function editor(state){requireRule(state.editor,'Open a builder first');return state.editor;}
function checkpoint(state) {const draft=editor(state);draft.history.push({objects:clone(draft.objects),terrain:clone(draft.terrain)});draft.history=draft.history.slice(-40);draft.future=[];draft.dirty=true;}
function partObject(state,part,x,z,rotation,options={}) {
 const map=state.maps[state.editor.map],angle=integer(rotation??0,0,3,'Quarter turn')*Math.PI/2;
 finite(x,-1536,1535,'X');finite(z,-1536,1535,'Z');
 const object={id:id(state,map.id+':placed'),kind:part.id,name:part.name,x,z,rotation:angle,size:(rotation%2?[...part.size].reverse():[...part.size]),walkable:!!part.walkable};
 if(part.kind==='station')object.station=part.id;
 if(part.id==='chest'){object.container=true;object.locked=!!options.locked;}
 if(part.id==='display')object.display=true;
 if(part.kind==='possession') {
  const used=new Set(state.editor.objects.map(o=>o.itemId));
  const candidates=Object.values(state.items).filter(i=>i.owner===state.actors[PLAYER].owner&&i.definition===part.item&&!used.has(i.id)&&Inv.available(state,i)===1&&(i.location===`backpack:${PLAYER}`||i.location.startsWith('display:'+map.id+':')));
  const item=options.itemId?candidates.find(i=>i.id===options.itemId):candidates[0];requireRule(item,`Carry an available ${part.name.toLowerCase()} before placing it`);
  Inv.usable(state,item,HOME);object.itemId=item.id;object.possession=true;
 }
 if(part.id==='arcade'||part.id==='trap') {object.puzzle=puzzleDefinition(options.puzzleKind||'memory',{seed:options.seed??42,length:options.length??4,seconds:options.seconds??120,attempts:3});object.escape=part.id==='trap';object.doorId=options.doorId||null;}
 if(part.id==='monster'){const monster=lookup(MONSTERS,options.monster||'sentinel');requireRule(monster,'Choose a known monster');object.monster=monster.id;object.budget=monster.budget;}
 if(part.portal) {
  const target=part.portal==='linked'?options.target:HOME+'/'+part.portal;
  requireRule(state.maps[target],'Choose an existing destination room');
  object.door={x,z:z+(part.id==='keep'?3.5:part.id==='well'?2:0),map:target,spawn:clone(state.maps[target].entry)};
 }
 return object;
}
export function place(state,input) {
 const draft=editor(state),part=lookup(BUILD_PARTS,input.part);requireRule(part,'Choose a building piece');
 requireRule(part.modes.includes(state.maps[draft.map].mode),'That piece belongs in a different map mode');
 checkpoint(state);const object=partObject(state,part,input.x,input.z,input.rotation||0,input);draft.objects.push(object);draft.selection=object.id;return object;
}
export function editObject(state,objectId,input) {
 const draft=editor(state),object=draft.objects.find(o=>o.id===objectId);requireRule(object,'Choose an object in the draft');
 requireRule(object.kind!=='vault'&&!object.id.endsWith(':exit'),'The vault and recovery exit stay anchored');
 checkpoint(state);
 if(input.remove) {
  requireRule(!Inv.at(state,'container:'+object.id).length,'Empty this station or chest before removing it');
  requireRule(!Object.values(state.jobs).some(j=>j.station===object.id&&j.status==='pending'),'A production job is using this station');
  if(object.door)requireRule(!Object.values(state.actors).some(a=>a.alive&&!a.monster&&a.id!==PLAYER&&a.position.map===object.door.map),'A visitor occupies the linked interior');
  draft.objects=draft.objects.filter(o=>o.id!==objectId);draft.selection=null;return;
 }
 if(input.x!==undefined) {finite(input.x,-1536,1535,'X');finite(input.z,-1536,1535,'Z');const dx=input.x-object.x,dz=input.z-object.z;object.x=input.x;object.z=input.z;if(object.door){object.door.x+=dx;object.door.z+=dz;}}
 if(input.rotation!==undefined){const turns=integer(input.rotation,0,3,'Quarter turn'),old=Math.round(object.rotation/(Math.PI/2))%2;object.rotation=turns*Math.PI/2;if(old!==turns%2&&object.size)object.size.reverse();}
 if(input.locked!==undefined&&object.container)object.locked=!!input.locked;
 if(input.puzzleKind){requireRule(['arcade','trap'].includes(object.kind),'That object has no puzzle');object.puzzle=puzzleDefinition(input.puzzleKind,{seed:input.seed??42,length:input.length??4,seconds:input.seconds??120,attempts:3});validatePuzzle(object.puzzle);}
 if(input.target){requireRule(object.door&&state.maps[input.target],'Choose a valid linked room');object.door.map=input.target;object.door.spawn=clone(state.maps[input.target].entry);}
 if(input.doorId!==undefined){requireRule(object.escape,'Only an escape seal binds an exit');requireRule(!input.doorId||draft.objects.some(o=>o.id===input.doorId&&o.door),'Choose a doorway in this room');object.doorId=input.doorId||null;}
 if(input.monster){const spec=lookup(MONSTERS,input.monster);requireRule(object.kind==='monster'&&spec,'Choose a valid monster');object.monster=spec.id;object.budget=spec.budget;}
}
export function paintTerrain(state,x,z,brush) {
 const draft=editor(state);requireRule(state.maps[draft.map].mode==='exterior','Terrain painting belongs outdoors');requireRule(['grass','path','water','cliff','clear'].includes(brush),'Unknown terrain brush');
 integer(x,-1500,1500,'X');integer(z,-1500,1500,'Z');requireRule(inFortress(x,z),'This first builder edits the fortress region');checkpoint(state);
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){if(!inFortress(x+dx,z+dz))continue;const key=`${x+dx},${z+dz}`;if(brush==='clear')delete draft.terrain[key];else draft.terrain[key]=brush;}
 requireRule(Object.keys(draft.terrain).length<=2048,'Terrain edit limit reached');
}
export function undo(state,redo=false) {
 const draft=editor(state),source=redo?draft.future:draft.history,target=redo?draft.history:draft.future;requireRule(source.length,'No more changes to '+(redo?'redo':'undo'));
 target.push({objects:clone(draft.objects),terrain:clone(draft.terrain)});const value=source.pop();draft.objects=value.objects;draft.terrain=value.terrain;draft.dirty=true;
}
function exitsReachable(state,map) {
 const start={x:Math.round(map.entry.x),z:Math.round(map.entry.z)},queue=[start],seen=new Set();
 requireRule(!collision(state,map.id,map.entry.x,map.entry.z,.28,{draft:true}),'Keep the recovery entry unobstructed');
 while(queue.length&&seen.size<2000){const p=queue.shift(),key=p.x+','+p.z;if(seen.has(key)||(map.mode==='exterior'&&!inFortress(p.x,p.z))||collision(state,map.id,p.x,p.z,.28,{draft:true}))continue;seen.add(key);
  for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]])queue.push({x:p.x+dx,z:p.z+dz});}
 for(const object of state.editor.objects.filter(o=>o.door)){const point=object.door;requireRule([...seen].some(key=>{const [x,z]=key.split(',').map(Number);return Math.hypot(x-point.x,z-point.z)<1.6;}),'A doorway has no reachable path from the recovery entry');}
}
export function validateDraft(state) {
 const draft=editor(state),map=state.maps[draft.map];checkPlacement(state,map,draft.objects);
 if(map.mode==='exterior')requireRule(draft.objects.some(o=>o.kind==='keep'&&o.door?.map===HOME+'/keep'),'Keep a structure linked to your core keep and vault');
 requireRule(draft.objects.filter(o=>o.kind==='monster').reduce((sum,o)=>sum+(lookup(MONSTERS,o.monster)?.budget||0),0)<=14,'This room exceeds the 14-point monster budget');
 for(const o of draft.objects)if(o.puzzle){validatePuzzle(o.puzzle);if(o.doorId)requireRule(draft.objects.some(d=>d.id===o.doorId&&d.door),'A puzzle references a missing bound doorway');}
 for(let i=0;i<draft.objects.length;i++)for(let j=i+1;j<draft.objects.length;j++) {
  const a=draft.objects[i],b=draft.objects[j];if(!a.size||!b.size||a.walkable||b.walkable||a.kind==='floor'||b.kind==='floor')continue;
  const changed=[a,b].some(o=>!map.objects.some(old=>old.id===o.id&&old.x===o.x&&old.z===o.z&&old.rotation===o.rotation));
  if(changed)requireRule(Math.abs(a.x-b.x)>=(a.size[0]+b.size[0])/2-.05||Math.abs(a.z-b.z)>=(a.size[1]+b.size[1])/2-.05,`${a.name} overlaps ${b.name}`);
 }
 exitsReachable(state,map);return true;
}
export function publish(state) {
 const draft=editor(state),map=state.maps[draft.map],world=state.worlds[HOME],actor=state.actors[PLAYER];
 actorReady(state);requireRule(state.now-actor.lastCombat>4500,'Leave combat before publishing a layout');
 requireRule(map.revision===draft.baseRevision,'The map revision changed; reopen the editor');requireRule(!world.activeRaid,'Structural layout is pinned while a raid is active');validateDraft(state);
 const oldById=new Map(map.objects.map(o=>[o.id,o])),newById=new Map(draft.objects.map(o=>[o.id,o])),cost={};
 for(const o of draft.objects)if(!oldById.has(o.id)){const part=lookup(BUILD_PARTS,o.kind);for(const [key,n]of Object.entries(part?.cost||{}))cost[key]=(cost[key]||0)+n;}
 for(const old of map.objects)if(old.door&&(!newById.has(old.id)||newById.get(old.id).x!==old.x||newById.get(old.id).z!==old.z))requireRule(!Object.values(state.actors).some(a=>a.alive&&!a.monster&&a.position.map===old.door.map),'That interior is occupied; its entrance cannot move');
 const payment=id(state,'build');Inv.reserveIngredients(state,actor,cost,payment);Inv.consumeReservation(state,payment);
 for(const old of map.objects)if(old.itemId&&!newById.has(old.id)) {
  const item=state.items[old.itemId];if(item?.location==='display:'+old.id){requireRule(item.owner===actor.owner&&Inv.available(state,item)===1,'That possession is no longer available');item.location=`backpack:${PLAYER}`;}
 }
 for(const o of draft.objects)if(o.itemId&&(!oldById.has(o.id)||oldById.get(o.id).itemId!==o.itemId)) {
  const item=state.items[o.itemId];requireRule(item&&item.owner===actor.owner&&Inv.available(state,item)===1,'A placed possession is unavailable');
  requireRule(item.location===`backpack:${PLAYER}`||item.location.startsWith('display:'+map.id+':'),'The possession is in another inventory');Inv.usable(state,item,HOME);item.location='display:'+o.id;
 }
 requireRule(Inv.hasCapacity(state,PLAYER),'Removing furniture would exceed carrying capacity');
 map.objects=clone(draft.objects);map.revision++;world.revision++;world.terrain=clone(draft.terrain);
 for(const seal of map.objects.filter(o=>o.escape&&o.doorId)){const old=oldById.get(seal.id);if(!old||old.doorId!==seal.doorId||JSON.stringify(old.puzzle)!==JSON.stringify(seal.puzzle))map.objects.find(o=>o.id===seal.doorId).locked=true;}
 for(const o of map.objects) {
  if(o.kind==='monster') {const existing=Object.values(state.actors).find(a=>a.source===o.id),old=oldById.get(o.id);if(!existing)spawnMonster(state,map.id,o.monster,o.x,o.z,{source:o.id,noReward:true});else if(old&&(old.monster!==o.monster||old.x!==o.x||old.z!==o.z)){delete state.actors[existing.id];spawnMonster(state,map.id,o.monster,o.x,o.z,{source:o.id,noReward:true});}}
  if(o.door&&o.kind==='keep'){const interior=state.maps[o.door.map],exit=interior.objects.find(e=>e.id.endsWith(':exit'));if(exit?.door){exit.door.map=map.id;exit.door.spawn={x:o.door.x,z:o.door.z+1.8};}}
 }
 for(const a of Object.values(state.actors))if(a.source&&a.position.map===map.id&&!newById.has(a.source))delete state.actors[a.id];
 if(actor.position.map===map.id&&collision(state,map.id,actor.position.x,actor.position.z)){actor.position.x=map.entry.x;actor.position.z=map.entry.z;}
 emit(state,'builder',`${map.name} published at revision ${map.revision}. Live item ownership was preserved.`);state.editor=null;
}
export function newRoom(state,name,kind='dungeon') {
 requireRule(['keep','dungeon'].includes(kind),'Choose a keep or dungeon room');requireRule(Object.keys(state.maps).length<60,'Room limit reached');
 const key=id(state,HOME+'/room'),map={id:key,world:HOME,kind,mode:'interior',name:safeName(name)||'New room',width:18,depth:16,revision:0,entry:{x:0,z:5.8},objects:[{id:key+':exit',kind:'door',name:'Recovery exit',x:0,z:7,rotation:0,walkable:true,door:{x:0,z:7,map:HOME+'/keep',spawn:{x:0,z:4.8}}}]};
 state.maps[key]=map;startEditor(state,key);return key;
}
export function exportBlueprint(state) {
 const draft=editor(state),map=state.maps[draft.map];return{schema:1,kind:map.kind,mode:map.mode,name:map.name,objects:clone(draft.objects),terrain:clone(draft.terrain)};
}
export function importBlueprint(state,input) {
 requireRule(input&&input.schema===1&&Array.isArray(input.objects)&&input.objects.length<=180,'Invalid blueprint');
 const draft=editor(state),map=state.maps[draft.map];requireRule(input.mode===map.mode,'Blueprint mode does not match this map');checkpoint(state);
 draft.objects=draft.objects.filter(o=>o.kind==='vault'||o.id.endsWith(':exit'));
 const remap=new Map(),bindings=[];
 for(const o of input.objects)if(String(o.id).endsWith(':exit'))remap.set(o.id,draft.objects.find(d=>d.id.endsWith(':exit'))?.id);
 for(const o of input.objects) {
  if(o.kind==='vault'||String(o.id).endsWith(':exit'))continue;
  const part=lookup(BUILD_PARTS,o.kind);if(!part)continue;
  const object=partObject(state,part,o.x,o.z,((Math.round(o.rotation/(Math.PI/2))%4)+4)%4,{puzzleKind:o.puzzle?.kind,seed:o.puzzle?.seed,length:o.puzzle?.parameters.length,seconds:o.puzzle?.parameters.seconds,monster:o.monster,target:o.door?.map,locked:o.locked});
  remap.set(o.id,object.id);if(o.escape&&o.doorId)bindings.push([object,o.doorId]);
  draft.objects.push(object);
 }
 for(const [object,oldId]of bindings){requireRule(remap.get(oldId),'Blueprint puzzle references an omitted doorway');object.doorId=remap.get(oldId);}
 requireRule(!input.terrain||Object.keys(input.terrain).length<=2048,'Terrain edit limit exceeded');
 if(input.terrain&&map.mode==='exterior')for(const [key,brush]of Object.entries(input.terrain)){requireRule(/^-?\d+,-?\d+$/.test(key)&&['grass','path','water','cliff'].includes(brush),'Invalid terrain entry');const [x,z]=key.split(',').map(Number);requireRule(inFortress(x,z),'Terrain edit is outside the buildable region');draft.terrain[key]=brush;}
 emit(state,'builder','Blueprint loaded as a draft. Publishing validates materials, doors and ownership.');
}
