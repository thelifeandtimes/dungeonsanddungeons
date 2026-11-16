import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

const root=document.getElementById('compare'),$=id=>root.querySelector('#'+id);
try {
 if(!window.libraryComparison)await new Promise(resolve=>window.addEventListener('comparison-ready',resolve,{once:true}));
 const comparison=window.libraryComparison;
 const A=JSON.parse(document.getElementById('room-data').textContent);
 const settings={scene:'foundry',weathered:true},textures={},models={};
 const tl=new THREE.TextureLoader(),loader=new GLTFLoader();
 await Promise.all(Object.entries(A.textures).map(async([key,url])=>{const t=await tl.loadAsync(url);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapNearestFilter;t.wrapS=t.wrapT=THREE.RepeatWrapping;textures[key]=t;}));
 await Promise.all(Object.entries(A.models).map(async([key,gltf])=>{gltf.images=[{uri:A.kitTexture}];models[key]=(await loader.parseAsync(JSON.stringify(gltf),'')).scene;}));
 const renderer=new THREE.WebGLRenderer({antialias:false});renderer.setPixelRatio(1);renderer.setSize(900,600,false);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
 $('room-stage').prepend(renderer.domElement);
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x1d2427);scene.fog=new THREE.FogExp2(0x1d2427,.022);
 const camera=new THREE.OrthographicCamera(-8.5,8.5,5.67,-5.67,.1,100);camera.position.set(12,11,19);camera.lookAt(0,1.05,-.5);
 const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));composer.addPass(new UnrealBloomPass(new THREE.Vector2(900,600),.28,.6,1.15));composer.addPass(new OutputPass());
 const hemi=new THREE.HemisphereLight(0xb9c7d1,0x3c3026,1.35);scene.add(hemi);
 const sun=new THREE.DirectionalLight(0xffd2a1,2.4);sun.position.set(4,11,6);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
 Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.5,far:35});sun.shadow.normalBias=.035;scene.add(sun);
 let room=new THREE.Group();scene.add(room);let flames=[];
  const materialCache=new Map();
  function artMaterial(original,kind) {
    const key=original.uuid+':'+kind+':'+settings.weathered;
    if(materialCache.has(key))return materialCache.get(key);
    const m=original.clone();m.roughness=.9;m.metalness=0;
    if(m.map){m.map=m.map.clone();m.map.magFilter=THREE.NearestFilter;m.map.minFilter=THREE.NearestMipmapNearestFilter;}
    m.color.set(settings.weathered?0xc0b4a0:0xffffff);
    if(settings.weathered){
      const t=textures[kind==='brick'?'brick_wall_001':'cobblestone_01'];
      m.onBeforeCompile=shader=>{
        shader.uniforms.detailMap={value:t};shader.uniforms.detailMix={value:kind==='prop'?.22:.78};
        shader.vertexShader='varying vec3 vArtPos; varying vec3 vArtNormal;\n'+shader.vertexShader;
        shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvArtPos=(modelMatrix*vec4(position,1.0)).xyz;vArtNormal=normalize(mat3(modelMatrix)*normal);');
        shader.fragmentShader='uniform sampler2D detailMap; uniform float detailMix; varying vec3 vArtPos; varying vec3 vArtNormal;\n'+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
          vec3 w=pow(abs(normalize(vArtNormal)),vec3(6.0));w/=max(w.x+w.y+w.z,0.0001);
          vec3 det=texture2D(detailMap,vArtPos.zy/3.2).rgb*w.x+texture2D(detailMap,vArtPos.xz/3.2).rgb*w.y+texture2D(detailMap,vArtPos.xy/3.2).rgb*w.z;
          diffuseColor.rgb*=mix(vec3(1.0),det*2.2,detailMix);`);
      };
      m.customProgramCacheKey=()=>kind;
    }
    materialCache.set(key,m);return m;
  }
  function model(name,x,z,scale=.8,rotation=0,y=0,kind='prop') {
    const o=models[name].clone(true);o.position.set(x,y,z);o.rotation.y=rotation;
    Array.isArray(scale)?o.scale.set(...scale):o.scale.setScalar(scale);
    o.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;n.material=artMaterial(n.material,kind);}});room.add(o);return o;
  }
  const materials={iron:new THREE.MeshStandardMaterial({color:0x29363b,roughness:.7,metalness:.5}),brass:new THREE.MeshStandardMaterial({color:0x887050,roughness:.6,metalness:.6}),base:new THREE.MeshStandardMaterial({color:0x252a2c,roughness:1}),water:new THREE.MeshStandardMaterial({color:0x163c43,roughness:.28,metalness:.4,transparent:true,opacity:.85})};
  function mesh(geo,mat,x,y,z){const m=new THREE.Mesh(geo,mat);m.userData.ephemeral=true;m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;room.add(m);return m;}
  function box(x,y,z,w,h,d,mat){return mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z);}
  function pipe(a,b,r=.08){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),v=bv.clone().sub(av),mid=av.clone().add(bv).multiplyScalar(.5);const p=mesh(new THREE.CylinderGeometry(r,r,v.length(),10),materials.brass,...mid.toArray());p.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());}
  const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=64;
  const gc=glowCanvas.getContext('2d'),grad=gc.createRadialGradient(32,32,0,32,32,32);grad.addColorStop(0,'#ffffff');grad.addColorStop(.18,'#ffffffc0');grad.addColorStop(1,'#ffffff00');gc.fillStyle=grad;gc.fillRect(0,0,64,64);const glowTexture=new THREE.CanvasTexture(glowCanvas);
  function lamp(x,y,z,color=0xffa544,power=18){const l=new THREE.PointLight(color,power,8,2);l.position.set(x,y,z);room.add(l);const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture,color,transparent:true,opacity:.48,depthWrite:false,blending:THREE.AdditiveBlending}));glow.position.copy(l.position);glow.scale.set(1.1,1.4,1);room.add(glow);const flame=mesh(new THREE.SphereGeometry(.085,6,5),new THREE.MeshBasicMaterial({color:color}),x,y,z);flame.scale.y=2;flame.castShadow=false;flames.push({l,glow,power});}
  function torch(x,z,y=1.65,rotation=0){model('torch_mounted',x,z,.8,rotation,y);lamp(x+Math.sin(rotation)*.45,y+.55,z+Math.cos(rotation)*.45);}
  function floors(cistern=false){box(0,-.42,.3,12.9,.7,9.7,materials.base);for(const x of [-4.8,-1.6,1.6,4.8])for(const z of [-2.9,.3,3.5]){if(cistern && x>-4 && x<4 && z!==.3)continue;model('floor_tile_large',x,z,.8,0,0,'stone');}}
  function backWalls(kind='stone',broken=false){for(const x of [-4.8,-1.6,1.6,4.8]){model(broken && x===1.6?'wall_broken':x===-1.6?'wall_arched':'wall_archedwindow_gated',x,-4.5,.8,0,0,kind);}for(const z of [-2.9,.3])model(broken?'wall_broken':'wall_cracked',-6.4,z,.8,Math.PI/2,0,kind);}
  function columns(kind='stone'){for(const x of [-6.35,-3.2,3.2,6.35])model('pillar_decorated',x,-4.25,[.52,.86,.52],0,0,kind);}
  function buildRoom(){
    room.traverse(n=>{if(n.userData.ephemeral){n.geometry.dispose();if(!Object.values(materials).includes(n.material))n.material.dispose();}if(n.isSprite)n.material.dispose();});
    scene.remove(room);room=new THREE.Group();scene.add(room);flames=[];
    const foundry=settings.scene==='foundry',archive=settings.scene==='hall';
    scene.background.set(foundry?0x1d2427:archive?0x17212e:0x132a2c);scene.fog.color.copy(scene.background);
    sun.color.set(foundry?0xffd4a6:archive?0x9abce0:0x9bcece);sun.intensity=foundry?2.4:1.9;hemi.intensity=foundry?1.35:1.5;
    floors(!foundry&&!archive);backWalls(foundry?'brick':'stone',!foundry&&!archive);columns(foundry?'brick':'stone');
    if(foundry){
      model('floor_tile_grate',1.6,.3,.8,0,.08,'prop');
      model('table_long_decorated_A',-3.5,-1,.75,Math.PI/2);model('chair',-2.7,.35,.9,.3);
      model('barrel_large_decorated',-5.15,2.2,.65);model('barrel_large_decorated',-4.55,3.15,.48);
      model('chest',4.4,2.6,.8,-.25);model('banner_patternA_red',-4.8,-4.4,.8);
      model('stairs_wide',3.9,-3.3,[.45,.24,.7],Math.PI,0,'brick');
      const furnace=mesh(new THREE.CylinderGeometry(.8,.9,2.5,12),materials.iron,3.95,1.3,-2.5);
      for(const y of [.2,1,2.35])mesh(new THREE.TorusGeometry(.83,.055,5,14),materials.brass,3.95,y,-2.5).rotation.x=Math.PI/2;
      pipe([3.95,2.5,-2.5],[3.95,4.4,-2.5],.23);pipe([-5.9,2.6,-3.8],[3.95,2.6,-3.8],.11);pipe([3.95,2.6,-3.8],[3.95,2.6,-2.5],.11);
      const fire=new THREE.MeshBasicMaterial({color:0xff9b36});box(3.95,.75,-1.68,1,.68,.06,fire);for(let i=0;i<6;i++)box(3.55+i*.16,.75,-1.61,.045,.78,.08,materials.iron);lamp(3.95,.85,-1.3,0xff8c2e,30);
      torch(-3.2,-4);torch(-6,0,1.7,Math.PI/2);
    }else if(archive){
      for(const x of [-4.6,1.6,4.8]){model('wall_shelves',x,-3.85,.65,0,.05,'stone');model('shelf_small_candles',x,-3.3,.85,0,1.9);lamp(x,2.48,-3.05,0xffbc79,9);}
      model('table_long_decorated_A',-.7,-1.45,1.05,Math.PI/2);model('chair',-1.3,.1,1.1,Math.PI);model('chair',.8,.1,1.1,Math.PI);
      model('table_long_decorated_A',-4.9,1.2,.65,0);model('chest',4.6,2.3,.8,.1);
      model('stairs_wide',4.35,-3.4,[.42,.22,.62],Math.PI,0,'stone');
      model('banner_patternA_red',-1.6,-4.4,.8);torch(-6,1.7,1.7,Math.PI/2);
      lamp(-.4,1.85,-1.4,0xffc98a,15);
    }else{
      box(0,-.04,.3,6.35,.08,9.4,materials.water);model('floor_tile_large',-1.6,.3,.8,0,.1,'stone');model('floor_tile_large',1.6,.3,.8,0,.1,'stone');
      model('stairs_wide',4.65,-2.5,[.36,.26,.68],Math.PI,0,'stone');
      for(const [x,z] of [[-4,2.8],[4.6,3.2],[-3.6,-1.8]])model('pillar_decorated',x,z,[.42,.6,.42],.2,0,'stone');
      model('chest',-4.7,-1.7,.75,.1);model('barrel_large_decorated',5.1,1.4,.6);
      torch(-3.2,-4);lamp(2,.1,-2,0x71c6b8,8);
      for(let i=0;i<10;i++){const r=mesh(new THREE.RingGeometry(.24+i*.045,.25+i*.045,32),new THREE.MeshBasicMaterial({color:0x79a79b,transparent:true,opacity:.14,side:THREE.DoubleSide,depthWrite:false}),-1.3+(i%3)*1.1,.015,-2.7+(i%2)*.4);r.rotation.x=-Math.PI/2;r.castShadow=false;}
    }
  }


 const actors=[];
 const yaw=Math.atan2(camera.position.x,camera.position.z),right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
 for(const [index,provider]of ['lpc','cozyric'].entries()){
  const canvas=Object.assign(document.createElement('canvas'),{width:64,height:64});
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=texture.minFilter=THREE.NearestFilter;texture.generateMipmaps=false;
  const material=new THREE.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:0xffffff,emissiveIntensity:.38,roughness:1,alphaTest:.45,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),material);mesh.rotation.y=yaw;scene.add(mesh);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.65),new THREE.MeshBasicMaterial({map:glowTexture,color:0x090c0e,transparent:true,opacity:.6,depthWrite:false}));shadow.rotation.x=-Math.PI/2;scene.add(shadow);
  actors.push({provider,canvas,texture,mesh,shadow,index,geometryKey:''});
 }
 let moving=false,walkTime=0,walkOffset=0,walkFrom=0,walkTo=1.2,dirty=true;
 function updateActors(){
  const view=$('room-display').value;
  for(const actor of actors){
   const character=comparison.character(actor.provider),[w,h]=character.clips[comparison.state.clip].cell;
   const scale=1.85/character.heightPx,key=[character.id,w,h,scale,...character.anchor].join(':');
   if(actor.geometryKey!==key){actor.mesh.geometry.dispose();actor.mesh.geometry=new THREE.PlaneGeometry(w*scale,h*scale);actor.mesh.geometry.translate((w/2-character.anchor[0])*scale,(character.anchor[1]-h/2)*scale,0);actor.geometryKey=key;}
   comparison.paintCell(actor.canvas.getContext('2d'),character);actor.texture.needsUpdate=true;
   actor.mesh.visible=actor.shadow.visible=view==='both'||view===actor.provider;
   const offset=(view==='both'?(actor.index===0?-1.55:1.55):0)+walkOffset;
   actor.mesh.position.set(right.x*offset,.1,1.6+right.z*offset);actor.shadow.position.set(actor.mesh.position.x,.105,actor.mesh.position.z);
  }
  dirty=false;
 }
 function refresh(){updateActors();composer.render();}
 $('room-choice').onchange=()=>{settings.scene=$('room-choice').value;moving=false;walkOffset=0;buildRoom();refresh();};
 $('room-display').onchange=refresh;
 $('cross-room').onclick=()=>{moving=true;walkTime=0;walkFrom=walkOffset;walkTo=walkOffset<=0?1.2:-1.2;comparison.state.clip='walk';comparison.state.heading=walkTo>walkFrom?2:6;comparison.state.phase=0;$('clip').value='walk';if(!comparison.state.playing)$('play').click();comparison.draw();};
 window.addEventListener('comparison-change',()=>{dirty=true;});
 new ResizeObserver(()=>{const width=Math.max(240,Math.min(1000,Math.round($('room-stage').clientWidth))),height=Math.round(width*2/3);renderer.setSize(width,height,false);composer.setSize(width,height);refresh();}).observe($('room-stage'));
 buildRoom();refresh();$('room-loading').remove();
 function advanceMovement(dt){
  if(moving&&comparison.state.playing){walkTime+=dt;walkOffset=walkFrom+(walkTo-walkFrom)*Math.min(walkTime/3,1);dirty=true;if(walkTime>=3){moving=false;comparison.state.clip='stand';$('clip').value='stand';comparison.draw();}}
 }
 let previous=performance.now(),due=0;
 function frame(now){requestAnimationFrame(frame);const dt=Math.min((now-previous)/1000,.1);previous=now;if(document.hidden)return;
  advanceMovement(dt);
  due+=dt;if(due<1/30)return;due=0;if(dirty)refresh();
 }
 requestAnimationFrame(frame);window.comparisonRoom={renderer,composer,scene,camera,actors,settings,refresh,advanceMovement};dispatchEvent(new Event('comparison-room-ready'));
}catch(error){console.error(error);$('room-loading').textContent='Room unavailable: '+error.message;$('room-loading').setAttribute('role','alert');}
