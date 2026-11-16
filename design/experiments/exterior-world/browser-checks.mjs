// Can be injected before page load; runs against the delivered scene's public test hook.
window.addEventListener('exterior-ready', async () => {
  try {
    const app = window.exteriorStudy, {stream} = app;
    const assert = (condition, label) => {if (!condition) throw new Error(label);};
    const choose = (id, value) => {const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('change'));};
    const stamp=document.createElement('canvas'),ctx=stamp.getContext('2d',{willReadFrequently:true});
    let frames=0;
    for(const character of app.art.characters) for(const [name,clip] of Object.entries(character.clips)) {
      stamp.width=clip.cell[0];stamp.height=clip.cell[1];const [w,h]=clip.cell,facings=new Set();
      for(let direction=0;direction<8;direction++) for(let frame=0;frame<clip.frames;frame++) {
        ctx.clearRect(0,0,w,h);ctx.drawImage(app.images.get(character.id+':'+name),frame*w,direction*h,w,h,0,0,w,h);
        assert(ctx.getImageData(0,0,w,h).data.some((v,i)=>i%4===3&&v>0),'Empty sprite frame');
        if(frame===0)facings.add(stamp.toDataURL());frames++;
      }
      assert(facings.size===8,'Distinct eight-direction sprites');
    }
    for(const value of ['cozy-0','cozy-1','cozy-2']) {choose('cozy',value);app.refresh();assert(app.actors[1].geometryKey===value,'CozyRic selection');}
    for(const value of ['lpc-male','lpc-female']) {choose('lpc',value);app.refresh();assert(app.actors[0].geometryKey===value,'LPC selection');}
    for(const value of ['cozyric','lpc','both']) {choose('display',value);app.refresh();for(const actor of app.actors)assert(actor.mesh.visible===(value==='both'||actor.provider===value),'Actor visibility');}
    choose('lpc','lpc-male');choose('cozy','cozy-2');
    app.refresh();const initialGeometry=app.renderer.info.memory.geometries,initialTextures=app.renderer.info.memory.textures;
    let peakGeometry=initialGeometry,peakTextures=initialTextures,peakChunks=0,peakCache=0;
    app.setTour(true);
    for(let i=0;i<1200;i++) {
      app.step(.05);
      if(i%20===0) {
        await stream.idle();app.refresh();
        peakGeometry=Math.max(peakGeometry,app.renderer.info.memory.geometries);peakTextures=Math.max(peakTextures,app.renderer.info.memory.textures);
        peakChunks=Math.max(peakChunks,stream.active.size);peakCache=Math.max(peakCache,stream.cache.size);
      }
    }
    app.stop();await stream.idle();
    assert(app.state.z < -250,'Road tour crossed many regions');assert(stream.stats.retired>25,'Distant chunks retired');
    assert(peakChunks<=9&&peakCache<=24,'Bounded scene and descriptor cache');
    assert(peakGeometry<=initialGeometry+2,'Bounded GPU geometries');assert(peakTextures<=initialTextures+2,'Bounded GPU textures');
    assert(app.disposedChunks===stream.stats.retired,'All retired chunk resources disposed');
    const originalProvider=stream.provider;
    stream.provider=async(...args)=>{await new Promise(r=>setTimeout(r,30));return originalProvider(...args);};
    app.jump(2);const before=[app.state.x,app.state.z];app.setTour(true);app.step(.05);app.stop();
    assert(app.state.x===before[0]&&app.state.z===before[1],'Cannot move over unloaded ground');
    await stream.idle();stream.provider=originalProvider;app.refresh();assert(app.actors.every(a=>a.mesh.visible),'Characters visible after distant jump');
    const first=JSON.stringify(stream.active.get('20,-16').data);app.jump(0);await stream.idle();app.jump(2);await stream.idle();
    assert(JSON.stringify(stream.active.get('20,-16').data)===first,'Returning region is stable');
    app.jump(0);await stream.idle();
    const stage=document.getElementById('stage').querySelector('canvas.world');stage.focus();
    const start={...app.state};stage.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));app.step(.05);window.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowDown'}));
    assert(Math.hypot(app.state.x-start.x,app.state.z-start.z)>.05,'Keyboard movement');
    app.stop();app.step(.05);assert(app.state.clip==='stand','Stop uses standing pose');
    document.getElementById('boundaries').click();assert([...stream.active.values()].every(r=>r.handle.edge.visible),'Chunk edges toggle');document.getElementById('boundaries').click();
    app.jump(0);await stream.idle();app.refresh();
    assert(document.documentElement.scrollWidth<=innerWidth+2,'No horizontal overflow');
    window.exteriorTestResult={ok:true,frames,initialGeometry,peakGeometry,initialTextures,peakTextures,peakChunks,peakCache,retired:stream.stats.retired};
    console.log('EXTERIOR CHECKS PASSED',JSON.stringify(window.exteriorTestResult));
  } catch(error) {
    window.exteriorTestResult={ok:false,error:error.stack};console.error('EXTERIOR CHECKS FAILED',error);
  }
},{once:true});
