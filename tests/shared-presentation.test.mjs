import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeView,project,worldPoint,gridPoint,route,doors,ZONES} from '../clients/network/presentation.mjs';
import {actor,move,blocked} from '../clients/network/rules.mjs';

test('every rendered shared cell and click agrees with the authoritative collision grid',()=>{
 const view=makeView();
 for(const[zone,map]of Object.entries(view.maps))for(const cell of map.shared.tiles){
  assert.deepEqual(gridPoint(zone,cell.x,cell.z),{x:cell.gx,y:cell.gy});
  assert.equal(cell.blocked,blocked({zone,x:cell.gx,y:cell.gy}));
 }
});
test('click-to-walk reaches every reachable tile using only valid protocol inputs',()=>{
 for(const[zone,m]of Object.entries(ZONES)){
  const start={...actor('a'.repeat(32)),zone};
  for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){
   const path=route(start,{x,y});if(blocked({zone,x,y})){assert.equal(path,null);continue;}
   assert.ok(path);let a=start;
   for(const dir of path){const result=move(a,{op:'move',dir});assert.equal(result.accepted,true);a=result.actor;}
   assert.deepEqual([a.zone,a.x,a.y],[zone,x,y]);
  }
 }
});
test('rendered doors perform the protocol room transitions at their exact coordinates',()=>{
 for(const zone of Object.keys(ZONES))for(const d of doors(zone)){
  const result=move({...actor('b'.repeat(32)),zone,x:d.x,y:d.y},{op:d.op});
  assert.equal(result.accepted,true);assert.notEqual(result.actor.zone,zone);
 }
});
test('public render projection cannot mutate live state or expose local private state',()=>{
 const client={home:{our:'~bud'},state:{epoch:7,tick:11,players:{'~bud':actor('b'.repeat(32)),'~nec':{...actor('c'.repeat(32)),x:3}}}};
 const before=structuredClone(client),view=project(makeView(),client,2);
 assert.equal(view.actors.hero.name,'~bud');assert.deepEqual(view.actors['~nec'].position,{map:'outdoor',...worldPoint('outdoor',3,4)});
 view.actors.hero.position.x=999;view.actors.hero.hp=1;
 assert.deepEqual(client,before);assert.deepEqual(view.items,{});assert.deepEqual(view.caches,{});
 client.state.players['~bud'].active=false;project(view,client,3);assert.equal(view.actors.hero.alive,false);
});

test('tap routes detour around active travelers and refuse an occupied target',()=>{
 const a=actor('a'.repeat(32)),other={...actor('b'.repeat(32)),x:5};
 const path=route(a,{x:6,y:4},[other]);assert.ok(path.length>2);let p=a;
 for(const dir of path){p=move(p,{op:'move',dir}).actor;assert.ok(p.x!==other.x||p.y!==other.y);}
 assert.deepEqual([p.x,p.y],[6,4]);assert.equal(route(a,{x:5,y:4},[other]),null);
});
