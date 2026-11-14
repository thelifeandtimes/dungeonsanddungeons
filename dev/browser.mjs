#!/usr/bin/env node
// Optional real-browser smoke through Chromium's DevTools protocol. No transport mocks.
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,rm,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const [configPath,shipName,hostName,output]=process.argv.slice(2);
if(!output)throw Error('usage: node dev/browser.mjs PRIVATE_CONFIG HOME HOST OUTPUT.json');
const config=JSON.parse(await readFile(configPath)),settings=config.ships[shipName],url=settings.url;
const profile=await mkdtemp(join(tmpdir(),'dnd-browser-'));
const browser=spawn(process.env.CHROMIUM||'chromium',['--headless=new','--disable-dev-shm-usage','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:['ignore','ignore','pipe']});
let ws,checks=[],pending=new Map(),id=0;
const result={browser:'Chromium headless',endpoint:'private configured home ship',checks,errors:[],requests:[]};
try{
  const endpoint=await new Promise((resolve,reject)=>{let log='';const timer=setTimeout(()=>reject(Error('Chromium startup deadline')),15000);browser.stderr.on('data',b=>{log+=b;const m=log.match(/DevTools listening on (ws:\/\/\S+)/);if(m){clearTimeout(timer);resolve(m[1]);}});browser.on('exit',c=>reject(Error('Chromium exited '+c)));});
  ws=new WebSocket(endpoint);await new Promise(r=>ws.addEventListener('open',r,{once:true}));
  ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')result.errors.push(m.params.exceptionDetails.text);else if(m.method==='Network.requestWillBeSent')result.requests.push(new URL(m.params.request.url).pathname);});
  let session;
  const call=(method,params={},root=false)=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params,...(!root&&session?{sessionId:session}:{})}));});
  const {targetId}=await call('Target.createTarget',{url:'about:blank'},true);session=(await call('Target.attachToTarget',{targetId,flatten:true},true)).sessionId;
  await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
  // Cookie bytes are read into memory only; they never enter arguments or output.
  const cookies=JSON.parse(execFileSync('python3',['-c',`import http.cookiejar,json,sys
c=http.cookiejar.MozillaCookieJar(sys.argv[1]);c.load(ignore_discard=True,ignore_expires=True)
print(json.dumps([{'name':x.name,'value':x.value,'url':sys.argv[2],'httpOnly':True} for x in c]))`,settings.cookies,url],{encoding:'utf8'}));
  await call('Network.setCookies',{cookies});
  const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
  const until=async expression=>{const deadline=Date.now()+60000;while(Date.now()<deadline){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,100));}throw Error('Timed out: '+expression);};
  const click=async id=>evaluate(`document.getElementById(${JSON.stringify(id)}).click()`);
  const state=()=>evaluate(`JSON.parse(document.getElementById('state').textContent||'null')`);
  const check=(name,ok,detail)=>{assert(ok,name);checks.push({name,passed:true,...(detail?{detail}:{})});};
  const begin=Date.now();await call('Page.navigate',{url:url+'/apps/dungeons/'});
  await until(`!!document.getElementById('world') && !!document.getElementById('state').textContent`);
  result.shellMs=Date.now()-begin;
  check('reference UI initialized',await evaluate(`document.title.includes('Dungeons')`));
  if((await state()).result?.active){await click('return');await until(`JSON.parse(document.getElementById('state').textContent).result.active===false && !document.getElementById('net').textContent.includes('pending')`);}
  await evaluate(`document.getElementById('host').value=${JSON.stringify('~'+hostName)}`);await click('visit');
  await until(`JSON.parse(document.getElementById('state').textContent).result?.active===true`);
  check('real foreign admission',(await state()).host==='~'+hostName);
  const first=Date.now();await until(`document.getElementById('loading').textContent.includes('verified')`);result.artAfterAdmissionMs=Date.now()-first;
  let revision=(await state()).result.revision;
  await evaluate(`document.querySelector('[data-dir="east"]').click()`);
  await until(`JSON.parse(document.getElementById('state').textContent).result.revision>${revision}`);
  check('movement rendered after authoritative result',(await state()).result.x===2);
  await call('Page.reload');await until(`document.getElementById('state')?.textContent && JSON.parse(document.getElementById('state').textContent).result?.reason==='snapshot'`);
  check('browser reload reconciles fresh destination snapshot',(await state()).result.x===2);
  await until(`document.getElementById('metrics').textContent.includes('deviceHits')`);
  result.clientTelemetry=await evaluate(`JSON.parse(document.getElementById('metrics').textContent)`);
  check('warm device cache reused',await evaluate(`JSON.parse(document.getElementById('metrics').textContent).deviceHits>0`));
  await click('return');await until(`JSON.parse(document.getElementById('state').textContent).result.active===false`);
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  check('narrow browser viewport fits',await evaluate('document.documentElement.scrollWidth<=390'));
  check('no JavaScript exceptions',result.errors.length===0,result.errors);
  check('all browser requests are same origin',await evaluate('performance.getEntriesByType("resource").every(r=>new URL(r.name).origin===location.origin)'));
  result.requests=[...new Set(result.requests)];
  console.log(JSON.stringify(result,null,2));
}finally{
  await writeFile(output,JSON.stringify(result,null,2)+'\n');ws?.close();browser.kill('SIGTERM');await new Promise(r=>setTimeout(r,500));await rm(profile,{recursive:true,force:true});
}
