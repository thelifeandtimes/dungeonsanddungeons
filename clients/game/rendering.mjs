// Display policy only: neither resolution nor interpolation changes game state.
export function renderSize(width,height,density=1){
 width=Math.max(1,Math.round(width));height=Math.max(1,Math.round(height));
 const ratio=Math.min(Math.max(1,density||1),2,Math.sqrt(4000000/(width*height)));
 return {width,height,ratio,pixels:Math.floor(width*ratio)*Math.floor(height*ratio)};
}
export function cameraSpan(map,settings,width,height,editor=false){
 const overview=map.shared&&settings.overview;
 const span=editor?(map.mode==='exterior'?23:13):overview
  ?Math.max(map.mode==='interior'?13:17,(map.width*Math.cos(.54)+map.depth*Math.sin(.54)+4)*height/width/2)
  :map.mode==='interior'?10:12.5;
 return span/(settings.zoom||1);
}
export function sharedHeight(map,x,z){
 if(map.mode!=='exterior')return 0;
 const outside=Math.max(Math.abs(x)-map.width/2,Math.abs(z)-map.depth/2,0);
 return outside?Math.min(1,outside/4)*(.14+.22*Math.sin(x/9)*Math.cos(z/13)):0;
}
const point=p=>({x:p.x,z:p.z});
const lerp=(a,b,t)=>a+(b-a)*t;
function advance(v,time){
 while(v.segments.length){
  const leg=v.segments[0],t=Math.max(0,(time-leg.at)/leg.duration);
  v.position={x:lerp(leg.from.x,leg.to.x,Math.min(1,t)),z:lerp(leg.from.z,leg.to.z,Math.min(1,t))};
  if(t<1)break;v.segments.shift();
 }
 return v.position;
}
// Animate only received adjacent steps. A short polyline buffer lets early
// updates join the current walk without teleporting or cutting blocked corners.
// No extrapolation, predicted movement, or interpolated state goes to the ship.
export class ActorMotion {
 constructor(){this.poses=new Map();}
 sample(actor,time,smooth=false){
  const p=actor.position,seq=actor.motionSequence,epoch=actor.motionEpoch,identity=actor.motionIdentity;
  let v=this.poses.get(actor.id);if(v)advance(v,time);
  const changed=!v||v.target.x!==p.x||v.target.z!==p.z||v.map!==p.map||v.epoch!==epoch||v.seq!==seq||v.identity!==identity;
  if(changed){
   const adjacent=v&&Math.abs(v.target.x-p.x)+Math.abs(v.target.z-p.z)===(actor.motionStep||0),straight=v&&(v.target.x===p.x||v.target.z===p.z);
   const animate=smooth&&v&&v.map===p.map&&v.epoch===epoch&&v.identity===identity&&seq===v.seq+1&&adjacent&&straight;
   if(v&&v.map===p.map&&v.epoch===epoch&&v.identity===identity&&seq>=v.seq&&v.target.x===p.x&&v.target.z===p.z){
    // A collision/no-op receipt can advance sequence while the previous step
    // is still being drawn. It must not snap that animation to its endpoint.
    v.seq=seq;
   }else if(animate){
    const gap=time-v.received,duration=gap>=60&&gap<=350?Math.min(220,Math.max(90,(v.duration+gap)/2)):160,last=v.segments.at(-1);
    v.segments.push({from:v.target,to:point(p),at:last?Math.max(time,last.at+last.duration):time,duration});
    // Bound visual lag while retaining every received corner in a short burst.
    const tail=v.segments.at(-1);if(tail.at+tail.duration-time>320){
     let from=v.position,at=time;const lengths=v.segments.map(leg=>{const d=Math.hypot(leg.to.x-from.x,leg.to.z-from.z);from=leg.to;return d;}),sum=lengths.reduce((a,b)=>a+b,0);from=v.position;
     v.segments=v.segments.map((leg,i)=>{const duration=Math.max(.01,320*lengths[i]/sum),next={from,to:leg.to,at,duration};from=leg.to;at+=duration;return next;});
    }
    Object.assign(v,{target:point(p),seq,received:time,duration});
   }else{v={target:point(p),position:point(p),map:p.map,epoch,identity,seq,received:time,duration:160,segments:[]};this.poses.set(actor.id,v);}
  }
  if(!smooth){v.position=point(p);v.segments=[];}
  return advance(v,time);
 }
 position(actor){return this.poses.get(actor.id)?.position||actor.position;}
 heading(actor){const leg=this.poses.get(actor.id)?.segments[0];if(!leg)return actor.heading;const dx=leg.to.x-leg.from.x,dz=leg.to.z-leg.from.z;return Math.abs(dx)>Math.abs(dz)?dx>0?2:6:dz>0?4:0;}
 retain(ids){for(const id of this.poses.keys())if(!ids.has(id))this.poses.delete(id);}
}
// Frame-rate independent camera easing. Room/lease changes and a resumed tab
// reset the camera; ordinary walking, zoom and overview changes ease in place.
export class CameraMotion {
 sample(target,time,key,smooth=true){
  if(!this.value||this.key!==key||!smooth||time-this.at>500)this.value={...target};
  else{const t=1-Math.exp(-Math.max(0,time-this.at)/85);for(const axis of ['x','z','span'])this.value[axis]=lerp(this.value[axis],target[axis],t);}
  this.key=key;this.at=time;return this.value;
 }
}
