import {readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
// Run against the disposable project with its dedicated ~bud host already running.
// Only zod/nec browser contexts are opened; two test steps restore zod's position.
const [configPath,output]=process.argv.slice(2);
if(!configPath||!output||existsSync(output))throw Error('Usage: node dev/idle-connection-browser.mjs PRIVATE_CONFIG NEW_PRIVATE_OUTPUT');
const config=JSON.parse(await readFile(configPath,'utf8'));
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-features=WebRtcHideLocalIpsWithMdns','--use-fake-device-for-media-stream','--disable-dev-shm-usage','--disk-cache-size=16777216']});
const pages={},checks=[],errors=[];const report={startedUtc:new Date().toISOString(),boundary:'Three existing disposable ships on one machine, private HTTPS, real Ames and WebRTC; no phone suspension or performance claim.',checks,errors};
const check=(name,ok)=>{assert.ok(ok,name);checks.push({name,passed:true});console.log('PASS',name);};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const evaluate=(ship,fn,arg)=>pages[ship].evaluate(fn,arg);
try{
 for(const ship of ['zod','nec']){
  const settings=config.ships[ship],context=await browser.newContext({viewport:{width:640,height:480}});
  await context.grantPermissions(['microphone'],{origin:settings.url});
  const cookies=JSON.parse(execFileSync('python3',['-c',`import http.cookiejar,json,sys
j=http.cookiejar.MozillaCookieJar(sys.argv[1]);j.load(ignore_discard=True,ignore_expires=True)
print(json.dumps([{'name':c.name,'value':c.value,'url':sys.argv[2],'httpOnly':True} for c in j]))`,settings.cookies,settings.url],{encoding:'utf8'}));
  await context.addCookies(cookies);const page=pages[ship]=await context.newPage();page.on('pageerror',e=>errors.push(ship+': '+e.message));
  await page.goto(settings.url+'/apps/dungeons/network?world=~nec');await page.waitForFunction(()=>window.dungeonsNetwork?.ready,null,{timeout:60000});
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
  await page.waitForFunction(()=>window.dungeonsNetwork.client.links.connected().includes('~bud')&&!window.dungeonsNetwork.client.awaitingSnapshot,null,{timeout:60000});
  const initial=await page.evaluate(()=>{const c=window.dungeonsNetwork.client;return{map:c.state.map,version:c.state.version,epoch:c.state.epoch,actor:c.state.players[c.home.our],connection:c.links.peers.get('~bud').connection,requests:c.gateway.metrics.requests};});
  check(ship+' connects to reserved bud with map/protocol 2',initial.map===2&&initial.version===2);report[ship]={initial};
 }
 console.log('Observing both idle clients for 70 seconds, beyond two lease periods.');
 for(let i=0;i<7;i++){
  await pause(10000);
  for(const ship of ['zod','nec']){
   const s=await evaluate(ship,()=>{const c=window.dungeonsNetwork.client;return{connected:c.links.connected(),expires:c.home.room.lease.expires,epoch:c.state.epoch,connection:c.links.peers.get('~bud')?.connection,hosting:!!c.simulator,error:c.lastError};});
   assert.ok(s.connected.includes('~bud'));assert.equal(s.epoch,report[ship].initial.epoch);assert.equal(s.connection,report[ship].initial.connection);assert.equal(s.hosting,false);assert.ok(s.expires>Date.now());
  }
  console.log('Idle connection healthy at',10*(i+1),'seconds');
 }
 check('both idle clients retain their authenticated RTC channels across lease renewals',true);
 for(const ship of ['zod','nec'])report[ship].afterIdle=await evaluate(ship,()=>{const c=window.dungeonsNetwork.client;return{requests:c.gateway.metrics.requests,leaseRemaining:c.home.room.lease.expires-Date.now(),failures:c.metrics.failures};});
 // Real one-metre movement and return, without changing the user's saved place.
 const before=await evaluate('zod',()=>{const c=window.dungeonsNetwork.client;return c.state.players[c.home.our];});
 let outward;
 for(const dir of ['east','south','west','north']){
  const r=await evaluate('zod',dir=>window.dungeonsNetwork.client.send('move',dir),dir);
  if(r.accepted){outward=dir;break;}assert.ok(['occupied','collision'].includes(r.reason));
 }
 assert.ok(outward,'At least one free neighbour');
 const moved=await evaluate('zod',()=>{const c=window.dungeonsNetwork.client;return c.state.players[c.home.our];});
 check('one live input advances exactly one fine-grid cell',Math.abs(moved.x-before.x)+Math.abs(moved.y-before.y)===1);
 const opposite={east:'west',west:'east',north:'south',south:'north'};
 const back=await evaluate('zod',dir=>window.dungeonsNetwork.client.send('move',dir),opposite[outward]);check('test movement restores original location',back.accepted);
 const seq=await evaluate('zod',()=>{const c=window.dungeonsNetwork.client;return c.state.players[c.home.our].seq;});
 await pages.zod.waitForFunction(seq=>window.dungeonsNetwork.client.home.replica.value.seq>=seq,seq,{timeout:60000});
 check('fine-grid movement checkpoints to Urbit and returns to the home replica',true);
 const old=await evaluate('zod',()=>{const c=window.dungeonsNetwork.client,p=c.links.peers.get('~bud');p.channel.close();return p.connection;});
 await pages.zod.waitForFunction(old=>{const c=window.dungeonsNetwork.client,p=c.links.peers.get('~bud');return p?.ready&&p.connection!==old&&!c.awaitingSnapshot;},old,{timeout:45000});
 check('a closed native data channel reconnects automatically without movement or reload',true);
 const result=await evaluate('zod',async()=>{const r=await fetch('/apps/dungeons/hybrid/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:1})});return r.status;});
 check('obsolete client commands are rejected before creating durable work',result===426);
 const after=await evaluate('zod',()=>{const c=window.dungeonsNetwork.client;return c.home.replica.value;});
 check('saved player position retained after reconnect',after.x===before.x&&after.y===before.y&&after.zone===before.zone);
 check('no browser runtime errors',errors.length===0);report.passed=true;
}catch(error){report.passed=false;report.error=error.stack;console.error(error);process.exitCode=1;}
finally{await browser.close();report.finishedUtc=new Date().toISOString();await writeFile(output,JSON.stringify(report,null,2)+'\n',{mode:0o600});}
