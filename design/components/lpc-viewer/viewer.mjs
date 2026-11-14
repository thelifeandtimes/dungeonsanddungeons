import {CELL, ANCHOR, DIRECTIONS, CLIPS, RIGS, SLOTS, MAX_PNG_BYTES, MAX_PACK_BYTES, shortText, validatePng, pngDataBytes, compatible, commonClips, validatePack} from './contract.mjs';

const PRESETS = [
  {name:'Foundry worker',rig:'masculine',skin:'coffee',hair:'locks-black',torso:'linen',outer:'coffee',legs:'charcoal',feet:'brown'},
  {name:'Archivist',rig:'feminine',skin:'bronze',hair:'bun-brown',torso:'navy',outer:'gray',legs:'charcoal',feet:'charcoal'},
  {name:'Woodland traveler',rig:'masculine',skin:'peach',hair:'parted-brown',torso:'forest',outer:'none',legs:'brown',feet:'brown'},
  {name:'Innkeeper',rig:'feminine',skin:'coffee',hair:'locks-brown',torso:'wine',outer:'none',legs:'charcoal',feet:'brown'}
];
const ORDER = ['body','legs','feet','torso','outer','head','hair'];
const LABELS = {body:'Body',head:'Head',hair:'Hair',torso:'Shirt',outer:'Outer layer',legs:'Trousers',feet:'Boots',full:'Full character'};
const FACES = [{name:'Front',direction:'south'},{name:'Left',direction:'west'},{name:'Back',direction:'north'},{name:'Right',direction:'east'}];
const STYLE = `
  :host{display:block;font:14px/1.5 var(--font-sans,system-ui);color:var(--foreground,#e7e4dc);--panel:#20262b;--line:#454b4e;--ink:#e7e4dc;--quiet:#b6bbb9;--gold:#cdb58a}
  *{box-sizing:border-box}button,select,input{font:inherit}button,select,input:not([type=range],[type=checkbox]){color:var(--ink);background:#2a3135;border:1px solid var(--line);border-radius:6px;padding:8px 10px;min-height:40px;max-width:100%}
  button{cursor:pointer}button:disabled{opacity:.45;cursor:default}button[aria-pressed=true]{background:#d3bd95;color:#21282d;border-color:#d3bd95}button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--gold);outline-offset:3px}
  canvas{image-rendering:pixelated;display:block}label{display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--quiet);min-width:0}label select{width:100%}p{margin:0}small{font-size:11px;color:var(--quiet)}
  .presets{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:12px}.preset{display:flex;align-items:center;justify-content:center;gap:4px;padding:5px;font-size:12px}.preset canvas{width:36px;height:48px;flex:none}.preset span{overflow-wrap:anywhere}
  .workbench{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(220px,1fr);gap:12px}.preview,.layers,.import-panel{background:var(--panel);border-radius:10px;padding:16px;min-width:0}
  .stage{background:#182127;border-radius:6px;overflow:hidden;position:relative}.stage canvas{width:100%;height:auto}.stage p{position:absolute;left:12px;top:10px;font-size:11px;color:#b2c0c3;pointer-events:none}
  .faces{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-top:9px}.face{padding:3px 2px;font-size:11px}.face canvas{width:100%;height:auto}
  .preview-options{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;align-items:center}.preview-options label{flex-direction:row;align-items:center}.preview-options select{width:auto;min-height:34px;padding:5px}.preview-options input{accent-color:var(--gold)}
  .layers{display:flex;flex-direction:column;gap:10px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}.layer-label{color:var(--ink);font-size:12px;margin-bottom:3px}.playback{display:flex;align-items:end;flex-wrap:wrap;gap:8px;margin-top:12px}.playback label{min-width:82px;flex:1}.transport{display:flex;gap:5px;align-items:center}.transport button{padding:8px;min-width:38px}
  .timeline{display:grid;grid-template-columns:1fr auto;align-items:center;gap:10px;margin-top:10px}.timeline input{width:100%;accent-color:var(--gold)}.timeline output{font-size:12px;color:var(--quiet);font-variant-numeric:tabular-nums}.status{font-size:12px;min-height:36px;margin:10px 0;color:var(--muted-foreground,#b8bfbc)}.status.error{color:#f2b5a7}
  details{margin-top:10px}summary{font-size:13px;cursor:pointer}.import-panel{margin-top:10px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.wide{grid-column:1/-1}.import-panel p{font-size:12px;color:var(--quiet)}.actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.actions button{font-size:12px}.credits{font-size:12px;color:var(--muted-foreground,#b8bfbc);margin-top:8px}.credits a{color:var(--foreground,#dfc69c)}[hidden]{display:none!important}
  @media(max-width:590px){.workbench{grid-template-columns:1fr}.layers{display:grid;grid-template-columns:1fr 1fr}.layers>.pair{grid-column:1/-1}.presets{grid-template-columns:1fr 1fr}.preset{justify-content:start}.preview,.layers{padding:12px}.layers>.layer-label{grid-column:1/-1}.import-panel{padding:12px}.actions button{flex:1}}
`;

export class LpcAssetViewer extends HTMLElement {
  constructor() {
    super();this.attachShadow({mode:'open'});this.assets=[];this.custom=[];this.images=new Map();this.loaded=false;
    this.selection={...PRESETS[0],full:'none'};
    this.state={clip:'walk',direction:'south',frame:0,fps:8,zoom:4,backdrop:'dark',grid:false,playing:!matchMedia('(prefers-reduced-motion: reduce)').matches};
    this.tick=0;this.last=0;this.raf=0;this.serial=0;
  }
  $(id){return this.shadowRoot.querySelector(`[data-role="${id}"]`);}
  connectedCallback(){if(!this.shadowRoot.children.length)this.shell();this.observer=new ResizeObserver(entries=>{const width=Math.round(entries[0].contentRect.width);if(width>0&&this.$('main').width!==width){this.$('main').width=width;this.draw();}});this.observer.observe(this.$('main').parentElement);if(this.loaded)this.start();}
  disconnectedCallback(){cancelAnimationFrame(this.raf);this.raf=0;this.observer?.disconnect();}
  shell(){
    this.shadowRoot.innerHTML=`<style>${STYLE}</style>
      <div class="presets" data-role="presets" aria-label="Example characters"></div>
      <div class="workbench">
        <section class="preview" aria-label="Character preview">
          <div class="stage"><canvas data-role="main" width="480" height="360" role="img" aria-label="Selected character facing front"></canvas><p data-role="pose-label">Loading LPC Revised…</p></div>
          <div class="faces" data-role="faces" aria-label="Character facing"></div>
          <div class="preview-options"><label>Zoom <select data-role="zoom"><option value="2">2×</option><option value="3">3×</option><option value="4" selected>4×</option><option value="5">5×</option></select></label><label>Ground <select data-role="backdrop"><option value="dark">Dark</option><option value="light">Light</option><option value="checker">Checker</option></select></label><label><input type="checkbox" data-role="grid">Cell & anchor</label></div>
        </section>
        <section class="layers" aria-label="Construct a character">
          <p class="layer-label">LPC Revised · mix compatible layers</p>
          <div class="pair"><label>Body <select data-role="rig"><option value="masculine">Masculine, thin</option><option value="feminine">Feminine, thin</option></select></label><label>Skin <select data-role="skin"><option value="peach">Peach</option><option value="bronze">Bronze</option><option value="coffee">Coffee</option></select></label></div>
          <label data-role="full-label" hidden>Character source <select data-role="full"></select></label>
          <label>Hair <select data-role="hair"></select></label><label>Shirt <select data-role="torso"></select></label><label>Outer layer <select data-role="outer"></select></label>
          <div class="pair"><label>Trousers <select data-role="legs"></select></label><label>Boots <select data-role="feet"></select></label></div>
        </section>
      </div>
      <div class="playback"><label>Animation <select data-role="clip"><option value="idle">Idle</option><option value="walk">Walk</option><option value="run">Run</option></select></label><div class="transport"><button type="button" data-role="previous" aria-label="Previous frame">←</button><button type="button" data-role="play">Pause</button><button type="button" data-role="next" aria-label="Next frame">→</button></div><label>Speed <select data-role="fps"><option value="4">4 fps</option><option value="8" selected>8 fps</option><option value="12">12 fps</option><option value="16">16 fps</option></select></label></div>
      <div class="timeline"><input type="range" data-role="frame" min="0" max="7" value="0" aria-label="Animation frame"><output data-role="frame-label">1 / 8</output></div>
      <p class="status" data-role="status" aria-live="polite">Loading the local library…</p>
      <div class="actions"><button type="button" data-role="save-pose">Save pose PNG</button><button type="button" data-role="save-sheet">Save animation PNG</button><button type="button" data-role="save-pack">Export character pack</button></div>
      <details data-role="import-details"><summary>Create or import an asset</summary>
        <form class="import-panel" data-role="import-form">
          <p class="wide">Use a transparent sheet with 64 × 64 cells. Rows: north, west, south, east. Idle has 3 frames per row; Walk and Run have 8. Files stay in this browser session.</p>
          <label>Name <input data-role="import-name" maxlength="160" placeholder="e.g. Copper workcoat"></label><label>Layer <select data-role="import-slot"><option value="outer">Outer layer</option><option value="torso">Shirt</option><option value="hair">Hair / headwear</option><option value="legs">Trousers</option><option value="feet">Boots</option><option value="full">Full character</option></select></label>
          <label>Fits body <select data-role="import-rig"><option value="masculine">Masculine, thin</option><option value="feminine">Feminine, thin</option><option value="any">Both (artist-verified)</option></select></label><label>Animation <select data-role="import-clip"><option value="idle">Idle · 192 × 256</option><option value="walk" selected>Walk · 512 × 256</option><option value="run">Run · 512 × 256</option></select></label>
          <label>Artist <input data-role="import-author" maxlength="160" placeholder="Your name"></label><label>Declared license <select data-role="import-license"><option value="Unspecified">Unspecified · local preview</option value="CC0-1.0">CC0</option><option value="OGA-BY-3.0">OGA-BY 3.0</option><option value="CC-BY-4.0">CC-BY 4.0</option><option value="Proprietary">Proprietary / permission required</option></select></label>
          <label class="wide">PNG sheet or exported character JSON <input type="file" data-role="file" accept=".png,.json,image/png,application/json" required></label>
          <div class="wide actions"><button type="submit">Import locally</button><button type="button" data-role="guide">Download body guide</button><button type="button" data-role="blank">Download blank sheet</button></div>
          <p class="wide">Draw on a separate layer over the guide in a pixel editor; hide the guide before exporting. Reuse the same name, layer and body to add another animation. Importing cannot invent missing views or redraw unrelated art.</p>
        </form>
      </details>
      <details><summary>Credits and compatibility</summary><p class="credits" data-role="credits"></p><p class="credits">The included art is LPC Revised, pinned to f07f7f5, under OGA-BY 3.0. Imported metadata is a declaration, not a rights verification. <a href="https://github.com/ElizaWy/LPC">Source library</a> · <a href="https://static.opengameart.org/OGA-BY-3.0.txt">License</a>. Four drawn facings; no generated in-between camera angles. The body rigs and animation grids are a subset of LPC Revised, not a universal LPC format.</p></details>`;
    PRESETS.forEach((preset,i)=>{const b=document.createElement('button');b.type='button';b.className='preset';b.dataset.preset=i;b.setAttribute('aria-pressed',String(i===0));const c=document.createElement('canvas');c.width=48;c.height=64;c.setAttribute('aria-hidden','true');const t=document.createElement('span');t.textContent=preset.name;b.append(c,t);b.onclick=()=>this.choosePreset(i);this.$('presets').append(b);});
    FACES.forEach(face=>{const b=document.createElement('button');b.type='button';b.className='face';b.dataset.facing=face.direction;b.setAttribute('aria-pressed',String(face.direction===this.state.direction));const c=document.createElement('canvas');c.width=96;c.height=94;c.setAttribute('aria-hidden','true');b.append(c,document.createTextNode(face.name));b.onclick=()=>this.setFacing(face.direction);this.$('faces').append(b);});
    for(const key of ['rig','skin','hair','torso','outer','legs','feet','full'])this.$(key).onchange=e=>{this.selection[key]=e.target.value;this.selection.name='Custom character';this.selection.full=key==='full'?e.target.value:'none';if(key==='rig'){for(const slot of ['hair','torso','outer','legs','feet'])if(this.selection[slot]?.startsWith('local:')&&!compatible(this.custom.find(a=>a.id===this.selection[slot]),this.selection.rig))this.selection[slot]=slot==='outer'?'none':PRESETS[0][slot];}if(key==='full'&&e.target.value!=='none'){const a=this.custom.find(a=>a.id===e.target.value);if(a.rig!=='any')this.selection.rig=a.rig;}this.sync();this.emitChange();};
    this.$('clip').onchange=e=>{this.state.clip=e.target.value;this.state.frame=0;this.tick=0;this.sync();};
    this.$('zoom').onchange=e=>{this.state.zoom=Number(e.target.value);this.draw();};this.$('backdrop').onchange=e=>{this.state.backdrop=e.target.value;this.draw();};this.$('grid').onchange=e=>{this.state.grid=e.target.checked;this.draw();};this.$('fps').onchange=e=>{this.state.fps=Number(e.target.value);};
    this.$('play').onclick=()=>{this.state.playing=!this.state.playing;this.syncPlayback();};
    this.$('previous').onclick=()=>this.step(-1);this.$('next').onclick=()=>this.step(1);this.$('frame').oninput=e=>{this.state.playing=false;this.state.frame=Number(e.target.value);this.syncPlayback();this.draw();};
    this.$('save-pose').onclick=()=>this.safely(()=>this.save(this.poseCanvas().toDataURL('image/png'),'character-pose.png'));
    this.$('save-sheet').onclick=()=>this.safely(()=>this.save(this.sheet(this.state.clip).toDataURL('image/png'),`character-${this.state.clip}.png`));
    this.$('save-pack').onclick=()=>this.safely(()=>this.saveJson(this.exportCharacter(),'character.lpc.json'));
    this.$('guide').onclick=()=>this.safely(()=>this.save(this.guide(this.$('import-clip').value,this.$('import-rig').value).toDataURL('image/png'),'body-guide.png'));
    this.$('blank').onclick=()=>{const c=document.createElement('canvas');c.width=CLIPS[this.$('import-clip').value]*CELL;c.height=256;this.save(c.toDataURL('image/png'),'blank-sheet.png');};
    this.$('import-form').onsubmit=e=>{e.preventDefault();this.safely(async()=>{const file=this.$('file').files[0];if(!file)throw Error('Choose a PNG or JSON file.');await this.importFile(file,{name:this.$('import-name').value,slot:this.$('import-slot').value,rig:this.$('import-rig').value,clip:this.$('import-clip').value,author:this.$('import-author').value,license:this.$('import-license').value});});};
  }
  async safely(fn){try{await fn();}catch(error){this.message(error.message,true);}}
  message(text,error=false){this.$('status').textContent=text;this.$('status').classList.toggle('error',error);}
  async decode(url,clip){pngDataBytes(url,clip);const im=new Image();im.src=url;try{await im.decode();}catch{throw Error('The PNG header is valid, but its image data could not be decoded.');}if(im.width!==CLIPS[clip]*CELL||im.height!==256)throw Error('Decoded PNG dimensions do not match the sheet contract.');return im;}
  async loadCatalog(catalog){
    if(!this.shadowRoot.children.length)this.shell();
    this.loaded=false;this.assets=catalog;
    await Promise.all(catalog.flatMap(a=>Object.entries(a.clips).map(async([clip,url])=>this.images.set(a.id+':'+clip,await this.decode(url,clip)))));
    this.loaded=true;this.sync();this.drawPresets();this.start();return this;
  }
  find(slot,key,selection=this.selection){if(key==='none')return null;if(key?.startsWith('local:'))return this.custom.find(a=>a.id===key&&compatible(a,selection.rig));return this.assets.find(a=>a.slot===slot&&a.key===key&&compatible(a,selection.rig));}
  layers(selection=this.selection){if(selection.full&&selection.full!=='none'){const a=this.find('full',selection.full,selection);return a?[a]:[];}return ORDER.map(slot=>this.find(slot,slot==='body'||slot==='head'?selection.skin:selection[slot],selection)).filter(Boolean);}
  availableClips(){return commonClips(this.layers());}
  options(select,assets,value,empty){select.replaceChildren();if(empty)select.add(new Option(empty,'none'));for(const a of assets)select.add(new Option(a.label+(a.local?' · imported':''),a.local?a.id:a.key));select.value=value;if(select.selectedIndex<0)select.selectedIndex=0;return select.value;}
  sync(){
    if(!this.loaded)return;
    this.$('rig').value=this.selection.rig;this.$('skin').value=this.selection.skin;
    for(const slot of ['hair','torso','outer','legs','feet']){
      const choices=[...this.assets,...this.custom].filter(a=>a.slot===slot&&compatible(a,this.selection.rig));
      this.selection[slot]=this.options(this.$(slot),choices,this.selection[slot],slot==='outer'||slot==='hair'?'None':null);
    }
    const full=this.custom.filter(a=>a.slot==='full');this.$('full-label').hidden=!full.length;this.options(this.$('full'),full,this.selection.full,'Assemble from layers');
    const clips=this.availableClips();for(const o of this.$('clip').options)o.disabled=!clips.includes(o.value);
    if(!clips.includes(this.state.clip))this.state.clip=clips[0]||'idle';this.state.frame%=CLIPS[this.state.clip];this.$('clip').value=this.state.clip;
    this.$('import-rig').value=this.selection.rig;this.$('import-clip').value=this.state.clip;
    this.shadowRoot.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',String(this.selection.name===PRESETS[Number(b.dataset.preset)].name)));
    this.$('credits').textContent=this.getCredits().map(c=>`${c.asset}: ${c.authors.join(', ')} (${c.license}).`).join(' ');
    const missing=Object.keys(CLIPS).filter(x=>!clips.includes(x));
    this.message(!clips.length?'The selected layers have no animation in common. Remove or complete an imported layer.':missing.length?`Available: ${clips.join(', ')}. Missing ${missing.join(', ')} sheets are disabled.`:'64 px cells · 4 facings · Idle, Walk and Run · mix layers or import your own.',!clips.length);
    for(const id of ['save-pose','save-sheet','save-pack','play','previous','next','frame'])this.$(id).disabled=!clips.length;
    this.syncPlayback();this.draw();
  }
  syncPlayback(){this.$('play').textContent=this.state.playing?'Pause':'Play';this.$('frame').max=CLIPS[this.state.clip]-1;this.$('frame').value=this.state.frame;this.$('frame-label').textContent=`${this.state.frame+1} / ${CLIPS[this.state.clip]}`;}
  choosePreset(index){if(!PRESETS[index])throw Error('Unknown character preset.');this.selection={...PRESETS[index],full:'none'};this.state.frame=0;this.sync();this.emitChange();}
  setFacing(direction){if(!DIRECTIONS.includes(direction))throw Error('Choose north, west, south or east.');this.state.direction=direction;this.shadowRoot.querySelectorAll('[data-facing]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.facing===direction)));this.draw();}
  step(delta){this.state.playing=false;this.state.frame=(this.state.frame+delta+CLIPS[this.state.clip])%CLIPS[this.state.clip];this.syncPlayback();this.draw();}
  composite(ctx,x,y,scale,clip,frame,direction,selection=this.selection){ctx.imageSmoothingEnabled=false;const row=DIRECTIONS.indexOf(direction);for(const a of this.layers(selection)){const im=this.images.get(a.id+':'+clip);if(im)ctx.drawImage(im,frame*CELL,row*CELL,CELL,CELL,x,y,CELL*scale,CELL*scale);}}
  poseCanvas(){if(!this.availableClips().includes(this.state.clip))throw Error('No compatible animation is selected.');const c=document.createElement('canvas');c.width=c.height=CELL;this.composite(c.getContext('2d'),0,0,1,this.state.clip,this.state.frame,this.state.direction);return c;}
  draw(){if(!this.loaded)return;const c=this.$('main'),ctx=c.getContext('2d'),light=this.state.backdrop==='light';ctx.fillStyle=light?'#e0ded3':'#182127';ctx.fillRect(0,0,c.width,c.height);if(this.state.backdrop==='checker'){for(let y=0;y<c.height;y+=16)for(let x=0;x<c.width;x+=16){ctx.fillStyle=(x/16+y/16)%2?'#354047':'#2b343a';ctx.fillRect(x,y,16,16);}}
    const scale=this.state.zoom,x=Math.floor((c.width-CELL*scale)/2),y=330-CELL*scale,ground=y+ANCHOR[1]*scale,center=x+ANCHOR[0]*scale;
    ctx.fillStyle=light?'#656e7350':'#00000060';ctx.beginPath();ctx.ellipse(center,ground,19*scale,3*scale,0,0,Math.PI*2);ctx.fill();
    const usable=this.availableClips().includes(this.state.clip);
    if(usable)this.composite(ctx,x,y,scale,this.state.clip,this.state.frame,this.state.direction);
    if(this.state.grid){ctx.strokeStyle='#b6a37a90';ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,CELL*scale,CELL*scale);ctx.beginPath();ctx.moveTo(x,ground+.5);ctx.lineTo(x+CELL*scale,ground+.5);ctx.moveTo(center+.5,ground-8);ctx.lineTo(center+.5,ground+10);ctx.stroke();}
    const face=FACES.find(f=>f.direction===this.state.direction).name;this.$('pose-label').textContent=`${face} · ${this.state.clip} · ${scale}×`;this.$('pose-label').style.color=light?'#43515a':'#b2c0c3';c.setAttribute('aria-label',`${this.selection.name}, ${face.toLowerCase()}, ${this.state.clip} frame ${this.state.frame+1}`);
    for(const b of this.shadowRoot.querySelectorAll('[data-facing]')){const cv=b.querySelector('canvas'),cx=cv.getContext('2d');cx.clearRect(0,0,cv.width,cv.height);if(usable)this.composite(cx,0,-7,1.5,this.state.clip,this.state.frame,b.dataset.facing);}
    this.syncPlayback();
  }
  drawPresets(){for(const b of this.shadowRoot.querySelectorAll('[data-preset]')){const c=b.querySelector('canvas'),ctx=c.getContext('2d');ctx.clearRect(0,0,48,64);this.composite(ctx,-8,0,1,'idle',0,'south',PRESETS[Number(b.dataset.preset)]);}}
  start(){if(this.raf||!this.isConnected)return;const loop=now=>{this.raf=requestAnimationFrame(loop);const dt=this.last?Math.min((now-this.last)/1000,.1):0;this.last=now;if(document.hidden||!this.state.playing||!this.availableClips().length)return;this.tick+=dt;if(this.tick>=1/this.state.fps){this.state.frame=(this.state.frame+Math.floor(this.tick*this.state.fps))%CLIPS[this.state.clip];this.tick%=1/this.state.fps;this.draw();}};this.raf=requestAnimationFrame(loop);}
  sheet(clip,selection=this.selection){if(!commonClips(this.layers(selection)).includes(clip))throw Error(`The selected layers do not all contain ${clip}.`);const c=document.createElement('canvas');c.width=CLIPS[clip]*CELL;c.height=256;const ctx=c.getContext('2d');DIRECTIONS.forEach((dir,row)=>{for(let frame=0;frame<CLIPS[clip];frame++)this.composite(ctx,frame*CELL,row*CELL,1,clip,frame,dir,selection);});return c;}
  guide(clip,rig){const selection={...this.selection,rig:rig==='any'?this.selection.rig:rig,full:'none',hair:'none',torso:'none',outer:'none',legs:'none',feet:'none'};return this.sheet(clip,selection);}
  getCredits(){return this.layers().flatMap(a=>a.credits||[{asset:a.label,authors:a.authors,license:a.license,source:a.source||''}]);}
  exportCharacter(){const clips={};for(const clip of this.availableClips())clips[clip]=this.sheet(clip).toDataURL('image/png');return validatePack({format:'lpc-viewer-character-v1',name:this.selection.name,rig:this.selection.rig,cellSize:CELL,anchor:[...ANCHOR],directions:[...DIRECTIONS],clips,credits:this.getCredits()});}
  async addImport({name,slot,rig,clips,author,license,credits}){
    if(!SLOTS.includes(slot)||!RIGS.includes(rig))throw Error('Choose a supported layer and body.');name=shortText(name,'My imported asset');author=shortText(author,'Unspecified');license=shortText(license,'Unspecified');
    const names=Object.keys(clips||{});if(!names.length||names.length>3)throw Error('Import one to three animation sheets.');
    const decoded=new Map();for(const clip of names)decoded.set(clip,await this.decode(clips[clip],clip));
    const old=this.custom.find(a=>a.label===name&&a.slot===slot&&a.rig===rig);
    if(!old&&this.custom.length>=20)throw Error('This study supports up to 20 imported assets per session.');
    if(old&&!credits&&(old.authors[0]!==author||old.license!==license))throw Error('Use the same artist and license when adding animations to an existing asset, or choose a new name.');
    const asset=old||{id:'local:'+(++this.serial),key:'',rig,slot,label:name,authors:[author],license,source:'',local:true,clips:{}};
    Object.assign(asset.clips,clips);if(credits)asset.credits=credits;
    if(!old)this.custom.push(asset);for(const [clip,im] of decoded)this.images.set(asset.id+':'+clip,im);
    if(rig!=='any')this.selection.rig=rig;
    this.selection[slot]=asset.id;this.selection.full=slot==='full'?asset.id:'none';this.selection.name=name;
    this.sync();this.emitChange();if(this.availableClips().length)this.message(`Imported ${name}. Preview supports ${this.availableClips().join(', ')}; missing sheets stay disabled. Files remain local.`);return asset;
  }
  async importFile(file,meta={}){
    if(file.name.toLowerCase().endsWith('.json')){
      if(file.size>MAX_PACK_BYTES)throw Error('Character JSON must be smaller than 2 MiB.');let raw;try{raw=JSON.parse(await file.text());}catch{throw Error('Invalid JSON file.');}
      const pack=validatePack(raw);return this.addImport({name:pack.name,slot:'full',rig:pack.rig,clips:pack.clips,credits:pack.credits});
    }
    if(file.size>MAX_PNG_BYTES)throw Error('PNG files must be smaller than 1 MiB.');const bytes=new Uint8Array(await file.arrayBuffer());validatePng(bytes,meta.clip);
    const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('The file could not be read.'));r.readAsDataURL(new Blob([bytes],{type:'image/png'}));});
    return this.addImport({...meta,name:meta.name||file.name.replace(/\.png$/i,''),clips:{[meta.clip]:data}});
  }
  save(data,name){const a=document.createElement('a');a.href=data;a.download=name;this.shadowRoot.append(a);a.click();a.remove();}
  saveJson(object,name){const text=JSON.stringify(object,null,2);if(new TextEncoder().encode(text).length>MAX_PACK_BYTES)throw Error('The exported pack exceeds this viewer’s 2 MiB import limit. Save animations separately.');const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));this.save(url,name);setTimeout(()=>URL.revokeObjectURL(url),1000);}
  emitChange(){this.dispatchEvent(new CustomEvent('character-change',{bubbles:true,composed:true,detail:{selection:{...this.selection},clips:this.availableClips()}}));}
}
if(!customElements.get('lpc-asset-viewer'))customElements.define('lpc-asset-viewer',LpcAssetViewer);
