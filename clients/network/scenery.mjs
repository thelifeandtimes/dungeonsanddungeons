// Finite, public scenery at the original physical scale. Every solid prop sits in blocked
// cells or outside the playable boundary. These descriptors carry no gameplay.
import {LEGACY_ZONES,legacyTiles} from './layout.mjs';
export function scenery(zone){
 const {width,height}=LEGACY_ZONES[zone],cell=3,tiles=legacyTiles(zone);
 const outdoor=zone==='outdoor',props=[];
 const add=(key,x,z,options={})=>props.push({key,x,z,...options});
 for(const t of tiles){
  if(!t.blocked)continue;
  const edge=t.gx===0||t.gy===0||t.gx===width-1||t.gy===height-1;
  if(edge){
   const side=t.gx===0||t.gx===width-1;
   add(t.gy===0?'wall_cracked':'wall_broken',t.x,t.z,{width:cell,depth:.65,height:t.gy===0?3.7:side?1.65:.75,rotation:side?Math.PI/2:0});
   if(t.gy===0&&t.gx>1&&t.gx<width-2&&t.gx%3===0){
    add('banner_patternA_red',t.x,t.z+.38,{height:2.1,y:1.2});
    add('torch_mounted',t.x+1,t.z+.55,{height:1.7,flame:true});
   }
  }else if(outdoor){
   if(t.gy===2){add('wall_archedwindow_gated',t.x,t.z,{width:cell,depth:.85,height:3.6});}
   else if(t.gx===5)add('kay_blacksmith',t.x,t.z,{width:2.4,depth:2.4,height:2.5});
   else if(t.gx===6)add('table_long_decorated_A',t.x,t.z,{height:1.2,rotation:Math.PI/2});
   else add('kay_well',t.x,t.z,{width:2,depth:2,height:2.2});
  }else if(zone==='keep'){
   add(t.gx===3?'table_long_decorated_A':'chair',t.x,t.z,{height:t.gx===3?1.2:1.5,rotation:Math.PI/2});
  }else{
   add('pillar_decorated',t.x-.4,t.z,{height:2.6});add('kay_rock_b',t.x+.65,t.z+.4,{height:.6});
  }
 }
 if(outdoor){
  // Use the original keep's proportions, beyond the back wall, rather than
  // flattening the whole building into a single three-metre collision row.
  add('kay_castle',-1.5,-height*cell/2-4.5,{width:7,depth:6,height:6});
  add('kay_blacksmith',width*cell/2+3,-3,{height:3.2});
  for(let x=-width*cell/2-10;x<=width*cell/2+10;x+=5){
   for(const z of[-height*cell/2-11,height*cell/2+8])add('kay_tree_a',x+Math.sin(x)*1.7,z,{height:3.8+(Math.cos(x)+1)*.9,rotation:x});
  }
  for(let z=-height*cell/2-5;z<=height*cell/2+5;z+=5){
   for(const x of[-width*cell/2-6,width*cell/2+7]){add('kay_tree_b',x,z+Math.cos(z),{height:4.2,rotation:z});add('kay_rock_a',x+2,z-1,{width:1.4,depth:1.2,height:.45});}
  }
 }else{
  for(const x of[-7.5,7.5]){add('torch_mounted',x,-8.9,{height:1.8,flame:true});}
  add(zone==='keep'?'wall_shelves':'wall_archedwindow_gated',0,-10.3,{height:2.6});
  if(zone==='keep')add('shelf_small_candles',6,-10.3,{height:1.7});
 }
 return props;
}
