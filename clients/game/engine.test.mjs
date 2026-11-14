import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as E from './engine.mjs';
import * as C from './catalog.mjs';
import * as Inv from './inventory.mjs';
import * as Commerce from './commerce.mjs';
import * as Combat from './combat.mjs';
import * as Puzzles from './puzzles.mjs';
import * as World from './world.mjs';

function game(archetype='warrior') {const r=E.act(E.createState({now:10000}),{type:'create',name:'Test explorer',archetype,biome:'mountain'});assert.equal(r.result.accepted,true,r.result.reason);return r.state;}
function run(s,input){const r=E.act(s,input);assert.equal(r.result.accepted,true,`${input.type}: ${r.result.reason}`);return r.state;}
function reject(s,input,pattern){const r=E.act(s,input);assert.equal(r.result.accepted,false);if(pattern)assert.match(r.result.reason,pattern);assert.deepEqual(r.state.items,s.items);return r.state;}
function place(s,map,x,z){s.actors.hero.world=s.maps[map].world;s.actors.hero.position={map,x,z};s.actors.hero.lastCombat=-100000;return s;}
const item=(s,def,loc='backpack:hero')=>Object.values(s.items).find(i=>i.definition===def&&i.location===loc);
const total=(s,def)=>Object.values(s.items).filter(i=>i.definition===def).reduce((n,i)=>n+i.quantity,0);

test('all eight archetypes obey allocation, gear, pool and save contracts',()=>{
 for(const a of C.ARCHETYPES){const s=game(a.id);assert.equal(Object.values(s.actors.hero.allocation).reduce((a,b)=>a+b),48);assert.ok(Inv.hasCapacity(s,'hero'));assert.ok(E.validateSave(s));assert.equal(Inv.equipment(s).main.definition,a.weapon);}
});
test('commands are atomic, deduplicated and fenced by ID, sequence and epoch',()=>{
 const s=game(),command=E.commandEnvelope(s,{type:'split',item:item(s,'wood').id,quantity:2}),r=E.transition(s,command);
 assert.ok(r.result.accepted);const again=E.transition(r.state,command);assert.ok(again.result.duplicate);assert.equal(Object.keys(again.state.items).length,Object.keys(r.state.items).length);
 assert.equal(E.transition(r.state,{...command,intent:{type:'drop',item:item(s,'wood').id}}).result.accepted,false);
 const bad=E.transition(s,{...E.commandEnvelope(s,{type:'move',x:12,z:20.5}),epoch:0});assert.equal(bad.state.commandSeq,s.commandSeq);
 reject(s,{type:'equip',item:'missing'},/Unknown/);assert.equal(s.actors.hero.position.z,21);
});
test('two-handed equipment clears conflicts; dual wield requires mastery; respec preserves training',()=>{
 let s=game();const staff=Inv.mint(s,'staff',1,'backpack:hero');s=run(s,{type:'equip',item:staff.id});assert.equal(Inv.equipment(s).off,null);
 const dagger=Inv.mint(s,'dagger',1,'backpack:hero');s=reject(s,{type:'equip',item:dagger.id,slot:'off'},/dual wield/);
 s.actors.hero.training.melee=2;s=run(s,{type:'respec',allocation:C.allocation('mage'),archetype:'mage'});assert.equal(s.actors.hero.training.melee,2);
});
test('split and merge conserve quantities and both creator sets; reservations prevent consuming offers',()=>{
 let s=game(),n=total(s,'wood');s=run(s,{type:'split',item:item(s,'wood').id,quantity:2});assert.equal(total(s,'wood'),n);
 const wood=Inv.at(s,'backpack:hero').filter(i=>i.definition==='wood');s=run(s,{type:'merge',item:wood[0].id,other:wood[1].id});assert.equal(total(s,'wood'),n);
 place(s,'hearth/exterior',17,23);s=run(s,{type:'trade-start',actor:'trader-hearth'});s=run(s,{type:'trade-offer',item:item(s,'wood').id,quantity:3});
 reject(s,{type:'drop',item:item(s,'wood').id,quantity:item(s,'wood').quantity},/reserved/);
});
test('admission preflight names banned ancestry and refuses without changing cargo',()=>{
 let s=game();Inv.mint(s,'tonic',1,'backpack:hero',{issuer:'~doznec',creator:'~doznec'});
 const check=Commerce.preflight(s,'world-2');assert.equal(check.allowed,false);assert.ok(check.rejected.some(x=>x.reason.includes('~doznec')));
 s=reject(s,{type:'travel',world:'world-2',acknowledged:true},/rejected cargo/);assert.equal(s.actors.hero.world,'hearth');
});
test('live creator bans suppress all equipped bonuses and weapon use',()=>{
 let s=game();s=run(s,{type:'travel',world:'world-0',acknowledged:true});const before=Inv.ratingValues(s).melee;
 s=run(s,{type:'policy',world:'world-0',kind:'creators',ship:'~zod',simulate:true});assert.ok(Inv.ratingValues(s).melee<before);assert.equal(Inv.activeEquipment(s).main,null);
});
test('foreign harvest creates exact lots and qualifies only after a surviving return',()=>{
 let s=game();s=run(s,{type:'travel',world:'world-3',acknowledged:true});place(s,'world-3/exterior',0,17);
 s=run(s,{type:'harvest',node:'node:world-3:0:0:0'});const lot=item(s,'hardwood');assert.equal(lot.quantity,2);assert.equal(lot.source.biome,'rain-forest');assert.equal(s.actors.hero.milestones.length,0);
 s=run(s,{type:'travel',world:'hearth'});assert.equal(s.actors.hero.milestones.length,1);
 let gift=game();Inv.mint(gift,'hardwood',2,'backpack:hero',{issuer:'~sev',creator:'~sev'});gift=run(gift,{type:'travel',world:'world-3',acknowledged:true});gift=run(gift,{type:'travel',world:'hearth'});assert.equal(gift.actors.hero.milestones.length,0);
});
test('production reserves, cancels, completes once into lootable station storage and retains lineage',()=>{
 let s=game();place(s,'hearth/exterior',2,14);const wood=total(s,'wood');s=run(s,{type:'craft',recipe:'chair',station:'hearth/exterior:workbench'});const job=Object.values(s.jobs)[0];
 assert.equal(total(s,'wood'),wood);assert.ok(s.reservations[job.id]);
 s=E.advance(s,4100);assert.equal(s.jobs[job.id].status,'completed');assert.equal(total(s,'wood'),wood-4);
 const output=s.items[s.jobs[job.id].output];assert.equal(output.location,'container:hearth/exterior:workbench');assert.ok(output.lineage.length);
 const count=Object.keys(s.items).length;s=E.advance(s,5000);assert.equal(Object.keys(s.items).length,count);
 s=run(s,{type:'craft',recipe:'chair',station:'hearth/exterior:workbench'});const next=Object.values(s.jobs).find(j=>j.status==='pending');s=run(s,{type:'cancel-job',job:next.id});assert.equal(s.reservations[next.id],undefined);
});
function openTrade(){let s=game();s=run(s,{type:'travel',world:'world-1',acknowledged:true});place(s,'world-1/exterior',17,23);s=run(s,{type:'trade-start',actor:'trader-world-1'});s=run(s,{type:'trade-offer',item:item(s,'wood').id,quantity:2});s=run(s,{type:'trade-offer',actor:'trader-world-1',item:item(s,'granite','backpack:trader-world-1').id,quantity:2});return s;}
test('trade changes clear both confirmations; commit exchanges once and then death drops new ownership',()=>{
 let s=openTrade(),n=total(s,'wood');s=run(s,{type:'trade-confirm',revision:s.trade.revision});assert.equal(s.trade.confirmations.length,1);
 s=run(s,{type:'trade-offer',item:item(s,'wood').id,quantity:3});assert.equal(s.trade.confirmations.length,0);
 s=run(s,{type:'trade-confirm',revision:s.trade.revision});s=run(s,{type:'demo',scenario:'trade-confirm'});assert.equal(s.trade.status,'decided');assert.equal(total(s,'wood'),n);
 const received=item(s,'granite');assert.equal(received.quantity,2);Commerce.death(s,'hero','were defeated');assert.ok(s.items[received.id].location.startsWith('cache:'));assert.equal(Inv.carried(s).length,0);assert.ok(Inv.validateLedger(s));
 const vault=Inv.at(s,'vault:~zod').map(i=>i.id);s=run(s,{type:'respawn'});assert.equal(Inv.carried(s).length,0);assert.deepEqual(Inv.at(s,'vault:~zod').map(i=>i.id),vault);assert.equal(s.trade.status,'decided');
});
test('death before trade commit aborts reservations and cannot return departure cargo',()=>{
 let s=openTrade();const original=Inv.carried(s).map(i=>i.id);Commerce.death(s,'hero','were defeated');assert.equal(s.trade.status,'cancelled');assert.equal(Object.keys(s.reservations).length,0);
 s=run(s,{type:'respawn'});for(const key of original)assert.ok(s.items[key].location.startsWith('cache:'));assert.equal(s.actors.hero.world,'hearth');
});
test('host recovery restores control while disputed cargo remains inaccessible and settles once',()=>{
 let s=game();s=run(s,{type:'travel',world:'world-0',acknowledged:true});const keys=Inv.carried(s).map(i=>i.id);s=run(s,{type:'recover'});
 assert.equal(s.actors.hero.world,'hearth');assert.equal(Inv.carried(s).length,0);for(const key of keys)assert.ok(s.items[key].location.startsWith('custody:'));
 const record=s.recoveries[0];s=run(s,{type:'settle-recovery',record:record.id,lost:false});for(const key of keys)assert.equal(s.items[key].location,'vault:~zod');reject(s,{type:'settle-recovery',record:record.id},/already settled/);
});
test('all four puzzles are solvable by bounded hints; winning is computed from inputs',()=>{
 for(const kind of ['memory','sliding','circuit','tactical']) {
  const p=Puzzles.createPuzzle(Puzzles.puzzleDefinition(kind,{seed:42}),{id:'test',now:0});let steps=0;
  while(p.status==='active'&&steps++<80){const hint=Puzzles.puzzleHint(p);Puzzles.puzzleInput(p,hint.input,4000);}
  assert.equal(p.status,'won',kind);assert.ok(steps<80);
 }
});
test('arcade completion earns score once; escape surrender and timeout forfeit the loadout',()=>{
 let s=game();place(s,'hearth/keep',6,-2);s=run(s,{type:'puzzle-start',object:'hearth/keep:arcade',kind:'memory'});s=E.advance(s,4000);
 for(const rune of [...s.challenge.sequence])s=run(s,{type:'puzzle-input',input:rune});assert.equal(s.scores.length,1);reject(s,{type:'puzzle-input',input:0},/No active/);
 for(const mode of ['surrender','timeout']){let q=game();q=run(q,{type:'travel',world:'world-1',acknowledged:true});place(q,'world-1/dungeon',-4,3);q=run(q,{type:'puzzle-start',object:'world-1/dungeon:trap'});
  q=mode==='surrender'?run(q,{type:'puzzle-surrender'}):E.advance(q,160000);assert.equal(q.actors.hero.world,'hearth');assert.equal(Inv.carried(q).length,0);assert.equal(q.actors.hero.alive,true);}
});
test('consumables resolve after their use time and consume only one charge',()=>{
 let s=game();s.actors.hero.hp=30;const tonic=item(s,'tonic'),before=tonic.quantity;s=run(s,{type:'consume',item:tonic.id});assert.equal(s.actors.hero.hp,30);
 s=E.advance(s,450);assert.ok(s.actors.hero.hp>30);assert.equal(s.items[tonic.id].quantity,before-1);s=E.advance(s,300);assert.equal(s.items[tonic.id].quantity,before-1);
});
test('combat checks reach and line of sight and serializes simultaneous lethal impacts',()=>{
 let s=game();const target=s.actors['trader-hearth'];target.owner='~nec';s.network.pvpEnabled=true;reject(s,{type:'action',ability:'strike',target:target.id},/out of range/);
 place(s,'hearth/exterior',17,23);s.actors.hero.hp=1;target.hp=1;s.seed=1;
 Combat.queueAction(s,'hero','strike',target.id);Combat.queueAction(s,target.id,'strike','hero');s.now+=350;Combat.resolveCombat(s);
 assert.equal(s.actors.hero.alive,false);assert.equal(s.actors[target.id].alive,false);assert.ok(Inv.validateLedger(s));
});
test('builder draft undo/redo, cost, revision and raid layout pinning are real state transitions',()=>{
 let s=game(),stone=total(s,'stone');s=run(s,{type:'editor-start',map:'hearth/exterior'});const count=s.editor.objects.length;
 s=run(s,{type:'editor-place',part:'wall',x:8,z:26,rotation:0});assert.equal(s.editor.objects.length,count+1);
 s=run(s,{type:'editor-undo'});assert.equal(s.editor.objects.length,count);s=run(s,{type:'editor-undo',redo:true});
 s=run(s,{type:'editor-publish'});assert.equal(s.maps['hearth/exterior'].revision,2);assert.equal(total(s,'stone'),stone-3);
 s=run(s,{type:'demo',scenario:'raid-start'});s=run(s,{type:'editor-start',map:'hearth/keep'});reject(s,{type:'editor-publish'},/pinned/);
 const vault=Inv.at(s,'vault:~zod').length;s=run(s,{type:'demo',scenario:'raid-steal'});assert.equal(Inv.at(s,'vault:~zod').length,vault);
 s=run(s,{type:'demo',scenario:'raid-end'});s=run(s,{type:'editor-publish'});assert.equal(Inv.at(s,'vault:~zod').length,vault);
 const stolen=Object.values(s.items).find(i=>i.location==='backpack:demo-raider');assert.ok(stolen);assert.equal(Object.values(s.items).filter(i=>i.id===stolen.id).length,1);
});
test('linked doors preserve session authority and map mode; unrelated vaults cannot be opened',()=>{
 let s=game();place(s,'hearth/exterior',12,6.5);const epoch=s.session.epoch;s=run(s,{type:'enter',object:'hearth/exterior:keep'});assert.equal(s.actors.hero.position.map,'hearth/keep');assert.equal(s.session.epoch,epoch);
 place(s,'hearth/keep',0,6);s=run(s,{type:'enter',object:'hearth/keep:exit'});assert.equal(s.actors.hero.position.map,'hearth/exterior');
 s=run(s,{type:'travel',world:'world-0',acknowledged:true});place(s,'world-0/keep',-6,-2);reject(s,{type:'interact',object:'world-0/keep:vault'},/visitor/);
});
test('invalid imports fail closed and valid saves round trip with live ownership intact',()=>{
 let s=game();assert.ok(E.validateSave(JSON.parse(JSON.stringify(s))));const bad=structuredClone(s);bad.items[Object.keys(bad.items)[0]].quantity=-1;assert.throws(()=>E.validateSave(bad));
 const wrong=structuredClone(s);wrong.schema=999;assert.throws(()=>E.validateSave(wrong),/Unsupported/);
});

test('area attacks hit their telegraphed position, allow evasion, and use explicit PvP permission',()=>{
 let s=game('mage');place(s,'hearth/keep',4,4);const enemy=Combat.spawnMonster(s,'hearth/keep','adept',4,0,{noReward:false});
 Combat.queueAction(s,enemy.id,'ember','hero');s.actors.hero.position.x=0;const hp=s.actors.hero.hp;s.now+=800;Combat.resolveCombat(s);assert.equal(s.actors.hero.hp,hp);assert.ok(s.actors.hero.practice.evasion>0);
 const trader=s.actors['trader-hearth'];place(s,'hearth/exterior',17,23);reject(s,{type:'action',ability:'strike',target:trader.id},/friendly/);
 s=run(s,{type:'demo',scenario:'pvp-duel'});assert.equal(s.network.pvpEnabled,true);const rival=Object.values(s.actors).find(a=>a.hostileController);assert.ok(rival.pending);assert.equal(rival.monster,false);
});
test('meaningful encounter training is per opponent and rating; placed test monsters cannot farm it',()=>{
 let s=game();place(s,'hearth/keep',0,4);const target=Combat.spawnMonster(s,'hearth/keep','slime',0,3,{noReward:false});target.hp=10000;s.seed=1;
 for(let i=0;i<8;i++){s.actors.hero.cooldownUntil=0;Combat.queueAction(s,'hero','strike',target.id);s.now+=400;Combat.resolveCombat(s);}
 assert.equal(s.actors.hero.practice.melee,1);assert.equal(s.actors.hero.practice.accuracy,1);
 const dummy=Combat.spawnMonster(s,'hearth/keep','slime',0,3,{noReward:true});dummy.hp=1;s.actors.hero.cooldownUntil=0;s.seed=1;Combat.queueAction(s,'hero','strike',dummy.id);s.now+=400;Combat.resolveCombat(s);assert.equal(s.actors.hero.practice.melee,1);
});
test('terrain publication cannot obstruct recovery or sever linked door paths',()=>{
 let s=game();s=run(s,{type:'editor-start',map:'hearth/exterior'});s=run(s,{type:'editor-paint',x:12,z:21,brush:'water'});reject(s,{type:'editor-publish'},/recovery entry/);
 s=run(s,{type:'editor-undo'});s=run(s,{type:'editor-paint',x:18,z:28,brush:'water'});s=run(s,{type:'editor-publish'});assert.ok(World.collision(s,'hearth/exterior',18,28));
 const world=s.worlds['world-4'];assert.equal(World.surfaceAt(world,62,0),'water');assert.equal(World.surfaceAt(world,62+Math.sin(24/27)*7,24),'path');
});
test('import validation rejects malformed settings, unknown monster types and excessive custom modifiers',()=>{
 const s=game();for(const mutate of [s=>s.settings.zoom=0,s=>s.network.delay=Infinity,s=>Object.values(s.actors).find(a=>a.monster).type='unknown',s=>s.definitions.bad={name:'Bad',kind:'gear',weight:1,mods:{magic:99}}]){const bad=structuredClone(s);mutate(bad);assert.throws(()=>E.validateSave(bad));}
});

test('ration renewal follows elapsed time and banned-source buffs lose their ongoing bonuses',()=>{
 let s=game();s.actors.hero.hp=30;const ration=item(s,'ration');s=run(s,{type:'consume',item:ration.id});s=E.advance(s,450);const hp=s.actors.hero.hp;s=E.advance(s,8000);assert.ok(s.actors.hero.hp>=hp+12);assert.equal(s.actors.hero.effects.some(e=>e.kind==='renewal'),false);
 assert.ok(s.actors.hero.effects.some(e=>e.kind==='fed'));s=run(s,{type:'policy',kind:'creators',ship:'~zod'});assert.equal(Inv.ratingValues(s).recovery,1);s=E.advance(s,200);assert.equal(s.actors.hero.effects.some(e=>e.kind==='fed'),false);
});
test('station capacity cannot consume inputs into an inaccessible overflow output',()=>{
 let s=game();place(s,'hearth/exterior',2,14);const station=s.maps['hearth/exterior'].objects.find(o=>o.station==='workbench');station.capacity=1;s=run(s,{type:'craft',recipe:'chair',station:station.id});Inv.mint(s,'wood',1,'container:'+station.id);const wood=total(s,'wood');s=E.advance(s,5000);assert.equal(Object.values(s.jobs)[0].status,'pending');assert.equal(total(s,'wood'),wood);
 const stored=Inv.at(s,'container:'+station.id)[0];s=run(s,{type:'storage',item:stored.id,quantity:1,destination:'backpack'});s=E.advance(s,100);assert.equal(Object.values(s.jobs)[0].status,'completed');assert.equal(Inv.at(s,'container:'+station.id).length,1);
});

test('death and host recovery release an unfinished consumable reservation',()=>{
 for(const mode of ['death','recover']){let s=run(game(),{type:'travel',world:'world-0',acknowledged:true});const tonic=item(s,'tonic');s=run(s,{type:'consume',item:tonic.id});assert.equal(Inv.reserved(s,tonic.id),1);if(mode==='death')Commerce.death(s,'hero');else s=run(s,{type:'recover'});assert.equal(Inv.reserved(s,tonic.id),0);assert.ok(Inv.validateLedger(s));}
});
