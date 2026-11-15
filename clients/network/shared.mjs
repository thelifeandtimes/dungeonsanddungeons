import {doorAt} from './rules.mjs';
import {NetworkClient} from './client.mjs';
import {NetworkArt} from './assets.mjs';
import {connectionSettings,worldFromSearch,playtestReport} from './playtest.mjs';
import {createRenderer,CAMERA_YAW} from '../game/renderer.mjs';
import {makeView,project,worldPoint,gridPoint,route,doors,ZONES} from './presentation.mjs';

const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function startShared(root,environment){
 root.innerHTML=`<div class="shell shared-shell">
  <section id="stage" class="world" aria-label="Shared game world">
   <div id="loading" class="loading"><span class="loader"></span>Preparing the Hearth…</div>
   <div id="player-labels" class="shared-player-labels" aria-hidden="true"></div>
   <div class="hud hud-tl"><div class="session-summary"><strong class="shared-title">The Hearth · together</strong><small id="identity"></small><div id="connection" class="shared-status" role="status">Connecting to your ship…</div></div><p id="notice" role="status"></p></div>
   <div class="hud hud-tr"><div class="place-card"><strong id="map-name">Fortress grounds</strong><small id="world-name">Shared exploration</small></div><button id="overview" class="minimap-button" aria-label="Show whole room" aria-pressed="false" title="Show whole room"><canvas id="minimap" class="minimap" width="176" height="176" aria-hidden="true"></canvas></button><div class="zoom"><button id="zoom-out" aria-label="Zoom out">−</button><button id="zoom-in" aria-label="Zoom in">+</button></div></div>
   <button id="session-menu" class="tray-handle menu-handle" aria-label="Session menu" aria-controls="drawer" aria-expanded="false">☰</button>
   <div class="hud hud-bl"><div id="stick" class="stick" role="application" aria-label="Movement stick. Drag to walk."><span class="stick-knob"></span></div><button id="controls" class="tray-handle" aria-label="Controls">?</button></div>
   <div class="hud hud-br"><button id="context-action" class="hub" disabled><i class="hub-ring" aria-hidden="true"></i><b aria-hidden="true">↥</b><strong id="context-verb">Explore</strong><span id="context-target">Walk to a door</span><small>E / Space</small></button></div>
   <div id="lobby" class="shared-lobby" hidden><span class="eyebrow">Three ships · one world</span><h1>A place to meet.</h1><p>Explore the grounds, the keep and the old dungeon with other travelers. Your ship keeps your saved position.</p><button id="open-join" class="primary">Choose a world</button></div>
  </section>
  <aside id="drawer" class="drawer" aria-labelledby="panel-title" hidden><header class="drawer-head"><div><span class="eyebrow">Shared exploration</span><h2 id="panel-title" tabindex="-1">Your session</h2></div><button id="close-panel" class="icon-button close" aria-label="Close panel">✕</button></header>
   <div class="drawer-body">
    <form id="join-form"><label>World ship<input id="world-host" placeholder="~nec" pattern="~[a-z-]+" required autocomplete="off" spellcheck="false"></label><button id="join" class="primary" type="submit">Enter world</button></form>
    <p class="shared-caption">Each player opens the game on their own ship, then enters the same world ship here.</p>
    <div class="button-row"><button id="claim">Host simulation</button><button id="sync">Reconnect</button><button id="return">Return home</button></div>
    <h3>Explore</h3><div id="destinations" class="shared-destinations"></div><h3>Travelers</h3><ul id="roster" class="shared-roster"></ul>
    <details id="controls-detail"><summary>How to play</summary><p class="shared-help">WASD or arrow keys move. Drag the left stick on a phone. Tap the ground to walk there; tap a door to select it, then tap again or press the action button to walk over and enter. E / Space uses a door. Tap the small map (or press M) to switch between following your traveler and the whole room. Escape stops walking, clears a selection, or closes this panel.</p><div class="shared-dpad"><button data-dir="north" aria-label="Move north">↑</button><button data-dir="west" aria-label="Move west">←</button><button data-dir="south" aria-label="Move south">↓</button><button data-dir="east" aria-label="Move east">→</button></div><div class="button-row"><button id="enter">Enter room</button><button id="exit">Exit room</button></div></details>
    <details id="handoff-detail"><summary>Host handoff</summary><p>Leave the world ship running. The current browser host pauses and saves; an admitted successor clicks Ready; the host then transfers simulation.</p><div class="button-row"><button id="prepare">Pause and save</button><button id="ready">Ready to take over</button></div><label>Successor ship<select id="successor"><option value="">Choose a traveler</option></select></label><button id="handoff">Transfer simulator</button><p id="handoff-status" role="status"></p></details>
    <details><summary>Connection and saved state</summary><p>Live movement is provisional until the world ship saves it. Your home ship receives a separate saved replica. Losing the hosting browser can roll back unsaved steps.</p><label>Connection mode<select id="ice-mode"><option value="local">Local / private network</option><option value="stun">Public STUN</option></select></label><button id="apply-ice">Apply and reload</button><button id="download-report">Download playtest report</button><pre id="diagnostics" class="shared-diagnostics"></pre></details>
    <p class="shared-caption">This shared playtest supports exploration and room travel. Combat, items, building and puzzles remain in the local prototype.</p>
   </div>
  </aside>
 </div>`;
 const el=id=>root.querySelector('#'+id),stage=el('stage'),view=makeView(),settings=connectionSettings(location.search);
 const client=new NetworkClient({rtc:settings.rtc}),art=new NetworkArt();
 let renderer,stopped=false,selected=null,destination=null,walking=0,held=null,inputBusy=false,drawer=false,artRevision=0,publisher=null,lastRoster='',lastZone='',lastContext='',lastMap='',busy=false;
 const self=()=>client.state?.players[client.home?.our];
 const notice=message=>{el('notice').textContent=message;};
 const cancel=()=>{walking++;destination=null;held=null;};
 const openPanel=value=>{drawer=value;root.classList.toggle('drawer-open',value);el('drawer').hidden=!value;el('session-menu').setAttribute('aria-expanded',String(value));if(value)el('panel-title').focus({preventScroll:true});else el('session-menu').focus({preventScroll:true});};
 const action=fn=>async()=>{try{return await fn();}catch(error){notice(error.message);return null;}};
 async function send(op,dir=''){
  const result=await client.send(op,dir);
  if(!result.accepted){if(result.reason!=='input-pending')notice(({collision:'There is no path through that spot.',occupied:'Another traveler is standing there.',reconnecting:'The host paused. Resuming from the saved world…','simulator-disconnected':'Reconnecting to the host… Use Session → Reconnect if this continues.'})[result.reason]||result.reason);}
  else notice(op==='return'?'Returning home; waiting for the saved receipt…':'');
  return result;
 }
 async function walkTo(target,op=null){
  cancel();const token=walking,a=self(),others=Object.entries(client.state?.players||{}).filter(([who])=>who!==client.home.our).map(([,p])=>p),path=route(a,target,others),epoch=client.state?.epoch,zone=a?.zone;
  if(!path){notice('There is no path to that spot.');return false;}
  destination=worldPoint(zone,target.x,target.y);
  for(const dir of path){
   if(stopped||token!==walking||client.state?.epoch!==epoch||self()?.zone!==zone){destination=null;return false;}
   const result=await send('move',dir);if(!result.accepted){destination=null;return false;}await sleep(30);
  }
  destination=null;
  if(op&&token===walking&&self()?.zone===zone)return (await send(op)).accepted;
  return true;
 }
 function selectedDoor(){const a=self();return a&&doors(a.zone).find(d=>d.id===selected?.id);}
 function nearbyDoor(){return doorAt(self());}
 async function interact(){const d=selectedDoor()||nearbyDoor();if(d)return nearbyDoor()?.id===d.id?send(d.op):walkTo({x:d.x,y:d.y},d.op);notice('Walk to the keep or dungeon entrance, then use the action button.');}
 function onPointer(event){
  if(event.type!=='tap'||!self()?.active)return;
  if(event.pick?.kind==='object'){
   if(selected?.id===event.pick.id){action(interact)();return;}
   selected=event.pick;renderer.setSelection(selected);update();return;
  }
  if(event.pick?.kind==='actor'){selected=event.pick;renderer.setSelection(selected);notice(view.actors[selected.id]?.name||'Traveler');update();return;}
  selected=null;renderer.setSelection(null);if(event.ground)action(()=>walkTo(gridPoint(self().zone,event.ground.x,event.ground.z)))();update();
 }
 function update(){
  if(stopped)return;const h=client.home,a=self(),active=!!a?.active,context=(h?.host||'')+'/'+(client.state?.epoch??'');
  if(context!==lastContext||a?.zone!==lastZone){cancel();selected=null;renderer?.setSelection(null);lastContext=context;lastZone=a?.zone;}
  project(view,client,artRevision);el('identity').textContent=h?.our||'Connecting to your ship…';
  el('lobby').hidden=active||!h;el('map-name').textContent=ZONES[a?.zone||'outdoor'].name;el('world-name').textContent=h?.host?"World of "+h.host:'Shared exploration';
  const committed=client.simulator?.committed.tick??client.committedTick??h?.room?.world?.tick??0,tick=client.state?.tick??0;
  const saved=active&&h?.replica?.value?.seq>=a.seq,connected=!!client.simulator||client.links.connected().includes(h?.room?.lease?.holder);
  const expired=active&&(!h?.room?.lease||h.room.lease.expires<=Date.now());
  const paused=client.updateRequired?'Client updated · reload this tab':client.reconnecting||(!client.simulator&&client.awaitingSnapshot)?'Reconnecting to the saved world…':expired?'Refreshing the host connection…':client.simulator?.paused||(!connected&&active?'Connecting to host':'');
  el('connection').dataset.state=paused?'paused':saved?'saved':'live';
  el('connection').textContent=!h?'Connecting to your ship…':!active?'Choose a shared world':paused?paused==='handoff'?'Paused · ready for handoff':paused:`${client.simulator?'Hosting':'Connected'} · ${saved?'Saved to your ship':tick<=committed?'Saved to world · syncing home':'Saving movement…'}`;
  const map=view.maps[a?.zone||'outdoor'],mini=el('minimap'),ctx=mini.getContext('2d'),scale=128/Math.max(map.shared.width,map.shared.height),ox=(176-map.shared.width*scale)/2,oy=(176-map.shared.height*scale)/2;
  ctx.fillStyle='#192728';ctx.fillRect(0,0,176,176);
  for(const t of map.shared.tiles){ctx.fillStyle=t.blocked?'#738073':'#303e38';ctx.fillRect(ox+t.gx*scale,oy+t.gy*scale,scale-1,scale-1);}
  for(const door of doors(a?.zone||'outdoor')){ctx.fillStyle='#dfbd7e';ctx.fillRect(ox+(door.x+.2)*scale,oy+(door.y+.2)*scale,scale*.6,scale*.6);}
  for(const [ship,p] of Object.entries(client.state?.players||{}))if(p.active&&p.zone===(a?.zone||'outdoor')){ctx.fillStyle=ship===h?.our?'#ffe3a0':'#9bc3ce';ctx.beginPath();ctx.arc(ox+(p.x+.5)*scale,oy+(p.y+.5)*scale,ship===h?.our?4.5:3.5,0,Math.PI*2);ctx.fill();}
  if(lastMap!==map.id){lastMap=map.id;el('destinations').innerHTML=doors(map.id).map(door=>`<button data-door="${door.id}">${esc(door.name)}<small>Walk to the entrance</small></button>`).join('');}
  const d=selectedDoor()||nearbyDoor();el('context-action').disabled=!active||!d;el('context-verb').textContent=d?(d.op==='exit'?'Exit':'Enter'):'Explore';el('context-target').textContent=d?.name||'Walk to a door';
  el('join').disabled=busy;el('claim').disabled=busy||!active||!!client.simulator;el('return').disabled=!active;el('prepare').disabled=!client.simulator;el('ready').disabled=!active||!!client.simulator;el('handoff').disabled=!client.simulator||!client.transferring;
  const people=Object.entries(client.state?.players||{}).filter(([,p])=>p.active),signature=JSON.stringify([people.map(([ship,p])=>[ship,p.zone]),h?.room?.lease?.holder]);
  if(signature!==lastRoster){lastRoster=signature;el('roster').innerHTML=people.map(([ship,p])=>`<li>${esc(ship)}${ship===h?.our?' · you':''}<small>${esc(ZONES[p.zone].name)}${ship===h?.room?.lease?.holder?' · hosting':''}</small></li>`).join('')||'<li>No travelers have joined.</li>';const previous=el('successor').value;el('successor').innerHTML='<option value="">Choose a traveler</option>'+people.filter(([ship])=>ship!==h?.our).map(([ship])=>`<option>${esc(ship)}</option>`).join('');el('successor').value=previous;}
  el('diagnostics').textContent=JSON.stringify({epoch:client.state?.epoch,liveTick:tick,worldSavedTick:committed,homeRevision:h?.replica?.revision,hosting:!!client.simulator,peers:client.links.connected(),unsavedTicks:Math.max(0,tick-committed),artLoaded:!!art.sheet(),error:client.lastError||client.gateway.lastError||null},null,2);
  const desired=h?.host===h?.our?people.find(([ship])=>ship!==h.our)?.[0]||h.our:h?.host;
  if(desired&&desired!==publisher&&art.manifest){publisher=desired;art.focus(desired).then(()=>{artRevision++;update();}).catch(e=>notice('Character art is unavailable; using placeholders. '+e.message));}
 }
 const placeholder=document.createElement('canvas');placeholder.width=48;placeholder.height=384;
 for(let y=0;y<8;y++){const ctx=placeholder.getContext('2d');ctx.fillStyle='#ead394';ctx.fillRect(18,y*48+16,12,26);}
 const placeholderSheet={image:placeholder,cell:48,anchor:[24,42],heightPx:26,frames:1,fps:1,loop:true};
 const sprites={sheet:async(_,clip)=>art.sheet(clip)||placeholderSheet,equipment:()=>({}),draw:art.drawSprite,stats:()=>({verifiedAtlases:art.cache.size,pending:art.loading.size})};
 window.dungeonsNetwork={client,art,view,ready:false};window.dungeonsShared={view,walkTo,send,interact,cancel,get selected(){return selected;},get destination(){return destination;},ready:false};
 client.subscribe(update);
 el('session-menu').onclick=()=>openPanel(!drawer);el('close-panel').onclick=()=>openPanel(false);el('open-join').onclick=()=>{openPanel(true);el('world-host').focus();};el('controls').onclick=()=>{openPanel(true);el('controls-detail').open=true;};
 el('join-form').onsubmit=event=>{event.preventDefault();if(busy)return;action(async()=>{busy=true;cancel();update();try{const result=await client.join(el('world-host').value.trim());if(!result.ok)throw Error(result.reason);if(!client.simulator&&(!client.home.room.lease||client.home.room.lease.expires<=Date.now())){const claimed=await client.claim();if(!claimed.ok)throw Error(claimed.reason);}notice('');openPanel(false);}finally{busy=false;update();}})();};
 el('claim').onclick=action(async()=>{const result=await client.claim();if(!result.ok)throw Error(result.reason);notice('You are hosting the shared simulation.');});el('sync').onclick=action(async()=>{cancel();await client.reconnect({force:true});notice('Saved session restored; connecting to the host.');});
 for(const op of['enter','exit','return'])el(op).onclick=action(async()=>{cancel();return send(op);});
 for(const b of root.querySelectorAll('[data-dir]'))b.onclick=action(async()=>{cancel();return send('move',b.dataset.dir);});
 el('context-action').onclick=action(interact);
 el('destinations').onclick=event=>{const button=event.target.closest('[data-door]'),d=button&&doors(self()?.zone||'outdoor').find(d=>d.id===button.dataset.door);if(!d||!self()?.active)return;selected={kind:'object',id:d.id};renderer.setSelection(selected);openPanel(false);action(()=>walkTo({x:d.x,y:d.y}))();};
 const toggleOverview=()=>{view.settings.overview=!view.settings.overview;el('overview').setAttribute('aria-pressed',String(view.settings.overview));el('overview').setAttribute('aria-label',view.settings.overview?'Follow your traveler':'Show whole room');el('overview').title=view.settings.overview?'Follow your traveler':'Show whole room';};
 el('overview').onclick=toggleOverview;
 el('prepare').onclick=action(async()=>{cancel();const at=await client.prepareHandoff();el('handoff-status').textContent='Saved through tick '+at.tick+'. Your successor can click Ready.';});
 el('ready').onclick=action(async()=>{cancel();const result=await client.ready();if(!result.ok)throw Error(result.reason);el('handoff-status').textContent='Ready. The current host can transfer simulation to you.';});
 el('handoff').onclick=action(async()=>{const successor=el('successor').value;if(!successor)throw Error('Choose a successor first.');await client.handoff(successor);el('handoff-status').textContent='Simulation transferred to '+successor+'.';});
 el('ice-mode').value=settings.mode;el('apply-ice').onclick=()=>{const url=new URL(location.href);url.searchParams.set('ice',el('ice-mode').value);location.assign(url);};
 el('download-report').onclick=action(async()=>{const report=playtestReport(client,await client.links.stats(),art,settings.mode),url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='dungeons-shared-playtest.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);});
 el('zoom-in').onclick=()=>{view.settings.zoom=Math.min(1.8,view.settings.zoom+.15);};el('zoom-out').onclick=()=>{view.settings.zoom=Math.max(.65,view.settings.zoom-.15);};
 const stopInput=()=>{cancel();stickId=null;el('stick').classList.remove('active');el('stick').querySelector('.stick-knob').style.transform='';};
 const editable=target=>target?.matches('input,select,textarea');
 const keydown=event=>{
  if(event.key==='Escape'){event.preventDefault();if(destination||held)cancel();else if(selected){selected=null;renderer?.setSelection(null);update();}else openPanel(false);return;}
  if(editable(event.target))return;
  if(event.key==='m'&&!event.repeat){event.preventDefault();toggleOverview();return;}
  const dir={w:'north',ArrowUp:'north',s:'south',ArrowDown:'south',a:'west',ArrowLeft:'west',d:'east',ArrowRight:'east'}[event.key];
  if(dir){event.preventDefault();if(!event.repeat){cancel();held=dir;}return;}
  if(['e',' ','Enter'].includes(event.key)&&!event.target?.matches('button')){event.preventDefault();if(!event.repeat)action(interact)();}
 };
 const keyup=event=>{if(['w','s','a','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key))held=null;};
 window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',stopInput);
 const stick=el('stick'),knob=stick.querySelector('.stick-knob');let stickId=null;
 const stickMove=event=>{const r=stick.getBoundingClientRect(),radius=r.width/2,dx=(event.clientX-r.left-radius)/radius,dy=(event.clientY-r.top-radius)/radius,len=Math.hypot(dx,dy),scale=1/Math.max(1,len);knob.style.transform=`translate(${dx*scale*radius*.6}px,${dy*scale*radius*.6}px)`;const x=dx*Math.cos(CAMERA_YAW)+dy*Math.sin(CAMERA_YAW),z=-dx*Math.sin(CAMERA_YAW)+dy*Math.cos(CAMERA_YAW);held=len<.23?null:Math.abs(x)>Math.abs(z)?x>0?'east':'west':z>0?'south':'north';};
 stick.onpointerdown=event=>{event.preventDefault();cancel();stickId=event.pointerId;stick.setPointerCapture(stickId);stick.classList.add('active');stickMove(event);};stick.onpointermove=event=>{if(event.pointerId===stickId)stickMove(event);};for(const name of['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(name,event=>{if(event.pointerId===stickId)stopInput();});
 const inputTimer=setInterval(()=>{if(!held||inputBusy||stopped||!self()?.active)return;inputBusy=true;send('move',held).catch(e=>notice(e.message)).finally(()=>{inputBusy=false;});},80);
 const labelNodes=new Map();
 function labels(){
  if(!renderer)return;const visible=Object.values(view.actors).filter(a=>a.alive&&a.position.map===view.actors.hero.position.map),ids=new Set(visible.map(a=>a.id)),rect=stage.getBoundingClientRect();
  for(const [id,node] of labelNodes)if(!ids.has(id)){node.remove();labelNodes.delete(id);}
  for(const a of visible){let node=labelNodes.get(a.id);if(!node){node=document.createElement('span');node.className=a.id==='hero'?'self':'';node.textContent=a.name+(a.id==='hero'?' · you':'');el('player-labels').append(node);labelNodes.set(a.id,node);}const position=renderer.actorPosition?.(a.id)||a.position,p=renderer.screenPoint(position.x,position.z);node.style.transform=`translate3d(${p.x-rect.left}px,${p.y-rect.top+22}px,0) translate(-50%,-100%)`;}
 }
 renderer=await createRenderer(stage,environment,sprites,{getState:()=>view,onPointer,onFrame:labels,getOverlay:()=>({destination}),onStats:stats=>{window.dungeonsShared.renderStats=stats;},onError:notice});window.dungeonsShared.renderer=renderer;el('loading').hidden=true;
 await art.init().catch(e=>notice('Character art is unavailable; using placeholders. '+e.message));
 try{await client.start();el('world-host').value=worldFromSearch(location.search)||(client.home.session?client.home.host:client.home.our);update();window.dungeonsNetwork.ready=window.dungeonsShared.ready=true;}
 catch(error){notice('Unable to connect to your home ship. Open this page from the authenticated ship app. '+error.message);el('lobby').hidden=false;}
 const visibility=()=>{if(document.hidden)stopInput();else if(!stopped)action(()=>client.reconnect())();};document.addEventListener('visibilitychange',visibility);window.addEventListener('online',visibility);
 const dispose=()=>{if(stopped)return;stopped=true;cancel();clearInterval(inputTimer);client.close();art.close();renderer.dispose();window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',stopInput);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('online',visibility);};
 window.addEventListener('pagehide',dispose,{once:true});window.addEventListener('pageshow',event=>{if(event.persisted&&stopped)location.reload();});window.dungeonsShared.dispose=dispose;
 return client;
}
