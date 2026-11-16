// The comparison uses actual source images; all interactions remain local.
(async()=>{
const root=document.getElementById('compare'),$=id=>root.querySelector('#'+id);
const data=JSON.parse(document.getElementById('comparison-data').textContent),kit=data.cozyric;
const state={clip:'walk',heading:3,phase:0,playing:false,scale:'height',lpc:'lpc-male',body:'Body_B',parts:{},preset:0};
const panels=[...root.querySelectorAll('[data-provider]')],images=new Map();
const decode=async(key,url)=>{const image=new Image();image.src=url;await image.decode();images.set(key,image);};
await Promise.all([
 ...data.characters.flatMap(character=>Object.entries(character.clips).map(([clip,info])=>decode(character.id+':'+clip,info.image))),
 ...Object.entries(kit.layers).flatMap(([path,clips])=>Object.entries(clips).map(([clip,info])=>decode(path+':'+clip,info.image)))
]);
let cozyCharacter;
const createCanvas=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
function selectedLayers(){
 const layers=[];
 for(const category of kit.backOrder){const value=state.parts[category],path=state.body+'/'+category+'/'+value+'_back.png';if(value&&kit.layers[path])layers.push(path);}
 for(const category of kit.frontOrder){const value=state.parts[category];if(value){const path=state.body+'/'+category+'/'+value+'.png';if(!kit.layers[path])throw new Error('Missing selected layer: '+path);layers.push(path);}}
 return layers;
}
function compose(){
 const layers=selectedLayers(),clips={};
 for(const clip of ['stand','walk','run']){
  const frames=clip==='stand'?1:6,canvas=createCanvas(frames*48,8*48),context=canvas.getContext('2d');
  for(const layer of layers)context.drawImage(images.get(layer+':'+clip),0,0);
  images.set('cozy-custom:'+clip,canvas);clips[clip]={cell:[48,48],frames};
 }
 cozyCharacter={id:'cozy-custom',provider:'cozyric',name:state.preset==='custom'?'Custom character':kit.presets[state.preset].name,
  anchor:kit.anchor,heightPx:kit.heightPx,clips};
 return cozyCharacter;
}
function selectPreset(index){
 const preset=kit.presets[index];state.preset=index;state.body=preset.body;state.parts={...preset.parts};
 $('cozy-preset').value=String(index);updateParts();compose();draw();
}
function updateParts(){
 for(const select of $('parts').querySelectorAll('select'))select.value=select.dataset.category==='rig'?state.body:(state.parts[select.dataset.category]||'');
}
function addPart(label,category,values,allowNone=true){
 const field=document.createElement('label');field.append(document.createTextNode(label));const select=document.createElement('select');select.dataset.category=category;
 if(allowNone)select.add(new Option('None',''));
 for(const value of values){const name=category==='rig'?(value==='Body_A'?'Slim':'Broad'):value.replace(/^Body_/,'').replaceAll('_',' ');select.add(new Option(name,value));}
 field.append(select);$('parts').append(field);
 select.onchange=()=>{if(category==='rig')state.body=select.value;else state.parts[category]=select.value;state.preset='custom';$('cozy-preset').value='custom';compose();draw();};
}
addPart('Body','rig',['Body_A','Body_B'],false);
for(const [category,label]of [['Body','Skin'],['Face','Face'],['Hair','Hair'],['Tops','Top'],['Bottoms','Trousers'],['Shoes','Boots'],['Back','Back item'],['Offhand','Off hand'],['Weapon','Tool / weapon']])addPart(label,category,kit.choices[category],!['Body','Face'].includes(category));
for(const [index,preset]of kit.presets.entries())$('cozy-preset').add(new Option(preset.name,String(index)));
$('cozy-preset').add(new Option('Custom character','custom'));$('cozy-preset').lastElementChild.disabled=true;
$('cozy-preset').onchange=()=>selectPreset(Number($('cozy-preset').value));
const lpcSelect=panels[0].querySelector('select');for(const character of data.characters)lpcSelect.add(new Option(character.name,character.id));
lpcSelect.onchange=()=>{state.lpc=lpcSelect.value;draw();};
data.directions.forEach((direction,i)=>{const button=document.createElement('button');button.type='button';button.textContent=direction;button.dataset.heading=i;button.onclick=()=>{state.heading=i;draw();};root.querySelector('.directions').append(button);});
function character(provider){return provider==='lpc'?data.characters.find(c=>c.id===state.lpc):cozyCharacter;}
function paintCell(context,actor,phase=state.phase,heading=state.heading,clipName=state.clip){
 const clip=actor.clips[clipName],[w,h]=clip.cell,frame=Math.min(clip.frames-1,Math.floor(phase*clip.frames));
 context.canvas.width=w;context.canvas.height=h;context.imageSmoothingEnabled=false;
 context.drawImage(images.get(actor.id+':'+clipName),frame*w,heading*h,w,h,0,0,w,h);
}
function draw(){
 if(!cozyCharacter)return;
 for(const panel of panels){
  const actor=character(panel.dataset.provider),canvas=panel.querySelector('canvas');
  const width=Math.max(1,Math.round(canvas.clientWidth));if(canvas.width!==width)canvas.width=width;if(canvas.height!==280)canvas.height=280;
  const context=canvas.getContext('2d');context.clearRect(0,0,width,280);context.imageSmoothingEnabled=false;
  const clip=actor.clips[state.clip],frame=Math.min(clip.frames-1,Math.floor(state.phase*clip.frames));
  const scale=state.scale==='height'?160/actor.heightPx:4;
  const [w,h]=clip.cell,[ax,ay]=actor.anchor;
  context.drawImage(images.get(actor.id+':'+state.clip),frame*w,state.heading*h,w,h,width/2-ax*scale,235-ay*scale,w*scale,h*scale);
  canvas.setAttribute('aria-label',actor.name+', '+data.directions[state.heading]+', '+state.clip+', frame '+(frame+1));
 }
 for(const button of root.querySelectorAll('[data-heading]'))button.setAttribute('aria-pressed',String(Number(button.dataset.heading)===state.heading));
 $('phase').value=Math.round(state.phase*999);$('phase-label').textContent=Math.round(state.phase*100)+'%';
 const text=data.directions[state.heading]+' · 8 LPC movement frames / 6 CozyRic movement frames · shared cycle phase';
 if($('status').textContent!==text)$('status').textContent=text;
 dispatchEvent(new Event('comparison-change'));
}
$('clip').onchange=()=>{state.clip=$('clip').value;state.phase=0;draw();};
$('scale').onchange=()=>{state.scale=$('scale').value;draw();};
$('play').onclick=()=>{state.playing=!state.playing;$('play').textContent=state.playing?'Pause':'Play';$('play').setAttribute('aria-pressed',String(state.playing));};
$('phase').oninput=()=>{state.phase=Number($('phase').value)/1000;draw();};
new ResizeObserver(draw).observe(root.querySelector('.panels'));
let last=performance.now();function tick(now){const delta=Math.min((now-last)/1000,.1);last=now;if(state.playing&&!document.hidden&&state.clip!=='stand'){state.phase=(state.phase+delta)%1;draw();}requestAnimationFrame(tick);}
window.libraryComparison={state,data,draw,images,character,paintCell,selectPreset,compose,selectedLayers};
selectPreset(0);requestAnimationFrame(tick);dispatchEvent(new Event('comparison-ready'));
})().catch(error=>{document.getElementById('status').textContent='Unable to load the comparison: '+error.message;console.error(error);});
