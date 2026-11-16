import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

test('both service workers leave live state, auth, peer assets and unrelated apps entirely to the network',async()=>{
 for(const file of ['../code/nex/dungeons/play-sw.js','../clients/game/sw.js']){
  const listeners={},context={URL,location:{origin:'https://home.invalid'},self:{registration:{scope:'https://home.invalid/apps/dungeons/'},addEventListener:(type,fn)=>listeners[type]=fn}};
  vm.runInNewContext(await readFile(new URL(file,import.meta.url),'utf8'),context);
  for(const path of ['/apps/dungeons/hybrid/state','/apps/dungeons/hybrid/action','/apps/dungeons/asset/~nec/hearth/digest','/apps/dungeons/manifest','/~/login','/apps/grubbery/','/apps/dungeons/play-sw.js']){
   for(const method of ['GET','POST']){let intercepted=false;listeners.fetch({request:{method,url:'https://home.invalid'+path},respondWith:()=>{intercepted=true;}});assert.equal(intercepted,false,file+' '+method+' '+path);}
  }
 }
});
