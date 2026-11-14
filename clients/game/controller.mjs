import {collision,nearObject,findObject,findNode,objectsFor,chunkAt,exteriorChunk} from './world.mjs';
import {PLAYER,ABILITIES,lookup} from './catalog.mjs';
import {distance} from './util.mjs';
import {ratingValues} from './inventory.mjs';
import {CAMERA_YAW} from './renderer.mjs';

export function findPath(state,map,start,target,reach=.35) {
 const step=state.maps[map].mode==='interior'?.5:.8,origin={x:start.x,z:start.z},open=[{x:0,z:0,g:0,f:distance(start,target),parent:null}],seen=new Map();let work=0;
 while(open.length&&work++<3500){open.sort((a,b)=>a.f-b.f);const n=open.shift(),key=n.x+','+n.z,p={x:origin.x+n.x*step,z:origin.z+n.z*step};if((seen.get(key)??Infinity)<=n.g)continue;seen.set(key,n.g);
  if(distance(p,target)<=reach+step*.45){const path=[];let node=n;while(node.parent){path.push({x:origin.x+node.x*step,z:origin.z+node.z*step});node=node.parent;}return path.reverse();}
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const x=n.x+dx,z=n.z+dz,px=origin.x+x*step,pz=origin.z+z*step;if(collision(state,map,px,pz))continue;if(dx&&dz&&(collision(state,map,px,origin.z+n.z*step)||collision(state,map,origin.x+n.x*step,pz)))continue;const g=n.g+Math.hypot(dx,dz)*step;if((seen.get(x+','+z)??Infinity)<=g)continue;open.push({x,z,g,f:g+distance({x:px,z:pz},target),parent:n});}
 }return null;
}
export function createController(adapter,{notify,onSelect,onInteract}) {
 let path=[],after=null,running=false,disposed=false,keys=new Set(),moving=false,selection=null,touch=null,active=false;
 const send=async input=>{const r=await adapter.send(input);if(!r.accepted&&!r.pending)notify(r.reason,'error');return r;};
 function stop(){path=[];after=null;keys.clear();touch=null;}
 async function approach(target,callback,reach=2.7){const s=adapter.state,a=s.actors[PLAYER];if(s.editor){notify('Close the builder to move your character.');return;}if(distance(a.position,target)<=reach){await callback?.();return;}const result=findPath(s,a.position.map,a.position,target,reach);if(!result){notify('No clear route found. Try a closer waypoint.','error');return;}path=result;after=callback;running=true;}
 function walk(x,z){const s=adapter.state,a=s.actors[PLAYER];path=[];after=null;return approach({x,z},null,.2);}
 async function interact(pick=selection){if(!pick)return nearest();const s=adapter.state,a=s.actors[PLAYER];if(pick.kind==='actor'){const other=s.actors[pick.id];if(other?.trader)return approach(other.position,async()=>{const r=await send({type:'trade-start',actor:other.id});if(r.accepted)onInteract('trade',pick);},3);if(other?.monster)return attack('strike',pick.id);return;}
  const o=pick.kind==='node'?findNode(s,pick.id):pick.kind==='cache'?s.caches[pick.id]:findObject(s,pick.id);if(!o)return;
  return approach(o.door&&o.kind==='keep'?o.door:o,async()=>{if(pick.kind==='cache'){onInteract('loot',pick);return;}const r=await send({type:pick.kind==='node'?'harvest':'interact',[pick.kind==='node'?'node':'object']:pick.id});if(r.accepted){const event=r.events?.findLast(e=>e.type==='ui');if(event)onInteract(event.panel||'loot',pick);else if(!o.door&&pick.kind!=='node')onInteract(o.puzzle?'puzzles':'loot',pick);}},o.kind==='keep'?2.5:2.7);
 }
 function nearest(){const s=adapter.state,a=s.actors[PLAYER],objs=objectsFor(s,a.position.map).map(o=>({...o,pick:{kind:'object',id:o.id}}));if(s.maps[a.position.map].mode==='exterior'){const[cx,cz]=chunkAt(a.position.x,a.position.z);objs.push(...exteriorChunk(s.worlds[a.world],cx,cz).nodes.map(n=>({...n,pick:{kind:'node',id:n.id}})));}objs.sort((x,y)=>distance(a.position,x)-distance(a.position,y));if(objs[0]){select(objs[0].pick);return interact(objs[0].pick);}}
 async function attack(ability,target=selection?.kind==='actor'?selection.id:null){const spec=lookup(ABILITIES,ability),s=adapter.state,a=s.actors[PLAYER];if(['guard','cleanse','conceal','mend'].includes(ability))return send({type:'action',ability,target:PLAYER});const enemy=s.actors[target];if(!enemy?.alive){notify('Select a living target first.');return;}return approach(enemy.position,()=>send({type:'action',ability,target}),Math.max(.8,spec.range-.4));}
 function select(pick){selection=pick;onSelect(pick);}
 async function step(){if(disposed)return;const s=adapter.state,a=s.actors[PLAYER];if(!s.created||!a.alive||s.editor||adapter.pending||moving)return;let next,run=false;const speed=Math.min(1.5,1+ratingValues(s,a).speed*.015);const dx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+(touch?.x||0),dy=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)+(touch?.y||0);
  if(dx||dy){path=[];after=null;const len=Math.hypot(dx,dy);run=keys.has('shift');const amount=Math.min(1.05,(run?.72:.45)*speed);next={x:a.position.x+(dx*Math.cos(CAMERA_YAW)+dy*Math.sin(CAMERA_YAW))/len*amount,z:a.position.z+(-dx*Math.sin(CAMERA_YAW)+dy*Math.cos(CAMERA_YAW))/len*amount};}
  else if(path.length){const p=path[0],d=distance(a.position,p),amount=Math.min(.45*speed,d);next={x:a.position.x+(p.x-a.position.x)/d*amount,z:a.position.z+(p.z-a.position.z)/d*amount};if(d<=amount+.001)path.shift();}
  else if(after){const cb=after;after=null;moving=true;try{await cb();}finally{moving=false;}return;}
  if(!next)return;if(collision(s,a.position.map,next.x,next.z)){path=[];after=null;return;}moving=true;try{const r=await send({type:'move',...next,run});if(!r.accepted){path=[];after=null;}}finally{moving=false;}
 }
 const timer=setInterval(step,120);
 const keydown=e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.target.isContentEditable)return;const key=e.key.toLowerCase();if(key===' '&&e.target.tagName==='BUTTON')return;if(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright','shift',' ','e','escape'].includes(key)||/^[1-8]$/.test(key)){e.preventDefault();if(key==='escape')stop();else if(key==='e'&&!e.repeat)interact();else if(/^[1-8]$/.test(key)&&!e.repeat)attack(ABILITIES[Number(key)-1].id);else keys.add(key);}};
 const keyup=e=>keys.delete(e.key.toLowerCase());window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',stop);
 return{send,walk,approach,interact,nearest,attack,select,setSelection:pick=>selection=pick,stop,setTouch:(x,y)=>{touch=x||y?{x,y}:null;},isMoving:()=>path.length>0||!!touch||keys.size>0,dispose(){disposed=true;clearInterval(timer);window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',stop);}};
}
