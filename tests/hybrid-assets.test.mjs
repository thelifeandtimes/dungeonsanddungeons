import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {NetworkArt} from '../clients/network/assets.mjs';
const manifest=JSON.parse(await readFile(new URL('../assets/manifest.json',import.meta.url)));
const png=Uint8Array.from(await readFile(new URL('../assets/hearth.png',import.meta.url))).buffer;
test('selected art validates bytes before decode, uses only home URLs, and reuses memory',async()=>{
 const previous=globalThis.createImageBitmap,urls=[];let decoded=0,closed=0;
 globalThis.createImageBitmap=async()=>{decoded++;return{width:288,height:768,close(){closed++;}};};
 const art=new NetworkArt({fetcher:async url=>{urls.push(url);return{ok:true,json:async()=>manifest,arrayBuffer:async()=>png};}});
 try{await art.init();const first=await art.focus('~nec');assert.equal(first.bytes,10038);assert.equal(await art.focus('~nec'),first);assert.equal(decoded,1);assert.equal(urls.length,2);assert.equal(urls[1],'/apps/dungeons/asset/~nec/hearth/'+manifest.packs.hearth.sha256);art.close();assert.equal(closed,1);}
 finally{globalThis.createImageBitmap=previous;}
});
test('corrupt selected art never decodes or suppresses the placeholder',async()=>{
 const previous=globalThis.createImageBitmap;let decoded=0;globalThis.createImageBitmap=async()=>{decoded++;throw Error('must not decode');};
 const corrupt=png.slice(0);new Uint8Array(corrupt)[100]^=1;
 const art=new NetworkArt({fetcher:async()=>({ok:true,json:async()=>manifest,arrayBuffer:async()=>corrupt})});
 try{await art.init();await assert.rejects(art.focus('~nec'),/digest mismatch/);assert.equal(decoded,0);assert.equal(art.draw(null,{},{}),false);assert.equal(art.cache.size,0);assert.equal(art.errors.length,1);art.close();}
 finally{globalThis.createImageBitmap=previous;}
});
