// A public, read-only projection for the Hearth renderer. No local save, inventory,
// combat engine, or hidden world state participates in shared exploration.
import {blocked} from './rules.mjs';
import {scenery} from './scenery.mjs';

export const CELL=3;
export const ZONES={outdoor:{width:12,height:10,name:'Fortress grounds'},keep:{width:8,height:8,name:'The keep'},dungeon:{width:8,height:8,name:'The old dungeon'}};
export function worldPoint(zone,x,y){const m=ZONES[zone];return{x:(x-(m.width-1)/2)*CELL,z:(y-(m.height-1)/2)*CELL};}
export function gridPoint(zone,x,z){const m=ZONES[zone];return{x:Math.round(x/CELL+(m.width-1)/2),y:Math.round(z/CELL+(m.height-1)/2)};}
export function doors(zone){return zone==='outdoor'?[{id:'keep-door',name:'Enter the keep',x:5,y:3,op:'enter'},{id:'dungeon-door',name:'Descend into the dungeon',x:8,y:3,op:'enter'}]:[{id:'exit-door',name:'Return to the grounds',x:1,y:1,op:'exit'}];}
export function route(actor,target){
 if(!actor?.active||!target||blocked({zone:actor.zone,...target}))return null;
 const queue=[{x:actor.x,y:actor.y,path:[]}],seen=new Set([actor.x+','+actor.y]);
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(p.x===target.x&&p.y===target.y)return p.path;
  for(const[dir,dx,dy]of[['north',0,-1],['east',1,0],['south',0,1],['west',-1,0]]){
   const x=p.x+dx,y=p.y+dy,key=x+','+y;
   if(seen.has(key)||blocked({zone:actor.zone,x,y}))continue;
   seen.add(key);queue.push({x,y,path:[...p.path,dir]});
  }
 }
 return null;
}

export function makeView(){
 const maps=Object.fromEntries(Object.entries(ZONES).map(([zone,m])=>[zone,{
  id:zone,world:'shared',kind:zone,mode:zone==='outdoor'?'exterior':'interior',name:m.name,revision:1,
  width:m.width*CELL,depth:m.height*CELL,shared:{...m,cell:CELL,tiles:Array.from({length:m.width*m.height},(_,i)=>{const x=i%m.width,y=Math.floor(i/m.width);return{gx:x,gy:y,...worldPoint(zone,x,y),blocked:blocked({zone,x,y})};})},
  objects:doors(zone).map(d=>({...d,...worldPoint(zone,d.x,d.y),gridX:d.x,gridY:d.y,kind:'door',walkable:true,rotation:0,size:[2,1]})),
 }]));
 for(const [zone,map] of Object.entries(maps))map.shared.scenery=scenery(zone,map.shared.tiles,CELL,map.shared.width,map.shared.height);
 return{shared:true,now:0,revision:0,actors:{hero:{id:'hero',name:'Traveler',position:{map:'outdoor',...worldPoint('outdoor',1,1)},heading:4,appearance:{},hp:100,maxHp:100,alive:false}},
  worlds:{shared:{id:'shared',biome:'mountain',terrain:{},nodes:{}}},maps,items:{},caches:{},settings:{zoom:1,overview:false,reducedMotion:false,showBoundaries:false},editor:null};
}
export function project(view,client,artRevision=0){
 const next={},old=view.actors,our=client.home?.our;
 for(const[ship,a]of Object.entries(client.state?.players||{})){
  if(!a.active)continue;const id=ship===our?'hero':ship,p=worldPoint(a.zone,a.x,a.y),prior=old[id];
  let heading=prior?.heading??4;
  if(prior?.position.map===a.zone){const dx=p.x-prior.position.x,dz=p.z-prior.position.z;if(dx||dz)heading=Math.abs(dx)>Math.abs(dz)?dx>0?2:6:dz>0?4:0;}
  next[id]={id,name:ship,ship,position:{map:a.zone,...p},motionIdentity:a.session,motionSequence:a.seq,motionEpoch:client.state.epoch,motionStep:CELL,heading,appearance:{sharedArtRevision:artRevision},hp:a.hp,maxHp:100,alive:true};
 }
 // The scene can render a lobby before admission and after a committed return.
 next.hero??={...old.hero,alive:false};view.actors=next;view.now=Date.now();view.revision=client.state?.tick||0;return view;
}
