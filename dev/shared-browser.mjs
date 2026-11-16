// Actual three-ship UI acceptance. Private cookie configuration stays outside Git.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {worldPoint} from '../clients/network/presentation.mjs';

const[configPath,output]=process.argv.slice(2);
if(!configPath||!output)throw Error('Usage: node dev/shared-browser.mjs PRIVATE_CONFIG NEW_OUTPUT_DIRECTORY');
if(existsSync(output))throw Error('Refusing to overwrite evidence');
await mkdir(output,{recursive:true,mode:0o700});
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const config=JSON.parse(await readFile(configPath,'utf8')),checks=[],errors=[],pages={},contexts={};
const report={startedUtc:new Date().toISOString(),boundary:'Three existing same-host Urbit fakes, authenticated private HTTPS, real Ames and WebRTC; mobile input is Chromium emulation.',checks,errors};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const pass=(name,value=true)=>{assert.ok(value,name);checks.push({name,passed:true});console.log('PASS',name);};
const own=ship=>pages[ship].evaluate(()=>{const c=window.dungeonsNetwork.client;return c.state?.players[c.home.our];});
const until=(ship,fn,arg,timeout=60000)=>pages[ship].waitForFunction(fn,arg,{timeout});
async function open(ship){
 const s=config.ships[ship],mobile=ship==='zod',context=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile});contexts[ship]=context;
 const cookies=JSON.parse(execFileSync('python3',['-c',"import http.cookiejar,json,sys\nj=http.cookiejar.MozillaCookieJar(sys.argv[1]);j.load(ignore_discard=True,ignore_expires=True)\nprint(json.dumps([{'name':c.name,'value':c.value,'url':sys.argv[2],'httpOnly':True} for c in j]))",s.cookies,s.url],{encoding:'utf8'}));
 await context.addCookies(cookies);const page=await context.newPage();pages[ship]=page;page.on('pageerror',e=>errors.push({ship,message:e.message}));
 await page.goto(s.url+'/apps/dungeons/play?world=~nec');await until(ship,()=>window.dungeonsShared?.ready);return page;
}
async function panel(ship){if(await pages[ship].locator('#drawer').isHidden())await pages[ship].locator('#session-menu').click();}
async function close(ship){if(await pages[ship].locator('#drawer').isVisible())await pages[ship].locator('#close-panel').click();}
async function joinWorld(ship){await panel(ship);await pages[ship].locator('#world-host').fill('~nec');await pages[ship].locator('#join').click();await until(ship,()=>{const c=window.dungeonsNetwork.client;return c.home?.host==='~nec'&&c.state?.players[c.home.our]?.active&&!document.querySelector('#join').disabled&&document.querySelector('#drawer').hidden;});}
async function saved(ship){const a=await own(ship);await until(ship,seq=>{const c=window.dungeonsNetwork.client;return c.home.replica.value?.seq>=seq;},a.seq);}
async function walkFixture(ship,x,y){const accepted=await pages[ship].evaluate(async target=>window.dungeonsShared.walkTo(target),{x,y});assert.ok(accepted,'fixture walk must use accepted network moves');await saved(ship);}
async function clickCell(ship,x,y){const a=await own(ship),p=worldPoint(a.zone,x,y),point=await pages[ship].evaluate(p=>window.dungeonsShared.renderer.screenPoint(p.x,p.z),p);await pages[ship].mouse.click(point.x,point.y);}
async function handoffPanel(ship){await panel(ship);await pages[ship].locator('#handoff-detail').evaluate(e=>{e.open=true;});}

try{
 await open('bud');await joinWorld('bud');
 if(!await pages.bud.evaluate(()=>!!window.dungeonsNetwork.client.simulator)){
  await until('bud',()=>window.dungeonsNetwork.client.home.room.lease.expires<=Date.now(),undefined,35000);
  await panel('bud');await pages.bud.locator('#claim').click();await until('bud',()=>!!window.dungeonsNetwork.client.simulator);await close('bud');
 }
 pass('visitor joins and hosts through the session UI while owner browser is absent');
 await open('zod');await joinWorld('zod');await until('zod',()=>window.dungeonsNetwork.client.links.connected().includes('~bud'));
 await open('nec');await joinWorld('nec');await until('nec',()=>window.dungeonsNetwork.client.links.connected().includes('~bud'));
 pass('all three ship logins join one world through the polished client');
 for(const ship of['bud','zod','nec'])await until(ship,()=>window.dungeonsShared.renderStats?.mode==='3D'&&window.dungeonsNetwork.art.cache.size>0);
 pass('all three scenes render in 3D with verified character art');

 // Fixture preparation also uses the live adapter; no state or positions are patched.
 for(const ship of['bud','zod','nec']){
  if((await own(ship)).zone!=='outdoor'){await walkFixture(ship,4,4);await pages[ship].evaluate(()=>window.dungeonsShared.send('exit'));}
 }
 await walkFixture('bud',7,16);await walkFixture('nec',25,16);await walkFixture('zod',4,4);
 await close('zod');await clickCell('zod',10,4);await until('zod',()=>{const a=window.dungeonsNetwork.client.state.players['~zod'];return a.x===10&&a.y===4;});
 await until('nec',()=>window.dungeonsNetwork.client.state.players['~zod'].x===10);await until('bud',()=>window.dungeonsNetwork.client.state.players['~zod'].x===10);
 pass('tap-to-walk reaches its target and both peers see the actual live movement');
 await saved('zod');pass('movement reaches the home ship as a saved replica');

 await walkFixture('zod',2,4);await pages.zod.locator('.world-canvas').focus();await pages.zod.keyboard.down('a');await pages.zod.waitForTimeout(200);await pages.zod.keyboard.up('a');
 await until('zod',()=>/no path/i.test(document.querySelector('#notice').textContent));
 assert.equal((await own('zod')).x,2);assert.match(await pages.zod.locator('#notice').innerText(),/no path/i);pass('keyboard collision is visibly rejected without moving the actor');

 for(const[x,zone]of[[16,'keep'],[25,'dungeon']]){
  await close('zod');await clickCell('zod',x,10);await until('zod',()=>!document.querySelector('#context-action').disabled);
  await pages.zod.locator('#context-action').click();await until('zod',zone=>window.dungeonsNetwork.client.state.players['~zod'].zone===zone,zone);
  assert.equal(await pages.zod.locator('#map-name').innerText(),zone==='keep'?'The keep':'The old dungeon');
  await until('nec',zone=>window.dungeonsNetwork.client.state.players['~zod'].zone===zone,zone);
  await pages.zod.locator('#context-action').click();await until('zod',()=>window.dungeonsNetwork.client.state.players['~zod'].zone==='outdoor');
 }
 pass('keep and dungeon entry/exit work through the world and contextual action button');

 await walkFixture('zod',7,4);const before=await own('zod');await pages.zod.reload();await until('zod',()=>window.dungeonsShared?.ready&&window.dungeonsNetwork.client.links.connected().includes('~bud'));
 const after=await own('zod');assert.deepEqual([after.zone,after.x,after.y,after.seq],[before.zone,before.x,before.y,before.seq]);pass('participant reload resumes its saved position and real peer connection');

 const stick=await pages.zod.locator('#stick').boundingBox(),cdp=await contexts.zod.newCDPSession(pages.zod),center={x:stick.x+stick.width/2,y:stick.y+stick.height/2};
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...center,id:1,radiusX:4,radiusY:4}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:center.x+40,y:center.y,id:1,radiusX:4,radiusY:4}]});await pages.zod.waitForTimeout(250);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.ok((await own('zod')).x>before.x);await saved('zod');pass('landscape phone touch stick sends accepted multiplayer movement');
 await panel('zod');const layout=await pages.zod.evaluate(()=>({width:innerWidth,body:document.documentElement.scrollWidth,world:document.querySelector('#stage').getBoundingClientRect().width,close:document.querySelector('#close-panel').getBoundingClientRect().width}));
 assert.ok(layout.body<=layout.width&&layout.world>300&&layout.close>=44);await close('zod');pass('landscape drawer retains a usable world and touch targets without horizontal overflow');
 await pages.bud.screenshot({path:join(output,'desktop.png')});await pages.zod.screenshot({path:join(output,'phone-landscape.png')});
 await pages.zod.setViewportSize({width:390,height:844});await panel('zod');assert.ok(await pages.zod.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await pages.zod.screenshot({path:join(output,'phone-portrait.png')});await close('zod');await pages.zod.setViewportSize({width:844,height:390});pass('portrait session sheet remains usable');

 await handoffPanel('bud');await pages.bud.locator('#prepare').click();await until('bud',()=>document.querySelector('#handoff-status').textContent.includes('Saved through tick'));
 const epoch=await pages.bud.evaluate(()=>window.dungeonsNetwork.client.state.epoch);
 await handoffPanel('nec');await pages.nec.locator('#ready').click();await until('nec',()=>document.querySelector('#handoff-status').textContent.startsWith('Ready.'));
 await pages.bud.locator('#successor').selectOption('~nec');await pages.bud.locator('#handoff').click();await until('nec',()=>!!window.dungeonsNetwork.client.simulator);await until('zod',()=>window.dungeonsNetwork.client.links.connected().includes('~nec'));
 assert.equal(await pages.nec.evaluate(()=>window.dungeonsNetwork.client.state.epoch),epoch+1);await close('zod');await walkFixture('zod',7,4);pass('UI handoff saves, fences the old host, and resumes movement under the world owner');
 for(const ship of['bud','zod','nec']){await panel(ship);await pages[ship].locator('#return').click();await until(ship,()=>window.dungeonsNetwork.client.home.replica.value?.active===false);}
 pass('all three players return through the UI and receive durable home receipts');
 assert.deepEqual(errors,[]);pass('no browser runtime errors');report.passed=true;
}catch(error){report.passed=false;report.error=error.stack;for(const[ship,page]of Object.entries(pages)){try{await page.screenshot({path:join(output,'failure-'+ship+'.png')});report[ship]=await page.evaluate(()=>({notice:document.querySelector('#notice')?.textContent,connection:document.querySelector('#connection')?.textContent,diagnostics:document.querySelector('#diagnostics')?.textContent}));}catch{}}throw error;}
finally{report.finishedUtc=new Date().toISOString();await writeFile(join(output,'report.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
