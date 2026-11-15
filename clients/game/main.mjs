import {LocalAdapter} from './adapter.mjs';
import {createSprites} from './sprites.mjs';
import {createRenderer} from './renderer.mjs';
import {createController} from './controller.mjs';
import {createUI} from './ui.mjs';
import {startShared} from '../network/shared.mjs';

async function bootstrap(){
 if(new URL(location.href).searchParams.has('network'))return startShared(document.getElementById('game'),JSON.parse(document.getElementById('game-art').textContent));
 const root=document.getElementById('game'),art=JSON.parse(document.getElementById('game-art').textContent);let storage=null;try{storage=window.localStorage;storage.getItem('dungeons-storage-check');}catch{}
 const adapter=new LocalAdapter({storage}),sprites=createSprites(art,()=>adapter.assets),ui=createUI(root,adapter,art,sprites),controller=createController(adapter,{notify:ui.notify,onSelect:ui.setSelection,onInteract:ui.onInteract,onEscape:ui.escape,onCycle:ui.cycleTarget,blocked:ui.inputBlocked,send:ui.send});ui.setController(controller);
 window.dungeonsGame={adapter,ui,controller,sprites,art,ready:false};
 const timer=setInterval(()=>{try{adapter.tick();}catch(error){ui.notify('Simulation paused: '+error.message,'error');clearInterval(timer);console.error(error);}},200);
 const renderer=await createRenderer(ui.stage,art,sprites,{getState:()=>adapter.state,onPointer:ui.onPointer,getOverlay:ui.overlay,onStats:ui.onStats,onError:message=>ui.notify(message,'error')});ui.setRenderer(renderer);window.dungeonsGame.renderer=renderer;window.dungeonsGame.ready=true;
 if(adapter.pending&&adapter.state.network.online)await adapter.resolvePending();
 if(adapter.lastError)ui.notify(adapter.lastError,'error');window.dispatchEvent(new Event('dungeons-ready'));
 // iOS home-screen apps are suspended rather than unloaded: save whenever the game is hidden,
 // and only tear down when the page is really going away (not kept in the back-forward cache).
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')try{adapter.save();}catch{}});
 const teardown=event=>{adapter.save();if(event.persisted)return;window.removeEventListener('pagehide',teardown);clearInterval(timer);controller.dispose();ui.dispose();renderer.dispose();};
 window.addEventListener('pagehide',teardown);
}
// Installed (home-screen) play: cache the app shell when served over HTTPS. file:// skips this.
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(error=>console.warn('Offline cache unavailable',error)));
// Pinch-zooming the whole page fights the game's own controls on iOS.
document.addEventListener('gesturestart',event=>event.preventDefault());
bootstrap().catch(error=>{document.getElementById('game').innerHTML='<p style="padding:30px">Unable to start the local client. '+String(error.message).replaceAll('<','&lt;')+'</p>';console.error(error);});
