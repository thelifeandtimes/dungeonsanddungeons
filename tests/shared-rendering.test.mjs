import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeView} from '../clients/network/presentation.mjs';
import {renderSize,cameraSpan,sharedHeight,ActorMotion,CameraMotion} from '../clients/game/rendering.mjs';

test('high-density screens get a sharper canvas within a bounded pixel budget',()=>{
 const phone=renderSize(390,844,3);assert.equal(phone.ratio,2);assert.equal(phone.width*phone.ratio,780);
 for(const [w,h,dpr] of [[390,844,3],[844,390,2],[1920,1080,2],[3840,2160,3]]){
  const size=renderSize(w,h,dpr);assert.ok(size.pixels<=4000000);assert.ok(size.ratio<=2);
 }
 const map=makeView().maps.outdoor;
 assert.equal(cameraSpan(map,{zoom:1},390,844),12.5);
 assert.ok(cameraSpan(map,{zoom:1,overview:true},390,844)>40);
});

test('accepted steps animate without changing state; recovery and room travel snap',()=>{
 const motion=new ActorMotion(),a={id:'hero',position:{map:'outdoor',x:0,z:0},motionEpoch:1,motionSequence:0,motionStep:3};
 motion.sample(a,0,true);a.position.x=3;a.motionSequence++;
 assert.deepEqual(motion.sample(a,10,true),{x:0,z:0});
 assert.deepEqual(motion.sample(a,90,true),{x:1.5,z:0});assert.equal(a.position.x,3);
 assert.deepEqual(motion.sample(a,170,true),{x:3,z:0});
 a.position.z=3;a.motionSequence++;motion.sample(a,180,true);const before=motion.sample(a,200,true);a.position.x=6;a.motionSequence++;
 assert.deepEqual(motion.sample(a,200,true),before,'early turn does not jump forward');
 for(let t=200;t<600;t+=10){const p=motion.sample(a,t,true);assert.ok(p.x===3||p.z===3,'turn follows its received corner, never cuts diagonally');}
 assert.deepEqual(motion.sample(a,600,true),{x:6,z:3});
 a.motionEpoch++;a.position.x=0;assert.deepEqual(motion.sample(a,610,true),{x:0,z:3});
 a.position.map='keep';a.position.z=0;a.motionSequence++;assert.deepEqual(motion.sample(a,620,true),{x:0,z:0});
 a.position.x=6;a.motionSequence+=2;assert.deepEqual(motion.sample(a,630,true),{x:6,z:0});
 a.position.x=9;a.motionSequence++;assert.deepEqual(motion.sample(a,640,false),{x:9,z:0},'reduced motion uses exact positions');
 a.position.x=12;a.motionSequence++;motion.sample(a,700,true);const mid=motion.sample(a,720,true);a.motionSequence++;
 assert.deepEqual(motion.sample(a,720,true),mid,'collision receipt does not interrupt the previous step');
 a.motionIdentity='new-admission';a.position.x=0;assert.deepEqual(motion.sample(a,730,true),{x:0,z:0});
});

test('camera follows continuously with frame-rate independent easing and exact recovery',()=>{
 const at=dt=>{const c=new CameraMotion();c.sample({x:0,z:0,span:12.5},0,'outdoor');let p;for(let t=dt;t<=240;t+=dt)p=c.sample({x:3,z:3,span:17},t,'outdoor');return p;};
 const a=at(10),b=at(20);assert.ok(Math.abs(a.x-b.x)<1e-10);assert.ok(a.x>2.5&&a.x<3);assert.ok(a.span>12.5&&a.span<17);
 const c=new CameraMotion();c.sample({x:0,z:0,span:12.5},0,1);const p=c.sample({x:3,z:0,span:12.5},16,1);assert.ok(p.x>0&&p.x<1);
 assert.deepEqual(c.sample({x:9,z:9,span:10},32,2),{x:9,z:9,span:10});
 assert.deepEqual(c.sample({x:0,z:0,span:10},700,2),{x:0,z:0,span:10});
});

test('scenery leaves every authoritative walking center clear and terrain flat',()=>{
 const models=JSON.parse(readFileSync(new URL('../clients/game/assets/art.json',import.meta.url))).models;
 for(const map of Object.values(makeView().maps)){
  assert.ok(map.shared.scenery.length<150,'finite scene, no large-world chunk provider');
  for(const tile of map.shared.tiles.filter(t=>!t.blocked)){
   assert.equal(sharedHeight(map,tile.x,tile.z),0);
   for(const p of map.shared.scenery){
    const g=models[p.key].gltf,accessors=g.meshes.flatMap(m=>m.primitives.map(v=>g.accessors[v.attributes.POSITION]));
    assert.ok(g.nodes.every(n=>!n.matrix&&!n.scale&&!n.rotation),'fixture bounds use untransformed model vertices');
    const size=[0,1,2].map(i=>Math.max(...accessors.map(a=>a.max[i]))-Math.min(...accessors.map(a=>a.min[i]))),scale=p.height?p.height/size[1]:p.width?p.width/size[0]:1;
    const w=p.width&&p.depth?p.width:size[0]*scale,d=p.width&&p.depth?p.depth:size[2]*scale,r=p.rotation||0,halfX=(Math.abs(w*Math.cos(r))+Math.abs(d*Math.sin(r)))/2,halfZ=(Math.abs(w*Math.sin(r))+Math.abs(d*Math.cos(r)))/2;
    assert.ok(Math.abs(tile.x-p.x)>=halfX+.35||Math.abs(tile.z-p.z)>=halfZ+.35,`${map.id} ${p.key} overlaps walking center ${tile.gx},${tile.gy}`);
   }
  }
 }
});
