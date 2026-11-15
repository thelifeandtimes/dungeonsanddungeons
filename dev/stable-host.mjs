#!/usr/bin/env node
// Dedicated, user-authorized ~bud simulator for phone clients in ~nec's world.
// Run as one supervised process. Private configs, cookies and status stay outside Git.
import {readFile,writeFile,rename,chmod} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {dirname,join} from 'node:path';
const [configPath,guardPath,statusPath]=process.argv.slice(2);
if(!configPath||!guardPath||!statusPath)throw Error('Usage: stable-host.mjs PRIVATE_HTTPS_CONFIG PRIVATE_GUARD_CONFIG PRIVATE_STATUS');
const config=JSON.parse(await readFile(configPath,'utf8')),guard=JSON.parse(await readFile(guardPath,'utf8'));
const settings=config.ships.bud;
if(!settings||!config.ships.nec||!settings.url.startsWith('https://'))throw Error('Expected private HTTPS configuration for bud and nec');
class StopForReview extends Error{}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let stopping=false,browser,page,routing,lastBindingCheck=0;
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{stopping=true;});
async function status(value){const tmp=statusPath+'.new';await writeFile(tmp,JSON.stringify({utc:new Date().toISOString(),hostShip:'~bud',worldShip:'~nec',...value},null,2)+'\n',{mode:0o600});await chmod(tmp,0o600);await rename(tmp,statusPath);}
async function guarded(){
 const state=JSON.parse(await readFile(guard.state_file,'utf8'));
 if(state.project_id!==guard.project_id||state.latched||state.reasons?.length||Date.now()/1000-state.timestamp>120)throw new StopForReview('Storage safeguard is stopped, triggered or stale');
 if(Date.now()-lastBindingCheck<30000)return;
 // Reuse the privately installed, tested watchdog's exact runtime binding check.
 execFileSync('/usr/bin/python3',['-c',`import json,sys
from pathlib import Path
sys.path.insert(0,str(Path(sys.argv[1]).parent))
from storage_guard import validate_config,inspect_project
c=json.loads(Path(sys.argv[1]).read_text());validate_config(c)
_,_,members=inspect_project(c)
assert all(m['State']['Running'] for m in members),'Disposable project is not running'
`,guardPath],{stdio:['ignore','ignore','pipe'],timeout:60000});
 lastBindingCheck=Date.now();
}
try{
 await guarded();
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
 // The dedicated host must advertise a numeric VPN/LAN candidate. Multicast
 // .local names are not a usable address-discovery mechanism across a tailnet.
 // This flag is confined to this browser; SDP stays on authenticated ship links.
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-features=WebRtcHideLocalIpsWithMdns','--use-fake-device-for-media-stream','--disable-dev-shm-usage','--disk-cache-size=33554432','--media-cache-size=16777216']});
 const context=await browser.newContext({viewport:{width:640,height:480}});
 // Chromium otherwise restricts data-only ICE to the default adapter. Permit
 // interface enumeration in this isolated profile, backed only by fake devices.
 // No getUserMedia call, recording or media track is used by the simulator.
 await context.grantPermissions(['microphone'],{origin:settings.url});
 for(const name of ['bud','nec']){
 const ship=config.ships[name];
 const cookies=JSON.parse(execFileSync('/usr/bin/python3',['-c',`import http.cookiejar,json,sys
j=http.cookiejar.MozillaCookieJar(sys.argv[1]);j.load(ignore_discard=True,ignore_expires=True)
print(json.dumps([{'name':c.name,'value':c.value,'url':sys.argv[2],'httpOnly':True} for c in j]))`,ship.cookies,ship.url],{encoding:'utf8'}));
 await context.addCookies(cookies);
 }
 page=await context.newPage();
 for(const name of ['bud','nec']){
  const endpoint=config.ships[name].url;
  // Verify both identities; only bud receives a live browser client.
  const response=await context.request.get(endpoint+'/~/host');
  if(!response.ok()||(await response.text()).trim()!=='~'+name)throw new StopForReview('Selected ship identity changed: '+name);
 }
 await page.goto(settings.url+'/~/host');
 routing=await page.evaluate(async()=>{
  const pc=new RTCPeerConnection({iceServers:[]});pc.createDataChannel('route-probe');
  try{
   await pc.setLocalDescription(await pc.createOffer());
   await new Promise((resolve,reject)=>{const end=setTimeout(()=>reject(Error('Private ICE route probe timed out')),15000);const done=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(end);resolve();}};pc.addEventListener('icegatheringstatechange',done);done();});
   const addresses=pc.localDescription.sdp.split('\r\n').filter(l=>l.startsWith('a=candidate:')).map(l=>l.split(' ')[4]);
   return{numericCandidates:addresses.filter(a=>!a.endsWith('.local')).length,tailnetCandidates:addresses.filter(a=>{const n=a.split('.').map(Number);return n[0]===100&&n[1]>=64&&n[1]<=127||a.startsWith('fd7a:115c:a1e0:');}).length};
  }finally{pc.close();}
 });
 if(!routing.tailnetCandidates)throw new StopForReview('Dedicated browser has no numeric tailnet ICE candidate');
 await page.goto(settings.url+'/apps/dungeons/network?world=~nec');
 await page.waitForFunction(()=>window.dungeonsNetwork?.ready,null,{timeout:90000});
 await page.evaluate(async()=>{
  const c=window.dungeonsNetwork.client;
  if(c.home.our!=='~bud')throw Error('Host browser is not bud');
  if(c.home.replica.value?.active&&c.home.host!=='~nec')throw Error('Bud already has an expedition in another world');
  if(!c.home.replica.value?.active)await c.join('~nec');
  // Simulation and control use their own timer; an unattended host needs no drawing.
  window.requestAnimationFrame=()=>0;
 });
 console.log('Dedicated bud simulator browser started for the nec world.');
 while(!stopping){
  await guarded();
  const state=await page.evaluate(()=>{
   const c=window.dungeonsNetwork.client,lease=c.home.room?.lease;
   return{hosting:!!c.simulator,paused:c.simulator?.paused||null,holder:lease?.holder||null,expires:lease?.expires||0,epoch:c.state?.epoch,ownedEpoch:c.ownedEpoch,tick:c.state?.tick,savedTick:c.simulator?.committed.tick??c.home.room?.world.tick,peers:c.links.connected(),pending:!!c.home.pending};
  });
  if(!state.hosting&&state.holder==='~bud'&&state.ownedEpoch!==null&&state.ownedEpoch!==state.epoch)throw new StopForReview('Another bud browser took over; close it before restarting the dedicated host');
  if(state.expires<=Date.now()&&!state.pending){
   await page.evaluate(async()=>{await window.dungeonsNetwork.client.reconnect();});
  }
  await status({running:true,routing,...state});
  await pause(5000);
 }
}catch(error){
 const message=error instanceof StopForReview?error.message:'Host browser failed; inspect its private service journal';
 await status({running:false,error:message});console.error(message);console.error(error.stack);
 process.exitCode=error instanceof StopForReview?78:1;
}finally{
 if(page&&!page.isClosed())await Promise.race([page.evaluate(async()=>{const c=window.dungeonsNetwork?.client;if(c?.simulator)await c.prepareHandoff();}).catch(()=>{}),pause(5000)]);
 if(browser)await browser.close();
 if(stopping)await status({running:false,stopped:true});
}
