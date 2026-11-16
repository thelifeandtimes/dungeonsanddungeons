#!/usr/bin/env node
import {route} from '../clients/network/presentation.mjs';
// Real browser + three real project ships. No mocked RTC or Urbit transport.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {dirname} from 'node:path';
import assert from 'node:assert/strict';
const [configPath,output,countArg='40',cadenceArg='20',clientMode='lab']=process.argv.slice(2);
if(!['lab','shared'].includes(clientMode))throw Error('Client mode must be lab or shared');
if(!configPath||!output)throw Error('Usage: PLAYWRIGHT_MODULE=... node dev/hybrid-browser.mjs PRIVATE_CONFIG OUTPUT.json [SAMPLES] [CHECKPOINT_TICKS]');
if(existsSync(output))throw Error('Refusing to overwrite evidence');
if(!Number.isInteger(+countArg)||+countArg<40||+countArg%2||![20,40].includes(+cadenceArg))throw Error('Use an even sample count >=40 and checkpoint interval 20 or 40 ticks');
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const config=JSON.parse(await readFile(configPath,'utf8')),checks=[],errors=[],requests={},pages={},contexts={};
const report={startedUtc:new Date().toISOString(),boundary:'three same-host fakes, Chromium browser contexts, actual Ames control/checkpoints and RTCDataChannels for live movement',checks,errors,samples:Number(countArg),checkpointTicks:Number(cadenceArg),ships:['zod','nec','bud']};
report.source=JSON.parse(execFileSync('python3',['-c',`import hashlib,json,pathlib,sys
sys.path.insert(0,'dev')
from ship import selected
from deploy import find_instance
code=pathlib.Path('code');version=json.loads((code/'version.json').read_text())
for name in ['zod','nec','bud']:
 s,_=selected(sys.argv[1],name);inst=find_instance(s)
 assert s.json('/grubbery/api/peek'+inst.rsplit('/data/',1)[0]+'/code/version.json')==version,'deployed version mismatch'
h=hashlib.sha256()
for f in sorted(code.rglob('*')):
 if f.is_file():h.update(str(f.relative_to(code)).encode()+b'\\0'+f.read_bytes())
print(json.dumps(dict(appVersion=version,sourceSha256=h.hexdigest())))`,configPath],{encoding:'utf8'}));

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const check=(name,value)=>{assert(value,name);checks.push({name,passed:true});console.log('PASS',name);};
const evaluate=(ship,fn,arg)=>pages[ship].evaluate(fn,arg);
async function open(ship){
 const settings=config.ships[ship],context=await browser.newContext({viewport:{width:1100,height:800}});contexts[ship]=context;
 const cookies=JSON.parse(execFileSync('python3',['-c',`import http.cookiejar,json,sys
jar=http.cookiejar.MozillaCookieJar(sys.argv[1]);jar.load(ignore_discard=True,ignore_expires=True)
print(json.dumps([{'name':c.name,'value':c.value,'url':sys.argv[2],'httpOnly':True} for c in jar]))`,settings.cookies,settings.url],{encoding:'utf8'}));
 await context.addCookies(cookies);const page=await context.newPage();pages[ship]=page;requests[ship]=[];
 page.on('pageerror',e=>errors.push({ship,message:e.message}));page.on('console',m=>{if(m.type()==='error')errors.push({ship,message:m.text(),location:m.location()});});page.on('request',req=>{const u=new URL(req.url());if(['http:','https:'].includes(u.protocol))requests[ship].push({path:u.pathname,foreign:u.origin!==new URL(settings.url).origin,rendererModule:u.href.startsWith('https://cdn.jsdelivr.net/npm/three@0.180.0/')});});
 await page.goto(settings.url+'/apps/dungeons/'+(clientMode==='shared'?'play':'network'));try{await page.waitForFunction(()=>window.dungeonsNetwork?.ready,{},{timeout:60000});}catch(error){console.log('Page initialization:',await page.locator('body').innerText());throw error;}await page.evaluate(ticks=>{window.dungeonsNetwork.client.checkpointTicks=ticks;},Number(cadenceArg));return page;
}
const call=(ship,method,arg)=>evaluate(ship,async({method,arg})=>window.dungeonsNetwork.client[method](arg),{method,arg});
const until=(ship,fn,timeout=60000)=>pages[ship].waitForFunction(fn,{},{timeout});
const view=ship=>evaluate(ship,()=>({home:window.dungeonsNetwork.client.home,state:window.dungeonsNetwork.client.state,hosting:!!window.dungeonsNetwork.client.simulator,connected:window.dungeonsNetwork.client.links.connected(),error:window.dungeonsNetwork.client.lastError,metrics:window.dungeonsNetwork.client.metrics}));
async function walk(ship,x,y){
 const v=await view(ship),path=route(v.state.players['~'+ship],{x,y},Object.entries(v.state.players).filter(([who])=>who!=='~'+ship).map(([,a])=>a));
 assert.ok(path,'fixture destination must have a path');
 for(const dir of path)assert((await evaluate(ship,d=>window.dungeonsNetwork.client.send('move',d),dir)).accepted,'fixture walk rejected');
}
try{
 // Establish the intended visitor host before opening a participant whose
 // saved admission may legitimately resume a previous simulator lease.
 await open('bud');
 check('owner browser absent',!pages.nec);
 async function admit(ship){
  let result;try{result=await call(ship,'join','~nec');}catch(error){if(!error.message.includes('lease-active'))throw error;const remaining=(await view(ship)).home.room.lease.expires-Date.now();await new Promise(r=>setTimeout(r,Math.max(0,Math.min(31000,remaining+300))));result=await call(ship,'join','~nec');}
  check(ship+' admitted to foreign world',result.ok);
 }
 await admit('bud');

 let current=await view('bud');
 if(!current.hosting&&current.home.room.lease?.expires>Date.now())await new Promise(r=>setTimeout(r,Math.min(31000,current.home.room.lease.expires-Date.now()+300)));
 const lease=current.hosting?{ok:true}:await call('bud','claim');check('visitor receives simulator lease',lease.ok);
 await open('zod');await admit('zod');
 await until('zod',()=>window.dungeonsNetwork.client.links.connected().includes('~bud'));
 await until('bud',()=>window.dungeonsNetwork.client.links.connected().includes('~zod'));
 check('authenticated live data channel established',true);
 if((await view('zod')).state.players['~zod'].zone!=='outdoor'){await walk('zod',4,4);assert((await evaluate('zod',()=>window.dungeonsNetwork.client.send('exit'))).accepted);}
 await walk('zod',2,4);
 const start=(await view('zod')).state.players['~zod'];
 const collision=await evaluate('zod',()=>window.dungeonsNetwork.client.send('move','west'));check('live collision refused',!collision.accepted&&collision.reason==='collision');
 for(let i=0;i<Number(countArg);i++){
  const result=await evaluate('zod',dir=>window.dungeonsNetwork.client.send('move',dir),i%2?'west':'east');assert(result.accepted,'trial move rejected: '+result.reason);
  await new Promise(r=>setTimeout(r,50));
 }
 const after=(await view('zod')).state.players['~zod'];check('live movement preserves expected position',after.x===start.x&&after.y===start.y);
 await until('bud',()=>window.dungeonsNetwork.client.metrics.commits.length>=2);
 const homeWaitStarted=performance.now();
 await pages.zod.waitForFunction(seq=>window.dungeonsNetwork.client.home.replica.value?.seq>=seq,after.seq,{timeout:60000});
 report.finalMoveToHomeReplicaObservedMs=performance.now()-homeWaitStarted;
 report.finalInputToHomeReplicaObservedMs=await evaluate('zod',()=>performance.now()-window.dungeonsNetwork.client.metrics.live.at(-1).started); // Starts after trial loop, a lower bound from the last input.
 check('Ames checkpoints and home replication progressed during live movement',true);
 report.visitorHosting=await evaluate('bud',async()=>({metrics:window.dungeonsNetwork.client.metrics,rtc:await window.dungeonsNetwork.client.links.stats()}));
 report.visitor=await evaluate('zod',async()=>({metrics:window.dungeonsNetwork.client.metrics,rtc:await window.dungeonsNetwork.client.links.stats()}));
 await walk('zod',25,10);
 check('fortress grounds retain outdoor mode',(await view('zod')).state.players['~zod'].zone==='outdoor');
 assert((await evaluate('zod',()=>window.dungeonsNetwork.client.send('enter'))).accepted);
 check('dungeon door changes to shared interior mode',(await view('zod')).state.players['~zod'].zone==='dungeon');
 for(const dir of ['south','north'])assert((await evaluate('zod',d=>window.dungeonsNetwork.client.send('move',d),dir)).accepted);
 assert((await evaluate('zod',()=>window.dungeonsNetwork.client.send('exit'))).accepted);
 await walk('zod',2,4);
 check('interior exploration returns to the same outdoor world',(await view('zod')).state.players['~zod'].zone==='outdoor');
 await open('nec');const owner=await call('nec','join','~nec');check('returning owner admitted without stealing lease',owner.ok);
 await until('nec',()=>window.dungeonsNetwork.client.links.connected().includes('~bud'));
 check('owner initially joins as participant',(await view('nec')).hosting===false);
 for(let i=0;i<20;i++){const result=await evaluate('zod',dir=>window.dungeonsNetwork.client.send('move',dir),i%2?'west':'east');assert(result.accepted,'three-participant move rejected: '+result.reason);await new Promise(r=>setTimeout(r,50));}
 await until('zod',()=>window.dungeonsNetwork.client.metrics.fanout.filter(r=>r.participants===3).length>=20);
 report.threeParticipants=await evaluate('zod',()=>({live:window.dungeonsNetwork.client.metrics.live.slice(-20),fanout:window.dungeonsNetwork.client.metrics.fanout.filter(r=>r.participants===3)}));
 check('all three participants confirm live movement',true);
 await call('bud','prepareHandoff');const ready=await call('nec','ready');check('successor validates final committed checkpoint',ready.ok);
 const beforeEpoch=(await view('bud')).state.epoch;const moved=await call('bud','handoff','~nec');check('destination commits simulator handoff',moved.ok);
 await until('nec',()=>!!window.dungeonsNetwork.client.simulator);
 await until('zod',()=>window.dungeonsNetwork.client.links.connected().includes('~nec'));
 check('new epoch fences previous simulator',(await view('nec')).state.epoch===beforeEpoch+1&&!(await view('bud')).hosting);
 const direction=(await view('zod')).state.players['~zod'].x===2?'east':'west';const post=await evaluate('zod',dir=>window.dungeonsNetwork.client.send('move',dir),direction);check('live movement resumes after handoff',post.accepted);
 await call('nec','prepareHandoff');
 const beforeRefusal=(await view('nec')).state;
 await evaluate('nec',()=>{const c=window.dungeonsNetwork.client,s=c.simulator,original=s.batch.bind(s);s.batch=()=>{const b=original();if(b)b.claim['~zod'].hp=101;return b;};s.paused=null;c.transferring=false;});
 const invalidDirection=beforeRefusal.players['~zod'].x===2?'east':'west';
 assert((await evaluate('zod',d=>window.dungeonsNetwork.client.send('move',d),invalidDirection)).accepted);
 await pages.nec.waitForFunction(epoch=>window.dungeonsNetwork.client.state.epoch>epoch&&!!window.dungeonsNetwork.client.simulator,beforeRefusal.epoch,{timeout:60000});
 await until('zod',()=>window.dungeonsNetwork.client.links.connected().includes('~nec'));
 check('forged checkpoint rejected without mutating durable health',(await view('nec')).state.players['~zod'].hp===100&& (await view('nec')).metrics.failures.some(e=>e.reason==='Checkpoint rejected: claim-mismatch'));
 check('checkpoint rejection reconciles every participant through a new epoch',(await view('zod')).state.players['~zod'].seq===beforeRefusal.players['~zod'].seq);
 await call('nec','prepareHandoff');
 const committedBeforeCrash=(await view('nec')).state;
 report.ownerBeforeReload=await evaluate('nec',()=>({metrics:window.dungeonsNetwork.client.metrics,state:window.dungeonsNetwork.client.state}));
 // Deliberately allow one live input while persistence is paused, then lose the
 // simulator. Its provisional suffix must be rolled back, never called durable.
 await evaluate('nec',()=>{window.dungeonsNetwork.client.simulator.paused=null;});
 const unsavedDirection=committedBeforeCrash.players['~zod'].x===2?'east':'west';
 const unsaved=await evaluate('zod',dir=>window.dungeonsNetwork.client.send('move',dir),unsavedDirection);
 check('provisional input accepted before forced simulator loss',unsaved.accepted);
 const epochBeforeReload=committedBeforeCrash.epoch;
 await pages.nec.reload();await until('nec',()=>window.dungeonsNetwork?.ready&&!!window.dungeonsNetwork.client.simulator);
 check('simulator reload fences old epoch',(await view('nec')).state.epoch===epochBeforeReload+1);
 await until('zod',()=>window.dungeonsNetwork.client.links.connected().includes('~nec'));
 check('participant reconnects after simulator reload',true);
 const recovered=(await view('nec')).state.players['~zod'];
 check('crash recovers committed state and discards provisional suffix',recovered.x===committedBeforeCrash.players['~zod'].x&&recovered.seq===committedBeforeCrash.players['~zod'].seq);
 report.recovery=await evaluate('zod',()=>({metrics:window.dungeonsNetwork.client.metrics,rtcDiagnostics:window.dungeonsNetwork.client.links.diagnostics}));
 check('accepted provisional rollback is counted',report.recovery.metrics.rollbacks.some(r=>r.inputs>=1));
 const sessionBeforeReload=(await view('zod')).home.session;await pages.zod.reload();
 await until('zod',()=>window.dungeonsNetwork?.ready&&window.dungeonsNetwork.client.links.connected().includes('~nec'));
 check('participant browser reload resumes persisted admission',(await view('zod')).home.session===sessionBeforeReload);
 const beforeNexusReload=await evaluate('nec',()=>window.dungeonsNetwork.client.metrics.commits.length);
 execFileSync('python3',['-c',`import sys
sys.path.insert(0,'dev')
from ship import selected
from deploy import find_instance
s,_=selected(sys.argv[1],'nec')
status,_=s.request('/apps/grubbery/permits/reload',{'app':find_instance(s)})
assert status in (200,303)
`,configPath],{encoding:'utf8'});
 await pages.nec.waitForFunction(count=>window.dungeonsNetwork.client.metrics.commits.length>count,beforeNexusReload,{timeout:60000});
 check('destination nexus reload resumes durable queues and checkpoint commits',true);
 await until('zod',()=>window.dungeonsNetwork.art.cache.has('~nec/hearth'));
 check('selected character atlas acquired from home asset endpoint',true);
 report.final={};for(const ship of ['bud','zod','nec'])report.final[ship]=await evaluate(ship,async()=>({home:window.dungeonsNetwork.client.home,state:window.dungeonsNetwork.client.state,metrics:window.dungeonsNetwork.client.metrics,rtc:await window.dungeonsNetwork.client.links.stats(),rtcDiagnostics:window.dungeonsNetwork.client.links.diagnostics,assets:{cache:[...window.dungeonsNetwork.art.cache.keys()],errors:window.dungeonsNetwork.art.errors,high:window.dungeonsNetwork.art.queue.high}}));
 check('no browser HTTP requests to another ship',Object.values(requests).every(list=>list.every(r=>!r.foreign||(clientMode==='shared'&&r.rendererModule))));
 if(clientMode==='shared')for(const ship of ['bud','zod','nec']){
  check(ship+' uses the Hearth 3D renderer',await evaluate(ship,()=>window.dungeonsShared?.renderStats?.mode==='3D'));
  check(ship+' renderer contains only public shared actors',await evaluate(ship,()=>{const s=window.dungeonsShared.view;return s.shared&&Object.keys(s.items).length===0&&Object.values(s.actors).every(a=>!a.alive||a.ship);}));
 }
 check('no browser runtime errors',errors.length===0);report.passed=true;
}catch(error){report.passed=false;report.error=error.stack;for(const ship of Object.keys(pages)){try{report['failure-'+ship]=await view(ship);}catch{}}throw error;}
finally{
 report.requests=requests;report.finishedUtc=new Date().toISOString();await mkdir(dirname(output),{recursive:true});await writeFile(output,JSON.stringify(report,null,2)+'\n');await browser.close();
}
