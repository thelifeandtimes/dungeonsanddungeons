import * as C from './catalog.mjs';
import * as Inv from './inventory.mjs';
import * as World from './world.mjs';
import * as Combat from './combat.mjs';
import * as Commerce from './commerce.mjs';
import * as Production from './production.mjs';
import * as Building from './building.mjs';
import * as Challenges from './challenges.mjs';
import {makeActor} from './actors.mjs';
import {emit,actorReady,train} from './events.mjs';
import {requireRule,id,clone,distance,finite,integer,safeName,random} from './util.mjs';

export function createState({now=Date.now(),biome='mountain'}={}) {
 const s={schema:C.SAVE_VERSION,ruleVersion:C.RULE_VERSION,created:false,now,seed:741191,nextId:0,revision:0,commandSeq:0,
  actors:{},worlds:{},maps:{},items:{},definitions:{},reservations:{},jobs:{},caches:{},events:[],receipts:[],trainingReceipts:[],scores:[],recoveries:[],
  editor:null,challenge:null,trade:null,expedition:null,network:{online:true,hostAvailable:true,delay:100,pvpEnabled:false},
  settings:{sound:false,reducedMotion:false,volume:.4,zoom:1,showBoundaries:false,showCollision:false},
  session:{epoch:1,host:'~zod',policyRevision:1}};
 const worlds=[World.makeWorld(C.HOME,biome,'~zod'),...C.BIOMES.map((b,i)=>World.makeWorld('world-'+i,b.id,['~nec','~bud','~wes','~sev','~per','~def'][i],i))];
 for(const w of worlds){s.worlds[w.id]=w;for(const map of World.makeMaps(w))s.maps[map.id]=map;}
 const hero=makeActor(C.PLAYER,'Ash','~zod',C.HOME,C.HOME+'/exterior');s.actors[hero.id]=hero;
 for(const w of worlds) {
  const trader=makeActor('trader-'+w.id,w.id===C.HOME?'Mara the outfitter':'Rook of '+w.name,w.owner,w.id,w.id+'/exterior',{archetype:'artificer',x:17,z:24});
  trader.trader=true;trader.appearance={preset:0,body:'Body_A',parts:{}};s.actors[trader.id]=trader;
  for(const resource of C.lookup(C.BIOMES,w.biome).resources)Inv.mint(s,resource,12,'backpack:'+trader.id,{issuer:w.owner,creator:w.owner,owner:trader.owner,source:{world:w.id,biome:w.biome,node:'demo-trader'}});
  Inv.mint(s,'tonic',4,'backpack:'+trader.id,{issuer:w.owner,creator:w.owner,owner:trader.owner});
  for(const [key,def]of [['display','trophy'],['arcade','console'],['table','table'],['chair','chair']]) {
   const object=s.maps[w.id+'/keep'].objects.find(o=>o.id.endsWith(':'+key));
   const item=Inv.mint(s,def,1,'display:'+object.id,{issuer:w.owner,creator:w.owner,owner:w.owner});object.itemId=item.id;
  }
  Inv.mint(s,'tonic',2,'container:'+w.id+'/keep:chest',{issuer:w.owner,creator:w.owner,owner:w.owner});
  Inv.mint(s,'wood',8,'container:'+w.id+'/exterior:supply',{issuer:w.owner,creator:w.owner,owner:w.owner});
  for(const [room,type,x,z]of [['dungeon','sentinel',-4,-3],['dungeon','archer',4,-5],['sanctum','guardian',0,-5],['sanctum','adept',-6,-4],['sanctum','stalker',5,-1],['sanctum','slime',-5,3]]){const map=s.maps[w.id+'/'+room],spec=C.lookup(C.MONSTERS,type),source=map.id+':spawn-'+type;map.objects.push({id:source,kind:'monster',name:spec.name,x,z,rotation:0,walkable:true,monster:type,budget:spec.budget,starter:true});Combat.spawnMonster(s,map.id,type,x,z,{source});}
 }
 for(const [def,n]of Object.entries({wood:40,stone:40,chair:1,table:1,console:1,tonic:5,ether:3}))Inv.mint(s,def,n,'vault:~zod');
 Inv.mint(s,'trophy',1,'vault:~zod',{issuer:'~doznec',creator:'~doznec',source:{world:'legacy-gift',note:'Useful for testing creator-ban preflight'}});
 emit(s,'system','Local simulation ready. Multiplayer and remote authority are stubs.');return s;
}
function createCharacter(s,input) {
 requireRule(!s.created,'This save already has a character');const spec=C.lookup(C.ARCHETYPES,input.archetype||'warrior');requireRule(spec,'Choose an archetype');
 const hero=s.actors[C.PLAYER],name=safeName(input.name);requireRule(name.length>=2,'Choose a name with at least two characters');
 const biome=C.lookup(C.BIOMES,input.biome||'mountain');requireRule(biome,'Choose a home biome');
 const points=input.allocation||C.allocation(spec.id);Inv.checkAllocation(points);
 hero.name=name;hero.archetype=spec.id;hero.allocation=clone(points);hero.unlocks=spec.id==='rogue'?['dual-wield']:[];
 hero.appearance=validatedAppearance(input.appearance||{preset:spec.look,body:spec.look===1?'Body_A':'Body_B',parts:{}});
 s.worlds[C.HOME].biome=biome.id;
 for(const item of Object.values(s.items))if(item.location==='backpack:trader-'+C.HOME&&Inv.definition(s,item).kind==='resource')delete s.items[item.id];
 for(const def of biome.resources)Inv.mint(s,def,12,'backpack:trader-'+C.HOME,{owner:'~zod',source:{world:C.HOME,biome:biome.id,node:'demo-trader'}});
 for(const [slot,def]of [['main',spec.weapon],['off',spec.offhand],['head','helm'],['chest','armor'],['legs','trousers'],['feet','boots'],['hands','gloves']])if(def)Inv.mint(s,def,1,`equipped:${C.PLAYER}:${slot}`);
 for(const [def,n]of Object.entries({wood:14,stone:14,tonic:3,ether:2,ration:2,antidote:1}))Inv.mint(s,def,n,'backpack:'+C.PLAYER);
 const caps=Inv.derived(s,hero);hero.hp=caps.hp;hero.mana=caps.mana;hero.stamina=caps.stamina;s.created=true;
 emit(s,'progress',`${name} enters the Hearth as a ${spec.name.toLowerCase()}. Your template can be changed without erasing training.`);
}
export function validatedAppearance(value) {
 requireRule(value&&['Body_A','Body_B'].includes(value.body),'Choose a supported body rig');integer(value.preset??0,0,4,'Appearance preset');
 const parts={};requireRule(!value.parts||Object.keys(value.parts).length<=20,'Too many appearance layers');
 for(const [key,part]of Object.entries(value.parts||{})){requireRule(/^[A-Za-z]+$/.test(key)&&typeof part==='string'&&/^[A-Za-z0-9_-]{0,80}$/.test(part),'Invalid appearance layer');parts[key]=part;}
 return{body:value.body,preset:value.preset??0,parts,custom:value.custom?safeName(value.custom,80):null};
}
function enter(s,objectId) {
 const hero=actorReady(s),object=World.findObject(s,objectId);requireRule(object?.door&&object.map===hero.position.map&&World.nearObject(hero,object),'Use a nearby door or entrance');
 requireRule(!object.locked,'The doorway is sealed. Resolve its escape challenge first');
 const dest=s.maps[object.door.map];requireRule(dest&&dest.world===hero.world,'Door has no valid destination in this world');
 requireRule(!World.collision(s,dest.id,object.door.spawn.x,object.door.spawn.z),'The destination entry is obstructed');
 hero.position={map:dest.id,...object.door.spawn};hero.activity='exploring';s.editor=null;
 emit(s,'travel',`Entered ${dest.name}.`,{map:dest.id});
}
function move(s,input) {
 const hero=actorReady(s,s.actors[C.PLAYER],{combat:true});requireRule(!s.editor,'Close the builder before moving your character');
 const x=finite(input.x,-1536,1535,'X'),z=finite(input.z,-1536,1535,'Z'),length=distance(hero.position,{x,z});
 requireRule(length<=1.1,'Move in bounded local steps');requireRule(!World.collision(s,hero.position.map,x,z),'The path is blocked');
 if(hero.pending){requireRule(hero.pending.kind!=='consume','Finish consuming the item first');hero.pending=null;hero.cooldownUntil=s.now+350;emit(s,'action','Movement interrupted the prepared action.');}
 hero.heading=(Math.round(Math.atan2(x-hero.position.x,-(z-hero.position.z))/(Math.PI/4))+8)%8;
 hero.position.x=x;hero.position.z=z;hero.activity='exploring';
 if(input.run){requireRule(hero.stamina>=.4,'Not enough stamina to run');hero.stamina-=.4;}
}
function unlock(s,objectId) {
 const hero=actorReady(s),object=World.findObject(s,objectId);requireRule(object?.locked&&object.map===hero.position.map&&World.nearObject(hero,object),'Use a nearby locked container');
 requireRule(!object.door,'A puzzle seal controls that door');requireRule(hero.stamina>=8,'Unlocking costs 8 stamina');
 hero.stamina-=8;s.maps[object.map].objects.find(o=>o.id===object.id).locked=false;
 if(Inv.ratingValues(s,hero).perception<5){hero.hp-=8;emit(s,'trap','A concealed needle trap deals 8 damage.');if(hero.hp<=0)Commerce.death(s,C.PLAYER,'were caught by a chest trap');}
 emit(s,'loot','Lock opened. Ordinary containers remain lootable.');
 train(s,PLAYER,'perception','lock:'+object.id);
}
function interact(s,objectId) {
 const hero=actorReady(s),object=World.findObject(s,objectId);requireRule(object&&(!object.map||object.map===hero.position.map)&&World.nearObject(hero,object),'Move closer to interact');
 if(object.kind==='resource')return Production.harvest(s,objectId);
 if(object.door)return enter(s,objectId);
 if(object.kind==='vault'){requireRule(hero.world===C.HOME,'A visitor cannot access the owner’s vault');emit(s,'ui','Protected vault opened.',{panel:'vault',selection:object.id});return;}
 if(object.kind==='mimic') {
  s.maps[object.map].objects.find(o=>o.id===object.id).removed=true;const monster=Combat.spawnMonster(s,object.map,'mimic',object.x,object.z);emit(s,'combat','The warm chest unfolds into a hoard mimic!',{target:monster.id});return;
 }
 if(object.kind==='switch') {for(const actor of Object.values(s.actors))if(actor.position.map===object.map&&actor.type==='guardian')actor.wardSuppressed=true;emit(s,'combat','The guardian’s extra ward is suppressed.');return;}
 if(object.loot&&!object.opened) {
  requireRule(!object.locked,'Open the lock first');
  if(object.requiresDefeat)requireRule(!Object.values(s.actors).some(a=>a.alive&&a.type==='guardian'&&a.position.map===object.map),'Defeat the rune guardian first');
  const stored=s.maps[object.map].objects.find(o=>o.id===object.id);stored.opened=true;const world=s.worlds[hero.world],resource=C.lookup(C.BIOMES,world.biome).resources[0];
  Inv.mint(s,resource,4,'container:'+object.id,{issuer:world.owner,creator:world.owner,owner:world.owner,source:{world:world.id,chest:object.id,lootVersion:1}});
  Inv.mint(s,object.requiresDefeat?'trophy':'tonic',object.requiresDefeat?1:2,'container:'+object.id,{issuer:world.owner,creator:world.owner,owner:world.owner,source:{world:world.id,chest:object.id,lootVersion:1}});
  emit(s,'loot','Chest opened. Its finite contents are recorded once.');
 }
 emit(s,'ui',object.name||'Interaction opened.',{panel:object.station?'production':object.puzzle?'puzzles':object.kind==='travel'?'travel':'loot',selection:object.id});
}
function drop(s,itemId,quantity) {
 const hero=actorReady(s),item=s.items[itemId];requireRule(Inv.carried(s).some(i=>i.id===itemId),'Only carried possessions can be dropped');
 const cache={id:id(s,'dropped'),map:hero.position.map,world:hero.world,x:hero.position.x,z:hero.position.z,owner:hero.owner,cause:'Dropped supplies',created:s.now};s.caches[cache.id]=cache;
 Inv.moveQuantity(s,itemId,quantity,'cache:'+cache.id);emit(s,'inventory','Possessions dropped into a lootable cache.');
}
function split(s,itemId,quantity) {
 const item=s.items[itemId];requireRule(item?.location==='backpack:'+C.PLAYER,'Split a backpack lot');integer(quantity,1,item.quantity-1,'Split quantity');Inv.moveQuantity(s,itemId,quantity,item.location);emit(s,'inventory','Lot split without changing its provenance or total quantity.');
}
function merge(s,aId,bId) {
 const a=s.items[aId],b=s.items[bId];requireRule(a&&b&&a.id!==b.id&&a.definition===b.definition&&a.location==='backpack:'+C.PLAYER&&b.location===a.location,'Choose two matching backpack lots');
 requireRule(['resource','consumable'].includes(Inv.definition(s,a).kind),'Individual items cannot be merged');requireRule(!Inv.reserved(s,a.id)&&!Inv.reserved(s,b.id),'Reserved lots cannot merge');
 const ancestry=[...new Set([...a.creators,...b.creators])],lineage=[...new Set([...a.lineage,...b.lineage,a.id,b.id])];requireRule(ancestry.length<=16&&lineage.length<=32,'Merged provenance exceeds the budget');
 integer(a.quantity+b.quantity,1,9999,'Merged quantity');a.quantity+=b.quantity;a.creators=ancestry;a.lineage=lineage;delete s.items[b.id];emit(s,'inventory','Lots merged with both origins retained.');
}
function upgrade(s,itemId) {
 const hero=actorReady(s),item=Inv.usable(s,s.items[itemId]);requireRule(hero.world===C.HOME&&hero.position.map===C.HOME+'/exterior','Apply a construction kit on your own fortress grounds');
 requireRule(item.location==='backpack:'+C.PLAYER&&['keep-upgrade','lab-kit'].includes(item.definition),'Carry a completed construction kit');
 const recipe=C.RECIPES.find(r=>r.output===item.definition);requireRule(hero.milestones.some(m=>m.materials.some(d=>Object.keys(recipe.inputs).includes(d))),'You must complete a qualifying foreign expedition yourself');
 Inv.consume(s,item.id,1);s.worlds[C.HOME].tier=Math.min(3,s.worlds[C.HOME].tier+1);emit(s,'progress',`Fortress upgraded to tier ${s.worlds[C.HOME].tier}.`);
}
function simulate(s,input) {
 const hero=s.actors[C.PLAYER];
 if(input.scenario==='disconnect'){s.network.online=false;emit(s,'network','Simulated connection interrupted. The local host simulation continues.',{stub:true});}
 else if(input.scenario==='reconnect'){s.network.online=true;s.network.hostAvailable=true;emit(s,'network','Snapshot and pending command receipts reconciled locally.',{stub:true});}
 else if(input.scenario==='host-loss'){s.network.hostAvailable=false;emit(s,'network','Simulated foreign host unavailable. Recovery keeps disputed cargo pending.',{stub:true});}
 else if(input.scenario==='incoming-attack') {const enemy=Combat.spawnMonster(s,hero.position.map,'stalker',hero.position.x+2,hero.position.z,{noReward:true});enemy.hidden=false;Combat.queueAction(s,enemy.id,'strike',C.PLAYER);emit(s,'network','A simulated attacker joins the live encounter.',{stub:true});}
 else if(input.scenario==='pvp-duel') {s.network.pvpEnabled=true;const enemy=makeActor(id(s,'duelist'),'Simulated rival','~bus',hero.world,hero.position.map,{x:hero.position.x+2,z:hero.position.z});Object.assign(enemy,{hostileController:true,behavior:'duelist',ability:'strike',aiAt:s.now,appearance:{preset:4,body:'Body_B',parts:{}}});s.actors[enemy.id]=enemy;Inv.mint(s,'sword',1,'equipped:'+enemy.id+':main',{owner:enemy.owner,issuer:enemy.owner});Combat.queueAction(s,enemy.id,'strike',C.PLAYER);emit(s,'network','Local PvP simulation enabled. This CozyRic rival uses the same actor, action and death rules.',{stub:true});}
 else if(input.scenario==='trade-confirm'){requireRule(s.trade?.status==='open','Open a trade first');Commerce.confirmTrade(s,s.trade.participants[1],s.trade.revision);}
 else if(input.scenario==='trade-settle'){requireRule(['decided','pending-recovery'].includes(s.trade?.status),'No committed exchange is awaiting replication');s.trade.status='settled';emit(s,'trade','Simulated peer acknowledged the committed receipt. Ownership was not exchanged again.',{stub:true});}
 else if(input.scenario==='raid-start') {s.worlds[C.HOME].activeRaid={id:id(s,'raid'),revision:s.worlds[C.HOME].revision};emit(s,'raid','A simulated raid pins the home layout. The live item ledger remains shared.',{stub:true});}
 else if(input.scenario==='raid-end'){s.worlds[C.HOME].activeRaid=null;emit(s,'raid','Simulated raid ended. Layout editing is available again.',{stub:true});}
 else if(input.scenario==='raid-steal') {
  requireRule(s.worlds[C.HOME].activeRaid,'Start the raid scenario first');const item=Object.values(s.items).find(i=>i.location.startsWith('display:'+C.HOME+'/keep')&&i.owner===hero.owner&&!Inv.reserved(s,i.id));requireRule(item,'No unreserved display possessions remain');
  let raider=s.actors['demo-raider'];if(!raider){raider=makeActor('demo-raider','Simulated raider','~nec',C.HOME,C.HOME+'/keep',{x:3,z:-2});s.actors[raider.id]=raider;}
  Inv.moveQuantity(s,item.id,item.quantity,'backpack:'+raider.id,{owner:raider.owner});emit(s,'raid',`${Inv.definition(s,item).name} was taken from display. The vault was untouched.`,{stub:true});
 }else if(input.scenario==='correct-position') {
  const x=hero.position.x+.6;if(!World.collision(s,hero.position.map,x,hero.position.z))hero.position.x=x;emit(s,'correction','Simulated authoritative movement correction applied.',{stub:true});
 }else throw new Error('Unknown simulation scenario');
}
function intent(s,input) {
 const hero=s.actors[C.PLAYER];requireRule(input&&typeof input.type==='string','Missing command type');
 requireRule(s.created||['create','appearance','settings','demo'].includes(input.type),'Create your character first');
 switch(input.type) {
  case 'create':return createCharacter(s,input);
  case 'appearance':hero.appearance=validatedAppearance(input.appearance);emit(s,'appearance','Appearance updated; gameplay ratings are unchanged.');return;
  case 'respec':actorReady(s);requireRule(hero.world===C.HOME&&s.now-hero.lastCombat>4500,'Respec at home outside combat');Inv.checkAllocation(input.allocation);hero.allocation=clone(input.allocation);hero.archetype=input.archetype||hero.archetype;emit(s,'progress','Allocated points changed. Earned training and mastery were preserved.');return;
  case 'unlock':{actorReady(s);requireRule(['dual-wield','bash'].includes(input.ability),'Unknown mastery unlock');requireRule(!hero.unlocks.includes(input.ability)&&hero.masteryPoints>=1,'Earn a mastery point through practice first');hero.masteryPoints--;hero.unlocks.push(input.ability);emit(s,'progress','Mastery unlocked: '+input.ability);return;}
  case 'move':return move(s,input);
  case 'enter':return enter(s,input.object);
  case 'interact':return interact(s,input.object);
  case 'unlock-container':return unlock(s,input.object);
  case 'action':return Combat.queueAction(s,C.PLAYER,input.ability,input.target);
  case 'equip':actorReady(s);Inv.equip(s,C.PLAYER,input.item,input.slot);emit(s,'inventory','Equipment updated.');return;
  case 'unequip':{actorReady(s);const item=s.items[input.item];requireRule(item?.location.startsWith('equipped:'+C.PLAYER+':'),'Choose worn equipment');Inv.moveQuantity(s,item.id,1,'backpack:'+C.PLAYER);emit(s,'inventory','Equipment returned to the backpack.');return;}
  case 'consume':return Production.consumeItem(s,input.item);
  case 'repair':return Production.repair(s,input.item,input.station);
  case 'drop':return drop(s,input.item,input.quantity||1);
  case 'split':return split(s,input.item,input.quantity);
  case 'merge':return merge(s,input.item,input.other);
  case 'storage':return Commerce.moveStorage(s,input.item,input.quantity||1,input.destination,input.object);
  case 'harvest':return Production.harvest(s,input.node);
  case 'craft':return Production.beginJob(s,input.recipe,input.station);
  case 'cancel-job':return Production.cancelJob(s,input.job);
  case 'create-item':return Production.createItemDefinition(s,input);
  case 'upgrade':return upgrade(s,input.item);
  case 'travel':return Commerce.travel(s,input.world,!!input.acknowledged);
  case 'trade-start':return Commerce.startTrade(s,input.actor);
  case 'trade-offer':return Commerce.offer(s,input.actor||C.PLAYER,input.item,input.quantity);
  case 'trade-confirm':return Commerce.confirmTrade(s,C.PLAYER,input.revision);
  case 'trade-cancel':return Commerce.abortTrade(s);
  case 'policy':return Commerce.changePolicy(s,input.world||C.HOME,input);
  case 'respawn':return Commerce.respawn(s);
  case 'recover':return Commerce.recoverHost(s);
  case 'settle-recovery':return Commerce.settleRecovery(s,input.record,!!input.lost);
  case 'puzzle-start':return Challenges.startChallenge(s,input.object,input.kind);
  case 'puzzle-input':return Challenges.inputChallenge(s,input.input);
  case 'puzzle-hint':return Challenges.hintChallenge(s);
  case 'puzzle-surrender':return Challenges.surrenderChallenge(s);
  case 'editor-start':return Building.startEditor(s,input.map);
  case 'editor-close':s.editor=null;return;
  case 'editor-place':return Building.place(s,input);
  case 'editor-update':return Building.editObject(s,input.object,input);
  case 'editor-paint':return Building.paintTerrain(s,input.x,input.z,input.brush);
  case 'editor-undo':return Building.undo(s,!!input.redo);
  case 'editor-publish':return Building.publish(s);
  case 'editor-room':return Building.newRoom(s,input.name,input.kind);
  case 'editor-import':return Building.importBlueprint(s,input.blueprint);
  case 'demo':return simulate(s,input);
  case 'settings':{for(const [key,value]of Object.entries(input.values||{})){if(['sound','reducedMotion','showBoundaries','showCollision'].includes(key))s.settings[key]=!!value;else if(key==='zoom')s.settings.zoom=finite(value,.7,1.6,'Zoom');else if(key==='volume')s.settings.volume=finite(value,0,1,'Volume');else if(key==='delay')s.network.delay=integer(value,0,2000,'Simulated latency');}return;}
  default:throw new Error('Unknown game command');
 }
}
export function commandEnvelope(state,input) {return{protocol:1,id:'command-'+(state.commandSeq+1),seq:state.commandSeq+1,epoch:state.session.epoch,expected:state.actors[C.PLAYER].revision,intent:input};}
export function transition(original,command) {
 const fingerprint=JSON.stringify(command),old=original.receipts.find(r=>r.id===command?.id);
 if(old)return old.fingerprint===fingerprint?{state:original,result:{...old.result,duplicate:true}}:{state:original,result:{accepted:false,reason:'Command ID reused with different contents',revision:original.revision}};
 let state=clone(original),accepted=true,reason='accepted';
 try {
  requireRule(command?.protocol===1&&command.seq===original.commandSeq+1,'Stale or invalid command sequence');
  requireRule(command.epoch===original.session.epoch,'Stale session epoch');requireRule(command.expected===original.actors[C.PLAYER].revision,'Stale character revision');
  requireRule(typeof command.id==='string'&&command.id.length>0&&command.id.length<100,'Invalid command ID');intent(state,command.intent);
  const hero=state.actors[C.PLAYER],caps=Inv.derived(state,hero);hero.hp=Math.min(hero.hp,caps.hp);hero.mana=Math.min(hero.mana,caps.mana);hero.stamina=Math.min(hero.stamina,caps.stamina);Inv.validateLedger(state);
 }catch(error){state=clone(original);accepted=false;reason=error.message;}
 // Envelope errors do not consume a sequence; valid attempted gameplay commands do.
 const envelopeValid=command?.protocol===1&&typeof command.id==='string'&&command.id.length>0&&command.id.length<100&&command.seq===original.commandSeq+1&&command.epoch===original.session.epoch&&command.expected===original.actors[C.PLAYER].revision;
 if(envelopeValid){state.commandSeq++;state.actors[C.PLAYER].revision++;state.revision++;}
 const result={accepted,reason,revision:state.revision,actorRevision:state.actors[C.PLAYER].revision,seq:state.commandSeq,epoch:state.session.epoch,events:state.events.filter(e=>!original.events.some(old=>old.id===e.id))};
 if(envelopeValid){state.receipts.push({id:command.id,fingerprint,result});state.receipts=state.receipts.slice(-128);}
 return{state,result};
}
export function act(state,input) {return transition(state,commandEnvelope(state,input));}
export function advance(original,dt) {
 finite(dt,0,3600000,'Simulation time step');const s=clone(original);s.now+=dt;if(!s.created)return s;
 // Small combat steps are supplied by the adapter. Offline recovery resolves clocks
 // and reservations without replaying an unbounded number of animation frames.
 Combat.resolveCombat(s);Combat.advanceActors(s,Math.min(dt,1000));Production.advanceJobs(s);Challenges.advanceChallenge(s);
 if(s.events.at(-1)?.id!==original.events.at(-1)?.id)s.revision++;
 Inv.validateLedger(s);return s;
}
export function validateSave(s) {
 requireRule(s?.schema===C.SAVE_VERSION&&s.ruleVersion===C.RULE_VERSION,'Unsupported saved-state version');
 requireRule(s.actors?.[C.PLAYER]&&s.worlds?.[C.HOME]&&s.session,'Missing core game records');
 requireRule(Object.keys(s.maps||{}).length<=60&&Object.keys(s.actors).length<=400&&Object.keys(s.items||{}).length<=4000,'Save exceeds the local object budget');
 finite(s.now,0,1e15,'Saved time');integer(s.commandSeq,0,1e9,'Saved command sequence');
 integer(s.revision,0,1e9,'Saved revision');integer(s.nextId,0,1e12,'ID counter');integer(s.session.epoch,1,1e9,'Session epoch');integer(s.seed,0,4294967295,'Random seed');
 for(const [key,limit]of Object.entries({events:160,receipts:128,trainingReceipts:2048,scores:20,recoveries:1000}))requireRule(Array.isArray(s[key])&&s[key].length<=limit,'Invalid saved '+key);
 for(const key of ['definitions','jobs','reservations','caches'])requireRule(s[key]&&typeof s[key]==='object'&&!Array.isArray(s[key])&&Object.keys(s[key]).length<=4000,'Invalid saved '+key);
 requireRule(s.network&&typeof s.network.online==='boolean'&&typeof s.network.hostAvailable==='boolean'&&s.settings,'Missing client settings');integer(s.network.delay,0,2000,'Network delay');finite(s.settings.zoom,.7,1.6,'Zoom');finite(s.settings.volume,0,1,'Volume');
 for(const d of Object.values(s.definitions)){requireRule(typeof d.name==='string'&&d.name.length<=60&&['gear','decor'].includes(d.kind),'Invalid custom item definition');finite(d.weight,0,100,'Item weight');let budget=0;for(const [key,n]of Object.entries(d.mods||{})){requireRule(C.RATINGS.some(r=>r.id===key),'Unknown item rating');integer(n,0,6,'Item modifier');budget+=n;}requireRule(budget<=12,'Item modifier budget exceeded');}
 for(const world of Object.values(s.worlds)){requireRule(C.lookup(C.BIOMES,world.biome)&&world.policy&&Array.isArray(world.policy.bannedCreators)&&Array.isArray(world.policy.bannedVisitors),'Invalid world');requireRule(world.policy.bannedCreators.length<=64&&world.policy.bannedVisitors.length<=64,'Policy exceeds its limit');}
 for(const map of Object.values(s.maps)){requireRule(s.worlds[map.world]&&['exterior','interior'].includes(map.mode)&&Array.isArray(map.objects)&&map.objects.length<=180,'Invalid map');for(const o of map.objects){finite(o.x,-1536,1535,'Object X');finite(o.z,-1536,1535,'Object Z');requireRule(!o.door||s.maps[o.door.map],'Door references a missing map');}}
 for(const actor of Object.values(s.actors)){requireRule(s.worlds[actor.world]&&s.maps[actor.position?.map]&&s.maps[actor.position.map].world===actor.world,'Invalid actor location');finite(actor.position.x,-1536,1535,'Actor X');finite(actor.position.z,-1536,1535,'Actor Z');finite(actor.hp,0,100000,'Actor health');finite(actor.mana,0,100000,'Actor mana');finite(actor.stamina,0,100000,'Actor stamina');integer(actor.revision,0,1e9,'Actor revision');requireRule(Array.isArray(actor.effects)&&actor.effects.length<=20&&Array.isArray(actor.unlocks)&&Array.isArray(actor.milestones),'Invalid actor progression');for(const r of C.RATINGS)integer(actor.training[r.id],0,25,'Trained rating');Inv.checkAllocation(actor.monster?C.allocation('warrior'):actor.allocation);validatedAppearance(actor.appearance);if(actor.monster)requireRule(C.lookup(C.MONSTERS,actor.type),'Unknown monster');}
 if(s.editor){requireRule(s.maps[s.editor.map]?.world===C.HOME&&Array.isArray(s.editor.objects)&&s.editor.objects.length<=180,'Invalid builder draft');for(const o of s.editor.objects){finite(o.x,-1536,1535,'Draft X');finite(o.z,-1536,1535,'Draft Z');}}
 Inv.validateLedger(s);return true;
}
