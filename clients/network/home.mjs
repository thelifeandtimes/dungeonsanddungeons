// Authenticated browser-to-home HTTP. Every peer control operation is relayed
// by the home nexus over Ames; there is no browser HTTP connection to a peer.
import {validSession,LIMITS} from './rules.mjs';
export const sessionId=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(n=>n.toString(16).padStart(2,'0')).join('');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export class HomeGateway {
 constructor({base='/apps/dungeons/hybrid',fetcher=(...args)=>globalThis.fetch(...args),pollMs=1000}={}){
  this.base=base;this.fetcher=fetcher;this.pollMs=pollMs;this.state=null;this.listeners=new Set();this.chain=Promise.resolve();this.stopped=false;this.refreshing=null;this.metrics={requests:0,errors:0,retries:0};
 }
 async http(path,body){
  const response=await this.fetcher(this.base+path,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Object.assign(Error(response.status===426?'Client updated. Reload this tab.':'Home HTTP '+response.status),{declined:response.status>=400&&response.status<500&&![408,429].includes(response.status)});return response.json();
 }
 subscribe(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn);}
 async refresh(){
  if(this.refreshing)return this.refreshing;
  this.refreshing=(async()=>{this.state=await this.http('/state');for(const fn of this.listeners)fn(this.state);return this.state;})();
  try{return await this.refreshing;}finally{this.refreshing=null;}
 }
 async start(){await this.refresh();this.loop();return this.state;}
 async loop(){while(!this.stopped){await sleep(this.pollMs);if(this.stopped)break;try{await this.refresh();}catch(error){this.metrics.errors++;this.lastError=error.message;}}}
 stop(){this.stopped=true;}
 request(kind,data={}){
  const promise=this.chain.then(()=>this.perform(kind,data));this.chain=promise.catch(()=>{});return promise;
 }
 async waitPending(){
  while(this.state?.pending){if(this.stopped)throw Error('Gateway stopped; request remains durable');await sleep(300);try{await this.refresh();}catch{this.metrics.errors++;}}
 }
 async perform(kind,data){
  await this.refresh();await this.waitPending();
  const host=data.host||this.state.host;
  const session=data.session||this.state.session||(kind==='join'?sessionId():'');
  if(!validSession(session))throw Error('Join a world first');
  const same=host===this.state.host&&session===this.state.session;
  const envelope={...data,kind,version:LIMITS.version,host,session,request:same?this.state.request+1:1};
  this.metrics.requests++;
  // A failed HTTP response is ambiguous. Reconcile home state before retrying
  // the exact envelope, never allocate another request number on uncertainty.
  for(;;){
   if(this.stopped)throw Error('Gateway stopped; reconcile pending request on reload');
   try{const reply=await this.http('/action',envelope);if(!reply.queued)throw Object.assign(Error(reply.reason),{declined:true});break;}
   catch(error){if(error.declined)throw error;this.metrics.retries++;await sleep(500);try{await this.refresh();}catch{continue;}
    if(this.state.session===session&&this.state.host===host&&this.state.request===envelope.request)break;
   }
  }
  await this.refresh();await this.waitPending();
  if(this.state.session!==session||this.state.request!==envelope.request)throw Error('Session changed while request was pending');
  return this.state.receipt;
 }
 async join(host){return this.request('join',{host,session:this.state?.host===host&&this.state.replica?.value?.active&&validSession(this.state.session)?this.state.session:sessionId()});}
 async consume(signals){if(!signals.length)return;await this.http('/consume',{connections:signals.map(s=>s.connection+s.type)});}
}
