import {AssetQueue,validateBytes} from '../web/core.mjs';
import {createSprites} from '../game/sprites.mjs';
export class NetworkArt {
 constructor({base='/apps/dungeons',fetcher=(...args)=>globalThis.fetch(...args)}={}){
  this.base=base;this.fetcher=fetcher;this.cache=new Map();this.errors=[];this.loading=new Set();this.drawSprite=createSprites({}).draw;
  this.queue=new AssetQueue(async(key,signal)=>{
   const [publisher,pack]=key.split('/'),spec=this.manifest.packs[pack];
   const url=this.base+'/asset/'+encodeURIComponent(publisher)+'/'+pack+'/'+spec.sha256;
   const response=await this.fetcher(url,{credentials:'same-origin',signal});if(!response.ok)throw Error('Asset unavailable ('+response.status+')');
   const bytes=await response.arrayBuffer();await validateBytes(bytes,spec,spec.width?spec:this.manifest);
   // Decode only bytes verified against the immutable manifest, never another URL.
   const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
   if(image.width!==(spec.width||this.manifest.width)||image.height!==(spec.height||this.manifest.height)){image.close();throw Error('Decoded asset dimensions');}
   const result={image,spec,bytes:bytes.byteLength};this.cache.set(key,result);while(this.cache.size>4){const first=this.cache.keys().next().value;this.cache.get(first).image.close();this.cache.delete(first);}return result;
  },{concurrency:2,maxQueued:3,maxBytes:1100000});
 }
 async init(){const response=await this.fetcher(this.base+'/manifest',{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw Error('Manifest unavailable');this.manifest=await response.json();}
 load(publisher,pack='hearth',priority=0){
  const key=publisher+'/'+pack;if(this.cache.has(key))return Promise.resolve(this.cache.get(key));
  const spec=this.manifest?.packs[pack];if(!spec)return Promise.reject(Error('Unknown pack'));
  this.loading.add(key);return this.queue.request(key,spec.bytes,priority).catch(error=>{this.errors.push({key,reason:error.message});this.errors=this.errors.slice(-20);throw error;}).finally(()=>this.loading.delete(key));
 }
 focus(publisher){this.publisher=publisher;this.queue.cancelExcept(new Set([publisher+'/hearth',publisher+'/tiny']));return this.load(publisher,'hearth',0);}
 prefetch(publisher){return this.load(publisher,'tiny',5);}
 sheet(clip='stand'){
  const entry=this.cache.get(this.publisher+'/hearth');if(!entry)return null;
  clip=clip==='walk'?'walk':'stand';const meta=entry.spec.clips[clip];
  if(!entry[clip]){const canvas=document.createElement('canvas');canvas.width=entry.spec.width;canvas.height=384;canvas.getContext('2d').drawImage(entry.image,0,meta.y,canvas.width,384,0,0,canvas.width,384);entry[clip]={image:canvas,cell:48,anchor:entry.spec.anchor,heightPx:entry.spec.heightPx,...meta};}
  return entry[clip];
 }
 draw(ctx,actor,{x,y,size=96,time=0,heading=4,moving=false}={}){
  const clip=moving?'walk':'stand',sheet=this.sheet(clip);if(!sheet)return false;
  this.drawSprite(ctx,sheet,clip,heading,time,{x:x-size/2,y:y-size*42/48,size});return true;
 }
 close(){this.queue.cancelExcept(new Set());for(const v of this.cache.values())v.image.close();this.cache.clear();}
}
