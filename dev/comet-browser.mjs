#!/usr/bin/env node
// Local preflight on one selected disposable comet. No peer-transport claim.
import {readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const [configPath,name,output,optIn]=process.argv.slice(2);
if(!output||optIn!=='--idle-lab')throw Error('Usage: node dev/comet-browser.mjs PRIVATE_CONFIG COMET_WITHOUT_TILDE OUTPUT.json --idle-lab');
if(existsSync(output))throw Error('Refusing to overwrite evidence');
const settings=JSON.parse(await readFile(configPath,'utf8')).ships[name],ship='~'+name;
const words=name.replaceAll('--','-').split('-');
if(words.length<5||words.length>8||words.some(w=>! /^[a-z]{6}$/.test(w)))throw Error('Select a disposable comet, not another ship class');
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--disable-dev-shm-usage']});
const context=await browser.newContext({viewport:{width:1100,height:800}}),checks=[],errors=[];
const record={utc:new Date().toISOString(),boundary:'one comet, one local Chromium browser; no cross-ship Ames, remote-scry delivery or WebRTC latency claim',checks,errors};
const check=(name,value)=>{assert(value,name);checks.push({name,passed:true});console.log('PASS',name);};
try{
 const cookies=JSON.parse(execFileSync('python3',['-c',`import http.cookiejar,json,sys
j=http.cookiejar.MozillaCookieJar(sys.argv[1]);j.load(ignore_discard=True,ignore_expires=True)
print(json.dumps([dict(name=c.name,value=c.value,url=sys.argv[2],httpOnly=True) for c in j]))`,settings.cookies,settings.url],{encoding:'utf8'}));
 await context.addCookies(cookies);const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(settings.url+'/apps/dungeons/network?world='+encodeURIComponent(ship));
 const ready=()=>page.waitForFunction(()=>window.dungeonsNetwork?.ready,{},{timeout:60000});await ready();
 check('authenticated comet UI and full world-name prefill',await page.locator('#world-host').inputValue()===ship&&await page.evaluate(()=>window.dungeonsNetwork.client.home.our)===ship);
 check('local candidates remain default',await page.locator('#ice-mode').inputValue()==='local');
 await page.getByText('Playtest connection and report',{exact:true}).click();await page.locator('#ice-mode').selectOption('stun');
 await Promise.all([page.waitForURL('**ice=stun'),page.locator('#apply-ice').click()]);await ready();
 check('STUN selection survives reload',await page.locator('#ice-mode').inputValue()==='stun'&&await page.evaluate(()=>window.dungeonsNetwork.client.links.configuration.iceServers[0]?.urls)==='stun:stun.cloudflare.com:3478');
 await page.locator('#join-form button').first().click();await page.waitForFunction(()=>window.dungeonsNetwork.client.home.replica.value?.active,{},{timeout:60000});
 await page.locator('#claim').click();await page.waitForFunction(()=>!!window.dungeonsNetwork.client.simulator,{},{timeout:60000});
 check('owner can admit and host a local simulator',true);
 const move=d=>page.evaluate(dir=>window.dungeonsNetwork.client.send('move',dir),d);
 check('outer wall rejects movement',(await move('west')).reason==='collision');
 for(const d of ['south','south','east','east','east','east'])assert((await move(d)).accepted);
 check('fortress crossing retains outdoor map',await page.evaluate(()=>window.dungeonsNetwork.client.state.players[window.dungeonsNetwork.client.home.our].zone)==='outdoor');
 await page.locator('#enter').click();await page.waitForFunction(()=>window.dungeonsNetwork.client.state.players[window.dungeonsNetwork.client.home.our].zone==='keep');
 check('keep door changes map',true);
 await page.locator('#exit').click();await page.waitForFunction(()=>window.dungeonsNetwork.client.state.players[window.dungeonsNetwork.client.home.our].zone==='outdoor');
 for(const d of ['east','east','east'])assert((await move(d)).accepted);
 await page.locator('#enter').click();await page.waitForFunction(()=>window.dungeonsNetwork.client.state.players[window.dungeonsNetwork.client.home.our].zone==='dungeon');
 check('dungeon shares interior controls',true);
 await page.getByText('Session and handoff',{exact:true}).click();await page.locator('#prepare').click();
 await page.waitForFunction(()=>document.querySelector('#notice').textContent.startsWith('Committed through tick'),{},{timeout:60000});
 const before=await page.evaluate(()=>({epoch:window.dungeonsNetwork.client.state.epoch,actor:window.dungeonsNetwork.client.state.players[window.dungeonsNetwork.client.home.our]}));
 await page.getByText('Playtest connection and report',{exact:true}).click();const download=page.waitForEvent('download');await page.locator('#download-report').click();
 const exported=JSON.parse(await readFile(await(await download).path(),'utf8'));
 check('download labels local observations and omits private session',exported.live.length>0&&exported.live.every(r=>r.transport==='local-simulator')&&!JSON.stringify(exported).includes(before.actor.session));
 await page.reload();await ready();await page.waitForFunction(()=>!!window.dungeonsNetwork.client.simulator,{},{timeout:60000});
 const after=await page.evaluate(()=>({epoch:window.dungeonsNetwork.client.state.epoch,actor:window.dungeonsNetwork.client.state.players[window.dungeonsNetwork.client.home.our]}));
 check('reload fences old epoch and restores committed actor',after.epoch>before.epoch&&JSON.stringify(after.actor)===JSON.stringify(before.actor));
 await page.locator('#return').click();await page.waitForFunction(()=>window.dungeonsNetwork.client.home.replica.value?.active===false,{},{timeout:60000});
 check('return commits and reaches home replica',true);check('no JavaScript page errors',errors.length===0);record.passed=true;
}catch(error){record.passed=false;record.failure=error.message;throw error;}
finally{await browser.close();await writeFile(output,JSON.stringify(record,null,2)+'\n',{mode:0o600});}
