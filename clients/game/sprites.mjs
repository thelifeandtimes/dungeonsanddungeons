import {activeEquipment} from './inventory.mjs';
import {requireRule} from './util.mjs';

export const DIRECTIONS=['N','NE','E','SE','S','SW','W','NW'];
export function effectiveLook(art,appearance,equipment={}) {
 const preset=art.cozyric.presets[appearance?.preset||0],body=appearance?.body||preset.body;
 const parts={...preset.parts,...appearance?.parts};
 if(equipment.main||equipment.off){
  parts.Weapon=({sword:'Sword_Steel',greatsword:'Sword_Steel',mace:'Hammer_Steel',hammer:'Hammer_Steel',dagger:'Dagger_Steel',staff:'Magic_Staff_Blue',wand:'Wand_Blue'})[equipment.main?.definition]||'';
  parts.Offhand=equipment.main?.definition==='bow'?'Bow_Wood':({shield:'Kite_Shield_Steel',focus:'Book_Purple',lantern:'Lantern_Brass',dagger:'Dagger_Steel'})[equipment.off?.definition]||'';
 }
 return {body,parts,custom:appearance?.custom||null};
}
export function createSprites(art,getCustom=()=>({})) {
 const composites=new Map(),pending=new Map(),monsters=new Map();let builds=0;
 const decode=async src=>{const img=new Image();img.src=src;await img.decode();return img;};
 function remember(key,value){composites.set(key,value);while(composites.size>36)composites.delete(composites.keys().next().value);return value;}
 async function sheet(appearance,clip='stand',equipment={}) {
  const look=effectiveLook(art,appearance,equipment),custom=getCustom()[look.custom],key=JSON.stringify([look,clip,custom?.image?.length]);
  if(composites.has(key)){const value=composites.get(key);composites.delete(key);composites.set(key,value);return value;}
  if(pending.has(key))return pending.get(key);
  const promise=(async()=>{
   if(custom){const image=await decode(custom.image);return remember(key,{image,cell:48,anchor:[24,42],heightPx:23,frames:custom.frames,fps:custom.fps,loop:true,key});}
   const meta=art.cozyric.clips[clip]||art.cozyric.clips.stand,canvas=document.createElement('canvas');canvas.width=48*meta.frames;canvas.height=384;
   const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
   const paths=[...art.cozyric.backOrder.map(kind=>[kind,true]),...art.cozyric.frontOrder.map(kind=>[kind,false])];
   for(const [kind,back] of paths){const value=look.parts[kind];if(!value)continue;const src=art.cozyric.layers[`${look.body}/${kind}/${value}${back?'_back':''}.png`]?.[clip];if(!src)continue;const image=await decode(src);ctx.drawImage(image,0,0);image.src='';}
   builds++;return remember(key,{image:canvas,cell:48,anchor:[24,42],heightPx:23,...meta,key});
  })().finally(()=>pending.delete(key));pending.set(key,promise);return promise;
 }
 async function monster(key){if(monsters.has(key))return monsters.get(key);const meta=art.monsters[key];if(!meta)throw Error('Missing monster art: '+key);const result={...meta,image:await decode(meta.image)};monsters.set(key,result);return result;}
 function draw(ctx,sheet,clip,heading,time,{x=0,y=0,size=48}={}) {
  const cell=sheet.cell;ctx.imageSmoothingEnabled=false;
  if(sheet.columns){const meta=sheet.clips[clip==='stand'?'idle':clip==='walk'?'run':clip]||sheet.clips.idle,frame=meta.start+(clip==='death'?Math.min(meta.count-1,Math.floor(time*meta.fps)):Math.floor(time*meta.fps)%meta.count);ctx.save();if(heading>4){ctx.translate(x+size,y);ctx.scale(-1,1);x=0;y=0;}ctx.drawImage(sheet.image,(frame%sheet.columns)*cell,Math.floor(frame/sheet.columns)*cell,cell,cell,x,y,size,size);ctx.restore();}
  else {const f=Math.floor(time*sheet.fps),frame=sheet.loop?f%sheet.frames:Math.min(f,sheet.frames-1);ctx.drawImage(sheet.image,frame*cell,((heading+8)%8)*cell,cell,cell,x,y,size,size);}
 }
 return {sheet,monster,draw,equipment:(s,a)=>activeEquipment(s,a.id),stats:()=>({composites:composites.size,pending:pending.size,monsters:monsters.size,builds})};
}
export async function validateCustomSprite(file) {
 requireRule(file&&file.size<=2*1024*1024,'Choose a PNG smaller than 2 MB');
 const bytes=new Uint8Array(await file.arrayBuffer());requireRule(bytes.length>24&&[137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b),'Choose a genuine PNG image');
 const view=new DataView(bytes.buffer),width=view.getUint32(16),height=view.getUint32(20);
 requireRule(height===384&&width>=48&&width<=288&&width%48===0,'Use 48 px cells: 8 direction rows, and 1–6 frames per row (48–288 × 384 px)');
 const image=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
 const check=new Image();check.src=image;await check.decode();requireRule(check.naturalWidth===width&&check.naturalHeight===height,'PNG dimensions do not match');
 return {name:file.name.replace(/\.png$/i,'').slice(0,60),image,frames:width/48,fps:6,cell:48,directions:DIRECTIONS,anchor:[24,42],contract:1};
}
