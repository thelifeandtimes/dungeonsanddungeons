import {startNetwork} from '../network/entry.mjs';
import {LocalAdapter} from './adapter.mjs';
import {createSprites} from './sprites.mjs';
import {createRenderer} from './renderer.mjs';
import {createController} from './controller.mjs';
import {createUI} from './ui.mjs';

async function bootstrap(){
 if(new URL(location.href).searchParams.has('network'))return startNetwork(document.getElementById('game'));
 const root=document.getElementById('game'),art=JSON.parse(document.getElementById('game-art').textContent);let storage=null;try{storage=window.localStorage;storage.getItem('dungeons-storage-check');}catch{}
 const adapter=new LocalAdapter({storage}),sprites=createSprites(art,()=>adapter.assets),ui=createUI(root,adapter,art,sprites),controller=createController(adapter,{notify:ui.notify,onSelect:ui.setSelection,onInteract:ui.onInteract});ui.setController(controller);
 window.dungeonsGame={adapter,ui,controller,sprites,art,ready:false};
 const timer=setInterval(()=>{try{adapter.tick();}catch(error){ui.notify('Simulation paused: '+error.message,'error');clearInterval(timer);console.error(error);}},200);
 const renderer=await createRenderer(ui.stage,art,sprites,{getState:()=>adapter.state,onPick:ui.setSelection,onGround:ui.onGround,onStats:ui.onStats,onError:message=>ui.notify(message,'error')});ui.setRenderer(renderer);window.dungeonsGame.renderer=renderer;window.dungeonsGame.ready=true;
 if(adapter.pending&&adapter.state.network.online)await adapter.resolvePending();
 if(adapter.lastError)ui.notify(adapter.lastError,'error');window.dispatchEvent(new Event('dungeons-ready'));
 window.addEventListener('pagehide',()=>{adapter.save();clearInterval(timer);controller.dispose();ui.dispose();renderer.dispose();},{once:true});
}
bootstrap().catch(error=>{document.getElementById('game').innerHTML='<p style="padding:30px">Unable to start the local client. '+String(error.message).replaceAll('<','&lt;')+'</p>';console.error(error);});
