// Executed against the real component in a generated HTML check fixture.
export async function runBrowserChecks(view) {
  const check=(value,message)=>{if(!value)throw Error('Viewer check: '+message);};
  const change=(role,value)=>{const el=view.$(role);el.value=value;el.dispatchEvent(new Event('change'));};
  view.state.playing=false;
  for(let i=0;i<4;i++){
    view.choosePreset(i);
    for(const clip of ['idle','walk','run']){
      change('clip',clip);
      const facings=[];
      for(const facing of ['north','west','south','east']){
        view.setFacing(facing);const c=view.poseCanvas(),pixels=c.getContext('2d').getImageData(0,0,64,64).data;
        check(pixels.some((v,index)=>index%4===3&&v>0),`empty pose ${i}/${clip}/${facing}`);
        facings.push(c.toDataURL());
      }
      check(new Set(facings).size===4,`different facing rows ${i}/${clip}`);
    }
  }
  change('clip','idle');view.state.frame=0;view.step(-1);check(view.state.frame===2&&!view.state.playing,'frame stepping and pause');
  view.choosePreset(1);const pack=view.exportCharacter();const before=view.sheet('walk').toDataURL();
  await view.importFile(new File([JSON.stringify(pack)],'roundtrip.json',{type:'application/json'}));
  check(view.sheet('walk').toDataURL()===before,'export/import preserves composed pixels');
  check(JSON.stringify(view.getCredits())===JSON.stringify(pack.credits),'export/import preserves attribution');
  view.choosePreset(0);
  const shirt=view.assets.find(a=>a.rig==='masculine'&&a.slot==='torso'&&a.key==='navy');
  const bytes=Uint8Array.from(atob(shirt.clips.idle.split(',')[1]),c=>c.charCodeAt(0));
  const metadata={name:'Imported shirt QA',slot:'torso',rig:'masculine',clip:'idle',author:'Eliza Wyatt',license:'OGA-BY-3.0'};
  await view.importFile(new File([bytes],'shirt.png',{type:'image/png'}),metadata);
  check(view.availableClips().join(',')==='idle','partial PNG import');
  check([...view.$('clip').options].filter(o=>o.disabled).length===2,'missing clips disabled');
  await view.addImport({...metadata,clips:{run:shirt.clips.run}});
  check(view.availableClips().join(',')==='idle,run','adding another animation to one asset');
  const selected=JSON.stringify(view.selection),count=view.custom.length;
  try{await view.importFile(new File(['<svg>not a PNG</svg>'],'bad.png'),metadata);throw Error('invalid file accepted');}
  catch(error){check(!error.message.includes('invalid file accepted'),'reject corrupt import');}
  check(view.custom.length===count&&JSON.stringify(view.selection)===selected,'failed imports do not mutate the selection');
  change('rig','feminine');check(!view.selection.torso.startsWith('local:'),'incompatible body layer reset');
  check(view.availableClips().length===3,'compatible native layers restored');
  const guide=view.guide('walk','feminine');check(guide.width===512&&guide.height===256,'authoring guide dimensions');
  await view.addImport({name:'<img src=x onerror=alert(1)>',slot:'outer',rig:'feminine',clips:{idle:shirt.clips.idle},author:'QA',license:'Unspecified'});
  check(!view.shadowRoot.querySelector('img'),'imported labels rendered as text');
  change('zoom','5');change('backdrop','light');view.$('grid').checked=true;view.$('grid').dispatchEvent(new Event('change'));
  check(view.state.zoom===5&&view.state.backdrop==='light'&&view.state.grid,'view controls');
  view.choosePreset(1);view.setFacing('west');change('clip','walk');change('zoom','4');change('backdrop','dark');view.state.grid=false;view.$('grid').checked=false;view.draw();
  console.log('PASS: 48 nonempty and distinct poses, layer changes, frame stepping, PNG import, missing clips, clip merge, rejected-file atomicity, rig compatibility, guide export, character JSON roundtrip, credits, text-only labels, display controls.');
}
