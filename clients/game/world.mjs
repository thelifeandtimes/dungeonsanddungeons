import * as Terrain from '../../design/experiments/exterior-world/world.mjs';
import {BIOMES,HOME,BUILD_PARTS,lookup} from './catalog.mjs';
import {hash,distance,requireRule} from './util.mjs';
export const CHUNK_SIZE=Terrain.CHUNK_SIZE;
export const ChunkStream=Terrain.ChunkStream;
export const groundHeight=Terrain.groundHeight;
export const chunkAt=Terrain.chunkAt;
export const chunkKey=Terrain.chunkKey;
export const region={x:-4,z:-6,width:32,depth:36};
const chunkDescriptors=new Map();
export function inFortress(x,z){return x>=region.x&&x<=region.x+region.width&&z>=region.z&&z<=region.z+region.depth;}
export function surfaceAt(world,x,z) {
 const edited=world.terrain[`${Math.floor(x)},${Math.floor(z)}`];if(edited)return edited;
 if(inFortress(x,z))return 'path';
 // Fixed coordinate functions keep adjacent streamed chunks and collision in agreement.
 // Crossings every 48 m leave a traversable route across the river.
 if(world.biome==='prairie-river-valley'){const river=62+Math.sin(z/27)*7,crossing=Math.abs(((z%48)+48)%48-24)<3;if(Math.abs(x-river)<3.2)return crossing?'path':'water';}
 if(world.biome==='swampy-marshland'){const px=((x%40)+40)%40-30,pz=((z%40)+40)%40-28;if(px*px/20+pz*pz/10<1)return 'water';}
 if(world.biome==='arctic-tundra')return 'snow';
 if(world.biome==='desert')return 'sand';
 return 'grass';
}
export function makeWorld(id,biome,owner,index=0) {
 const meta=lookup(BIOMES,biome);return{id,name:id===HOME?'The Hearth':meta.short,biome,owner,revision:1,policyRevision:1,tier:1,
  policy:{bannedVisitors:[],bannedCreators:index===2?['~doznec']:[]},nodes:{},drafts:{},terrain:{},activeRaid:null};
}
function object(map,id,kind,x,z,extra={}){return{id:map+':'+id,kind,x,z,rotation:0,...extra};}
export function makeMaps(world) {
 const out=world.id+'/exterior',keep=world.id+'/keep',dungeon=world.id+'/dungeon',deep=world.id+'/sanctum';
 const outdoor={id:out,world:world.id,kind:'exterior',mode:'exterior',name:'Fortress grounds',revision:1,entry:{x:12,z:21},objects:[]};
 outdoor.objects=[
  object(out,'keep','keep',12,2,{name:'Keep door',size:[7,6],door:{x:12,z:5.5,map:keep,spawn:{x:0,z:5.8}}}),
  object(out,'well','well',25,10,{name:'Descend into the old well',size:[2,2],door:{x:25,z:12,map:dungeon,spawn:{x:0,z:6.2}}}),
  object(out,'workbench','workbench',2,12,{name:'Crafting bench',size:[2.5,1.5],station:'workbench'}),
  object(out,'forge','forge',3,6,{name:'Forge',size:[2,2],station:'forge'}),
  object(out,'alchemy','alchemy',21,14,{name:'Alchemy bench',size:[2.5,1.5],station:'alchemy'}),
  object(out,'manufacturing','manufacturing',21,20,{name:'Manufacturing bench',size:[3,1.5],station:'manufacturing'}),
  object(out,'supply','chest',4,21,{name:'Supply chest · lootable',size:[1.5,1],container:true,locked:false}),
  object(out,'portal','travel',0,24,{name:'Wayfarer stone',size:[1,1]}),
  object(out,'light-a','torch',8,8,{name:'Brazier',size:[.7,.7]}),object(out,'light-b','torch',16,8,{name:'Brazier',size:[.7,.7]}),
  object(out,'wall-left','wall',-2,10,{name:'Fortress wall',size:[.8,3.2],rotation:Math.PI/2}),
  object(out,'wall-right','wall',27,23,{name:'Fortress wall',size:[.8,3.2],rotation:Math.PI/2}),
 ];
 const keepMap={id:keep,world:world.id,kind:'keep',mode:'interior',name:'The keep',revision:1,width:18,depth:16,entry:{x:0,z:5.8},objects:[
  object(keep,'exit','door',0,7,{name:'Return to the grounds',walkable:true,door:{x:0,z:7,map:out,spawn:{x:12,z:7.4}}}),
  object(keep,'vault','vault',-6,-4,{name:'Core vault · protected',size:[2,1.5],protected:true}),
  object(keep,'chest','chest',-2.8,-4,{name:'Household chest · lootable',size:[1.5,1],container:true}),
  object(keep,'display','display',3,-4,{name:'Trophy display · lootable',size:[1,1],display:true}),
  object(keep,'arcade','arcade',6,-4,{name:'Rune arcade',size:[1.5,.8],possession:true,puzzle:{kind:'memory',version:1,seed:world.id.length*3,parameters:{length:4,seconds:120,attempts:3}}}),
  object(keep,'table','table',0,-.3,{name:'Banquet table',size:[2.5,1.5],possession:true}),
  object(keep,'chair','chair',-2,1,{name:'Carved chair',size:[.8,.8],possession:true}),
  object(keep,'light','torch',-7,2,{name:'Brazier',size:[.7,.7]}),
 ]};
 const dungeonMap={id:dungeon,world:world.id,kind:'dungeon',mode:'interior',name:'The sunken passage',revision:1,width:18,depth:18,entry:{x:0,z:6.2},objects:[
  object(dungeon,'exit','door',0,8,{name:'Climb to the surface',walkable:true,door:{x:0,z:8,map:out,spawn:{x:25,z:13.5}}}),
  object(dungeon,'gate','door',0,-8,{name:'Sealed sanctum door',walkable:true,locked:true,door:{x:0,z:-8,map:deep,spawn:{x:0,z:6.2}}}),
  object(dungeon,'trap','trap',-4,3,{name:'Rune escape seal',walkable:true,escape:true,doorId:dungeon+':gate',puzzle:{kind:'memory',version:1,seed:52,parameters:{length:4,seconds:150,attempts:3}}}),
  object(dungeon,'chest','chest',6,-5,{name:'Ironbound chest',size:[1.5,1],container:true,locked:true,loot:true}),
  object(dungeon,'mimic','mimic',-6,-5,{name:'Unusually warm chest',size:[1.5,1],loot:true}),
  object(dungeon,'pillar','pillar',-3,-1,{name:'Broken pillar',size:[1.3,1.3]}),
  object(dungeon,'light','torch',6,4,{name:'Brazier',size:[.7,.7]}),
 ]};
 const deepMap={id:deep,world:world.id,kind:'dungeon',mode:'interior',name:'The ember sanctum',revision:1,width:22,depth:20,entry:{x:0,z:7},objects:[
  object(deep,'exit','door',0,9,{name:'Return to the passage',walkable:true,door:{x:0,z:9,map:dungeon,spawn:{x:0,z:-6.2}}}),
  object(deep,'switch','switch',-7,2,{name:'Suppress the guardian’s ward',size:[1,1]}),
  object(deep,'treasure','chest',7,-7,{name:'Guardian’s treasure',size:[1.5,1],container:true,loot:true,requiresDefeat:true}),
  object(deep,'seal','trap',7,2,{name:'Circuit escape seal',walkable:true,escape:true,puzzle:{kind:'circuit',version:1,seed:79,parameters:{length:4,seconds:150,attempts:3}}}),
  object(deep,'light-a','torch',-8,-5,{name:'Brazier',size:[.7,.7]}),object(deep,'light-b','torch',8,-5,{name:'Brazier',size:[.7,.7]}),
 ]};
 return [outdoor,keepMap,dungeonMap,deepMap];
}
export function exteriorChunk(world,cx,cz) {
 const cacheKey=world.id+':'+world.biome+':'+cx+':'+cz;
 if(chunkDescriptors.has(cacheKey)){const value=chunkDescriptors.get(cacheKey);chunkDescriptors.delete(cacheKey);chunkDescriptors.set(cacheKey,value);return value;}
 const base=Terrain.generateChunk(cx,cz),near= Math.abs(cx)<=1&&Math.abs(cz)<=1;
 base.objects=base.objects.filter(o=>['pine','rock','grass'].includes(o.kind)&&!inFortress(o.x,o.z)&&Math.hypot(o.x-25,o.z-10)>5);
 base.objects=base.objects.filter(o=>surfaceAt(world,o.x,o.z)!=='water');
 base.colliders=base.objects.filter(o=>o.kind==='pine'||o.kind==='rock').map(o=>({x:o.x,z:o.z,radius:o.kind==='pine'?.38*o.scale:.58*o.scale}));
 base.site=false;
 const resources=lookup(BIOMES,world.biome).resources;
 const points=near&&cx===0&&cz===0?[[0,16],[23,27],[6,28]]:[[cx*24+5,cz*24+7],[cx*24+19,cz*24+17]];
 base.nodes=points.map(([x,z],i)=>({id:`node:${world.id}:${cx}:${cz}:${i}`,kind:'resource',resource:resources[(Math.abs(cx*7+cz*3)+i)%3],x,z,name:resources[(Math.abs(cx*7+cz*3)+i)%3],quantity:6,model:i%2?'rock':'pine'}));
 if(cx===0&&cz===0)base.nodes.push({id:`node:${world.id}:0:0:3`,kind:'resource',resource:'wood',x:-4,z:20,name:'Common timber',quantity:12,model:'pine'}, {id:`node:${world.id}:0:0:4`,kind:'resource',resource:'stone',x:9,z:29,name:'Common stone',quantity:12,model:'rock'});
 chunkDescriptors.set(cacheKey,base);while(chunkDescriptors.size>96)chunkDescriptors.delete(chunkDescriptors.keys().next().value);return base;
}
export function findNode(state,id) {
 const match=/^node:([^:]+):(-?\d+):(-?\d+):(\d+)$/.exec(id);
 if(!match||!state.worlds[match[1]])return null;
 const cx=Number(match[2]),cz=Number(match[3]);if(!Terrain.inWorld(cx,cz))return null;
 return exteriorChunk(state.worlds[match[1]],cx,cz).nodes.find(n=>n.id===id)||null;
}
export function objectsFor(state,mapId,{draft=false}={}) {
 const map=state.maps[mapId];if(!map)return [];
 const data=draft&&state.editor?.map===mapId?state.editor.objects:map.objects;
 return data.filter(o=>!o.removed&&(!o.possession||!o.itemId||state.items[o.itemId]?.location==='display:'+o.id));
}
export function findObject(state,id){for(const map of Object.values(state.maps)){const object=objectsFor(state,map.id).find(o=>o.id===id);if(object)return{...object,map:map.id};}return findNode(state,id);}
export function collision(state,mapId,x,z,radius=.28,{ignore=null,draft=false}={}) {
 const map=state.maps[mapId];if(!map)return true;
 if(map.mode==='interior'&&(Math.abs(x)>map.width/2-.5||Math.abs(z)>map.depth/2-.5))return true;
 if(map.mode==='exterior') {
  if(!Terrain.inWorld(...chunkAt(x,z)))return true;
  const [cx,cz]=chunkAt(x,z),world=state.worlds[map.world];
  if(!inFortress(x,z))for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++) {
   if(!Terrain.inWorld(cx+dx,cz+dz))continue;
   for(const c of exteriorChunk(world,cx+dx,cz+dz).colliders)if(distance({x,z},c)<c.radius+radius)return true;
  }
  const terrainWorld=draft&&state.editor?.map===mapId?{...world,terrain:state.editor.terrain}:world,brush=surfaceAt(terrainWorld,x,z);if(brush==='water'||brush==='cliff')return true;
 }
 for(const o of objectsFor(state,mapId,{draft})) {
  if(o.id===ignore||o.walkable||!o.size||['trap','spawn'].includes(o.kind))continue;
  if(Math.abs(x-o.x)<o.size[0]/2+radius&&Math.abs(z-o.z)<o.size[1]/2+radius)return true;
 }return false;
}
export function lineOfSight(state,map,a,b) {
 const steps=Math.ceil(distance(a,b)*3);
 for(let i=1;i<steps;i++){const t=i/steps;if(collision(state,map,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,.06))return false;}return true;
}
export function nearObject(actor,object,reach=3.2) {
 return distance(actor.position,object.door&&object.kind==='keep'?object.door:object)<=reach+(object.size?Math.max(...object.size)*.2:0);
}
export function checkPlacement(state,map,objects) {
 requireRule(objects.length<=180,'A map can contain at most 180 placed objects');
 const ids=new Set();
 for(const o of objects) {
  requireRule(typeof o.id==='string'&&!ids.has(o.id),'Duplicate placement ID');ids.add(o.id);
  requireRule(Number.isFinite(o.x)&&Number.isFinite(o.z)&&Number.isFinite(o.rotation),'Invalid placement coordinates');
  if(o.lockedBase)continue;
  const part=lookup(BUILD_PARTS,o.kind);requireRule(part||['vault','travel','mimic','switch','resource'].includes(o.kind),'Unsupported object kind');
  if(part)requireRule(part.modes.includes(map.mode),'That object does not belong in this map mode');
  if(map.mode==='exterior')requireRule(inFortress(o.x,o.z),'Construction belongs inside fortress grounds');
  else requireRule(Math.abs(o.x)<map.width/2-.5&&Math.abs(o.z)<map.depth/2-.5,'Placement is outside the room');
 }
 const exits=objects.filter(o=>o.door);requireRule(exits.length>0,'Keep at least one usable doorway');
 for(const o of exits)requireRule(state.maps[o.door.map]||o.door.map===map.id,'Door destination is missing');
 return true;
}
