import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LocalAdapter,OrderedEvents,STORAGE_KEY} from './adapter.mjs';
import {createState,act,commandEnvelope} from './engine.mjs';
const storage=()=>({value:null,getItem(){return this.value;},setItem(key,value){this.value=value;}});
test('transport acknowledgement never applies gameplay before the accepted result',async()=>{
 const adapter=new LocalAdapter({initial:createState({now:1000})});adapter.state.network.delay=50;
 const states=[];adapter.subscribe((s,m)=>states.push({kind:m.type,created:s.created}));
 const result=await adapter.send({type:'create',name:'Ash',archetype:'warrior',biome:'mountain'});
 assert.ok(result.accepted);assert.equal(states.find(s=>s.kind==='ack').created,false);assert.equal(states.at(-1).created,true);
});
test('saved unanswered intents replay with their original identity on reconnect',async()=>{
 const store=storage(),state=createState({now:1000}),pending=commandEnvelope(state,{type:'create',name:'Ash',archetype:'warrior',biome:'mountain'});
 store.setItem(STORAGE_KEY,JSON.stringify({schema:1,game:state,pending,assets:{},savedAt:1000}));
 const adapter=new LocalAdapter({storage:store,clock:()=>1000});assert.equal(adapter.pending.id,pending.id);
 await adapter.resolvePending();assert.equal(adapter.state.created,true);const count=Object.keys(adapter.state.items).length;
 adapter.pending=pending;await adapter.resolvePending();assert.equal(Object.keys(adapter.state.items).length,count);assert.equal(adapter.diagnostics.replayed,1);
});
test('delta gaps fall back to snapshots while duplicates are ignored',async()=>{
 const applied=[];const stream=new OrderedEvents({revision:10,snapshot:async()=>({revision:14}),apply:x=>applied.push(x)});
 assert.equal(await stream.receive({revision:10}),'duplicate');assert.equal(await stream.receive({revision:12}),'snapshot');assert.equal(stream.revision,14);assert.equal(stream.gaps,1);assert.equal(applied.length,1);
});
test('storage failures retain the session and expose a save-export path',async()=>{
 const adapter=new LocalAdapter({storage:{getItem(){return null;},setItem(){throw Error('Quota');}},clock:()=>1000});
 adapter.state.network.delay=0;await adapter.send({type:'create',name:'Ash',archetype:'warrior',biome:'mountain'});
 assert.equal(adapter.storageStatus,'unavailable');assert.equal(JSON.parse(adapter.exportSave()).game.created,true);
});

test('a background-tab clock gap resolves deadlines instead of slowing the world clock',()=>{
 let now=10000;const adapter=new LocalAdapter({clock:()=>now});const before=adapter.state.now;now+=90000;adapter.tick();assert.equal(adapter.state.now,before+90000);
});

test('foreign host recovery fences an unanswered intent without applying it or returning uncertain cargo',async()=>{
 let state=act(createState({now:10000}),{type:'create',name:'Ash',archetype:'warrior',biome:'mountain'}).state;
 state=act(state,{type:'travel',world:'world-0',acknowledged:true}).state;
 const adapter=new LocalAdapter({initial:state});adapter.state.network.delay=100;
 const before=adapter.state.actors.hero.position.x,operation=adapter.send({type:'move',x:before+.5,z:21});
 await adapter.send({type:'demo',scenario:'host-loss'});
 const recovery=await adapter.send({type:'recover'});assert.equal(recovery.accepted,true);
 const old=await operation;assert.equal(old.pendingRecovery,true);assert.equal(old.accepted,false);
 assert.equal(adapter.state.actors.hero.world,'hearth');assert.ok(adapter.state.recoveries.at(-1).unansweredCommand);
 assert.equal(Object.values(adapter.state.items).filter(i=>i.location==='backpack:hero'||i.location.startsWith('equipped:hero:')).length,0);
 assert.equal(adapter.pending,null);assert.equal(adapter.status,'ready');
 const count=Object.keys(adapter.state.items).length;await adapter.send({type:'demo',scenario:'reconnect'});assert.equal(Object.keys(adapter.state.items).length,count);
});
