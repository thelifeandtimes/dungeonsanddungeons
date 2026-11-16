import {blocked,nextCommand,validateBytes,AssetQueue} from './core.mjs';
const $=id=>document.getElementById(id), canvas=$('world'),ctx=canvas.getContext('2d');
let snapshot=null,home='',host='',pending=null,queued=null,manifest=null,atlas=null,scenePack='',online=true;
const telemetry={commands:0,corrections:0,deviceHits:0,downloaded:0,failures:0,lastMs:0,firstShellMs:performance.now(),firstArtMs:null,firstActionableMs:null,longTasks:0,maxLongTaskMs:0,maxFeedbackFrameMs:0};
if(globalThis.PerformanceObserver?.supportedEntryTypes.includes('longtask')){new PerformanceObserver(list=>{for(const e of list.getEntries()){telemetry.longTasks++;telemetry.maxLongTaskMs=Math.max(telemetry.maxLongTaskMs,e.duration);}}).observe({entryTypes:['longtask']});}
const prefetchEnabled=new URLSearchParams(location.search).get('prefetch')!=='off';
const prefetched=new Set();
let cache=null;try{cache=await caches.open('dnd-atlas-v1');}catch{}
const saveKey=()=>`dnd-pending-v1:${home}`;
function status(message){$('status').textContent=message;}
function log(message){const p=document.createElement('div');p.textContent=message;$('log').prepend(p);while($('log').children.length>8)$('log').lastChild.remove();}
async function api(path,body,signal){const r=await fetch('/apps/dungeons'+path,{method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body),headers:{'Content-Type':'application/json'},signal});if(!r.ok)throw Error(`HTTP ${r.status}: ${await r.text()}`);return r;}
function reconcile(s){host=s.host;snapshot=s.result;online=true;if(snapshot?.active)telemetry.firstActionableMs??=performance.now();$('net').textContent=`Home ${home} → ${host} · ${s.pending?'pending':'connected'}`;$('state').textContent=JSON.stringify(s,null,2);draw();if(manifest&&snapshot?.active)loadScene();else loader.cancelExcept(new Set());}
const loader=new AssetQueue(async(key,signal)=>{
  const [publisher,pack]=key.split('|'),spec=manifest.packs[pack];
  const cacheKey=new URL(`/apps/dungeons/device-cache/${spec.sha256}`,location.origin).href;
  const hit=cache&&await cache.match(cacheKey);
  if(hit){try{const b=await validateBytes(await hit.arrayBuffer(),spec,manifest);telemetry.deviceHits++;return b;}catch{await cache.delete(cacheKey);}}
  const canceled=()=>{fetch(`/apps/dungeons/asset-cancel/${publisher}/${pack}`,{method:'POST',body:'{}',headers:{'Content-Type':'application/json'}}).catch(()=>{});};
  signal.addEventListener('abort',canceled,{once:true});
  try{
    if(signal.aborted)throw new DOMException('Canceled','AbortError');
    const r=await api(`/asset/${publisher}/${pack}/${spec.sha256}`,undefined,signal);
    const b=await validateBytes(await r.arrayBuffer(),spec,manifest);
    if(signal.aborted)throw new DOMException('Canceled','AbortError');
    const bitmap=await createImageBitmap(new Blob([b],{type:'image/png'}));
    if(bitmap.width!==manifest.width||bitmap.height!==manifest.height){bitmap.close();throw Error('Decoded atlas dimensions');}bitmap.close();
    telemetry.downloaded+=b.byteLength;
    if(cache){await cache.put(cacheKey,new Response(b));const keys=await cache.keys();for(const old of keys.slice(0,-4))await cache.delete(old);}
    return b;
  }finally{signal.removeEventListener('abort',canceled);}
});
function prefetch(pack,priority=1){
  if(!prefetchEnabled||!manifest||!host)return;
  const key=`${host}|${pack}`;
  if(prefetched.has(key))return;
  // A failed/canceled read is eligible again; queue and byte bounds still apply.
  if(prefetched.size>=32)prefetched.delete(prefetched.values().next().value);
  prefetched.add(key);
  loader.request(key,manifest.packs[pack].bytes,priority).catch(()=>prefetched.delete(key));
}
async function loadScene(){
  const pack=snapshot.zone==='outdoor'?'tiny':'64k',key=`${host}|${pack}`;
  if(scenePack!==key){scenePack=key;atlas?.close();atlas=null;loader.cancelExcept(new Set([key]));$('loading').textContent='Placeholders · fetching visible terrain first…';
    loader.request(key,manifest.packs[pack].bytes,0).then(async b=>{if(scenePack!==key)return;const decoded=await createImageBitmap(new Blob([b],{type:'image/png'}));if(scenePack!==key){decoded.close();return;}atlas?.close();atlas=decoded;telemetry.firstArtMs??=performance.now();$('loading').textContent=`${pack} atlas verified · ${telemetry.deviceHits} device cache hits`;draw();}).catch(e=>{if(scenePack===key&&e.name!=='AbortError'){telemetry.failures++;$('loading').textContent=`Placeholders · ${e.message}`;}});
  }
  if(snapshot.zone==='outdoor')prefetch('64k');
}
function sprite(id,px,py,width,anchored=false){
  const spec=manifest?.sprites[id];if(!atlas||!spec)return;
  const [sx,sy,w,h]=spec.rect,[ax,ay]=spec.anchor,scale=width/w;
  ctx.drawImage(atlas,sx,sy,w,h,px-(anchored?ax*scale:0),py-(anchored?ay*scale:0),w*scale,h*scale);
}
function draw(){
  const p=snapshot??{zone:'outdoor',x:1,y:1};const outdoor=p.zone==='outdoor',w=outdoor?12:8,h=outdoor?10:8,t=Math.min(canvas.width/w,canvas.height/h);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const wall=blocked(p.zone,x,y);ctx.fillStyle=wall?'#283638':(outdoor?'#344b44':'#39384b');ctx.fillRect(x*t+1,y*t+1,t-2,t-2);
    if(atlas&&!wall){ctx.globalAlpha=.5;sprite(outdoor?'terrain/mountain/granite':'interior/floor',x*t+1,y*t+1,t-2);ctx.globalAlpha=1;}
  }
  if(outdoor){ctx.save();ctx.strokeStyle='#9fac7f';ctx.setLineDash([5,5]);ctx.strokeRect(3*t+.5,1*t+.5,5*t,5*t);ctx.restore();for(const[x,color]of[[5,'#c9a65e'],[8,'#a88ed0']]){ctx.fillStyle=color;ctx.fillRect(x*t+9,3*t+9,t-18,t-18);}}
  else{ctx.fillStyle='#d8bf80';ctx.fillRect(t+8,t+8,t-16,t-16);}
  if(snapshot?.active){ctx.fillStyle='#d9ede1';ctx.beginPath();ctx.arc((p.x+.5)*t,(p.y+.5)*t,t*.22,0,Math.PI*2);ctx.fill();sprite('actor/sentinel/idle',(p.x+.5)*t,(p.y+.8)*t,t-24,true);}
  if(pending?.op==='move'){const d={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]}[pending.dir];if(d){ctx.strokeStyle='#edd49a';ctx.setLineDash([4,4]);ctx.strokeRect((p.x+d[0])*t+6,(p.y+d[1])*t+6,t-12,t-12);ctx.setLineDash([]);}}
  $('scene').textContent=snapshot?.active?`${host} · ${p.zone} · revision ${p.revision}`:'World preview · visit to begin';
}
async function deliver(command){
  const feedback=performance.now();requestAnimationFrame(()=>{telemetry.maxFeedbackFrameMs=Math.max(telemetry.maxFeedbackFrameMs,performance.now()-feedback);});
  pending=command;localStorage.setItem(saveKey(),JSON.stringify(command));draw();const start=performance.now();status('Pending intent · waiting for authoritative host outcome…');
  try{
    const r=await api('/command',command);
    if(r.status===202)throw Error('Host outcome still pending; reconnect will retry the same command.');
    const s=await r.json();reconcile(s);telemetry.lastMs=performance.now()-start;telemetry.commands++;
    if(!s.result?.accepted){telemetry.corrections++;status(`Corrected: ${s.result?.reason??'no outcome'}. Host revision ${s.result?.revision}.`);}else status(`${s.result.reason} · authoritative revision ${s.result.revision} · ${Math.round(telemetry.lastMs)} ms`);
    log(`${command.op}${command.dir?' '+command.dir:''} → ${s.result.reason}`);
    localStorage.removeItem(saveKey());pending=null;draw();
    if(queued){const q=queued;queued=null;await act(...q);}
  }catch(e){online=false;$('net').textContent='Outcome unresolved · saved for retry';status(e.message);log('Intent retained; no speculative movement committed.');}
}
async function act(op,dir=''){
  if(pending){queued=[op,dir];status('One next action queued. Reconnect if the current outcome is unresolved.');return;}
  if(op!=='sync'&&op!=='admit'&&!snapshot?.active){status('Enter a foreign world first.');return;}
  await deliver({host, ...nextCommand(snapshot,op,dir)});
}
async function reconnect(){
  try{const s=await(await api('/state')).json();reconcile(s);const saved=JSON.parse(localStorage.getItem(saveKey())||'null');
    if(s.pending){status('Home ship is retrying the durable pending command.');setTimeout(reconnect,1000);return;}
    if(saved){pending=null;await deliver(saved);}else{pending=null;if(snapshot?.active){await act('sync');}else{status('No active visit.');draw();}}
  }catch(e){status(`Reconnect failed: ${e.message}`);}
}
$('visit').onclick=async()=>{if(pending||snapshot?.active){status('Resolve the current command and return home first.');return;}host=$('host').value.trim();await act('sync');if(!pending){prefetch('tiny',0);await act('admit');}};
for(const b of document.querySelectorAll('[data-dir]'))b.onclick=()=>act('move',b.dataset.dir);
$('interact').onclick=()=>act('enter');$('exit').onclick=()=>act('exit');$('return').onclick=()=>act('return');$('reconnect').onclick=reconnect;
window.addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea'))return;const dir={ArrowUp:'north',ArrowDown:'south',ArrowLeft:'west',ArrowRight:'east',w:'north',s:'south',a:'west',d:'east'}[e.key];if(dir){e.preventDefault();act('move',dir);}else if(e.key==='Enter')act(snapshot?.zone==='outdoor'?'enter':'exit');});
$('load').onclick=()=>{if(!manifest||!host)return;for(const p of ['256k','1m'])loader.request(`${host}|${p}`,manifest.packs[p].bytes,2).then(()=>$('loading').textContent=`${p} optional pack verified`).catch(e=>$('loading').textContent=e.message);};
$('cancel').onclick=()=>loader.cancelExcept(new Set([scenePack]));
$('cold').onclick=async()=>{if(cache)for(const key of await cache.keys())await cache.delete(key);scenePack='';prefetched.clear();status('Device cache cleared. Ship cache remains warm.');if(snapshot?.active)loadScene();};
window.addEventListener('online',reconnect);window.addEventListener('offline',()=>{online=false;$('net').textContent='Browser offline';});document.addEventListener('visibilitychange',()=>{if(!document.hidden)reconnect();});
try{home=(await(await fetch('/~/host')).text()).trim();if(home==='~nec')$('host').value='~zod';manifest=await(await api('/manifest')).json();await reconnect();}catch(e){status(`Initialization: ${e.message}. Log into this ship and reload.`);}draw();
setInterval(async()=>{try{const m=await(await api('/assets')).json();$('metrics').textContent=JSON.stringify({...telemetry,clientQueue:loader.tasks.size,clientActive:loader.active,clientMaxActive:loader.high,clientCanceled:loader.canceled,ship:m},null,2);}catch{}},5000);
