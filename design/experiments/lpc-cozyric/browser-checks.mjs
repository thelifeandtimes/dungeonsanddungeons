// Loaded only by a temporary verification page, never by the delivered experiment.
window.addEventListener('comparison-room-ready',()=>{
 try{
  const app=window.libraryComparison,room=window.comparisonRoom;
  const assert=(condition,message)=>{if(!condition)throw new Error(message);};
  const select=(element,value)=>{element.value=value;element.dispatchEvent(new Event('change'));};
  const root=document.getElementById('compare');
  const lpc=root.querySelector('[data-provider=lpc] select');
  const clip=document.getElementById('clip');
  const stamp=document.createElement('canvas'),ctx=stamp.getContext('2d',{willReadFrequently:true});
  const count=provider=>{
   for(const name of ['stand','walk','run']){
    select(clip,name);const unique=new Set();
    for(let direction=0;direction<8;direction++){
     root.querySelector('[data-heading="'+direction+'"]').click();
     const actor=app.character(provider);app.paintCell(ctx,actor);unique.add(stamp.toDataURL());
     assert(ctx.getImageData(0,0,stamp.width,stamp.height).data.some((v,i)=>i%4===3&&v>0),'Empty '+provider+' pose');
     for(let frame=0;frame<actor.clips[name].frames;frame++){
      app.paintCell(ctx,actor,frame/actor.clips[name].frames);
      assert(ctx.getImageData(0,0,stamp.width,stamp.height).data.some((v,i)=>i%4===3&&v>0),'Empty movement frame');
     }
    }
    assert(unique.size===8,'Eight distinct '+provider+' directions');
   }
  };
  for(const body of app.data.characters){select(lpc,body.id);count('lpc');}
  for(let preset=0;preset<app.data.cozyric.presets.length;preset++){app.selectPreset(preset);count('cozyric');}
  app.selectPreset(2);
  assert(app.selectedLayers().indexOf('Body_B/Back/Cape_Black_back.png')<app.selectedLayers().indexOf('Body_B/Body/Body_Tan.png'),'Cape behind body');
  for(const field of root.querySelectorAll('#parts select')){
   for(const option of field.options){select(field,option.value);assert(app.state.preset==='custom','Part changes switch to custom');}
  }
  assert(app.selectedLayers().every(path=>path.startsWith(app.state.body+'/')),'No mixed body rigs');
  select(clip,'walk');select(document.getElementById('scale'),'pixels');assert(app.state.scale==='pixels','Native pixel scale');
  document.getElementById('phase').value=500;document.getElementById('phase').dispatchEvent(new Event('input'));assert(app.state.phase===.5,'Cycle scrub');
  for(const value of ['foundry','hall']){select(document.getElementById('room-choice'),value);assert(room.settings.scene===value,'Room switch');assert(room.scene.children.some(x=>x.isGroup&&x.children.length>20),'Room meshes');}
  for(const value of ['lpc','cozyric','both']){select(document.getElementById('room-display'),value);for(const actor of room.actors)assert(actor.mesh.visible===(value==='both'||value===actor.provider),'Character visibility');}
  document.getElementById('cross-room').click();const before=room.actors[0].mesh.position.clone();room.advanceMovement(1.5);room.refresh();assert(room.actors[0].mesh.position.distanceTo(before)>.1,'Room movement');
  room.advanceMovement(1.5);room.refresh();const stopped=room.actors[0].mesh.position.clone();room.advanceMovement(1);room.refresh();assert(stopped.distanceTo(room.actors[0].mesh.position)<.00001,'No teleport after stopping');assert(app.state.clip==='stand','Arrival standing pose');
  document.getElementById('play').click();assert(!app.state.playing,'Pause');
  app.selectPreset(0);select(lpc,'lpc-male');select(clip,'walk');select(document.getElementById('scale'),'height');root.querySelector('[data-heading="3"]').click();select(document.getElementById('room-choice'),'foundry');room.refresh();
  assert(document.documentElement.scrollWidth<=innerWidth+2,'No horizontal overflow');
  console.log('PASS: 168 body/preset/clip/facing combinations, every movement frame, all part options, back layers, rig changes, scale, scrubbing, two rooms, visibility, movement and stable arrival.');
 }catch(error){console.error(error);}
},{once:true});
