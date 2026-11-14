import {ABILITIES,MONSTERS,PLAYER,lookup,RATINGS} from './catalog.mjs';
import {makeActor} from './actors.mjs';
import * as Inv from './inventory.mjs';
import {collision,lineOfSight} from './world.mjs';
import {requireRule,id,distance,clamp,random} from './util.mjs';
import {emit,train,actorReady} from './events.mjs';
import {death} from './commerce.mjs';

export function spawnMonster(state,mapId,type,x,z,{source=null,small=false,noReward=false}={}) {
 const spec=lookup(MONSTERS,type);requireRule(spec&&state.maps[mapId],'Invalid monster placement');
 const actor=makeActor(id(state,'monster'),spec.name,state.worlds[state.maps[mapId].world].owner,state.maps[mapId].world,mapId,{x,z,monster:true});
 actor.allocation=Object.fromEntries(RATINGS.map(r=>[r.id,0]));
 Object.assign(actor,{type,behavior:spec.behavior,sprite:spec.sprite,maxHp:Math.round(spec.health*(small?.45:1)),scale:spec.scale*(small?.65:1),
  power:spec.power,ability:spec.ability,resist:spec.resist,hidden:type==='stalker',source,small,noReward,phase:1,wardSuppressed:false,aiAt:state.now+700});
 actor.allocation.melee=spec.power;actor.allocation.ranged=spec.power;actor.allocation.magic=spec.power;
 actor.allocation.perception=3;actor.allocation.defense=type==='sentinel'?8:2;actor.allocation.block=type==='sentinel'?8:0;
 actor.hp=actor.maxHp;actor.mana=80;actor.stamina=80;state.actors[actor.id]=actor;return actor;
}
export function queueAction(state,actorId,abilityId,targetId=null) {
 const actor=actorReady(state,state.actors[actorId],{combat:true}),ability=lookup(ABILITIES,abilityId);
 requireRule(ability,'Unknown action');requireRule(!actor.pending&&actor.cooldownUntil<=state.now,'Action is recovering');
 const self=['guard','cleanse','conceal'].includes(ability.tag),target=state.actors[self?actorId:(targetId||(ability.tag==='heal'?actorId:''))];
 requireRule(target?.alive,'Choose a living target');requireRule(actor.position.map===target.position.map,'Target is in another scene');
 requireRule(target.activity!=='puzzle-bound','That participant is bound to an escape challenge');
 if(!['heal','guard','cleanse','conceal'].includes(ability.tag))requireRule(canHarm(state,actor,target),'That actor is friendly; enable the explicit PvP simulation to test an exchange');
 const caps=Inv.derived(state,actor),gear=Inv.activeEquipment(state,actorId),range=ability.id==='strike'?(Inv.definition(state,gear.main)?.range||ability.range):ability.range;
 if(!actor.monster) {
  if(ability.id==='shoot')requireRule(gear.main?.definition==='bow','Equip a bow for an aimed shot');
  if(ability.id==='guard'||ability.id==='bash')requireRule(gear.off?.definition==='shield','Equip a shield for that action');
  if(ability.unlock)for(const [key,value]of Object.entries(ability.unlock))requireRule(caps.ratings[key]>=value||actor.unlocks.includes(ability.id),`Requires ${value} ${key} or the mastery unlock`);
  if(target.hidden)requireRule(caps.ratings.perception>=6||distance(actor.position,target.position)<2,'That creature has not been revealed');
 }
 if(ability.tag==='conceal')requireRule(state.now-actor.lastCombat>4500,'You cannot vanish during combat');
 if(!self){requireRule(distance(actor.position,target.position)<=range+.1,'Target is out of range');requireRule(lineOfSight(state,actor.position.map,actor.position,target.position),'Line of sight is blocked');}
 const mana=Math.max(0,(ability.mana||0)-Math.floor(caps.ratings.intellect/8));
 requireRule(actor.mana>=mana&&actor.stamina>=(ability.stamina||0),'Not enough mana or stamina');
 actor.mana-=mana;actor.stamina-=ability.stamina||0;
 actor.pending={id:id(state,'action'),ability:abilityId,target:target.id,aim:{x:target.position.x,z:target.position.z},map:actor.position.map,started:state.now,due:state.now+ability.windup,recovery:Math.max(300,Math.round(ability.recovery*caps.recovery))};
 if(!['heal','guard','cleanse','conceal'].includes(ability.tag)) {actor.lastCombat=target.lastCombat=state.now;actor.effects=actor.effects.filter(e=>e.kind!=='conceal');actor.hidden=false;}
 emit(state,'action',`${actor.name} prepares ${ability.name.toLowerCase()}.`,{actor:actor.id,target:target.id,ability:ability.id});
}
export function canHarm(state,actor,target){return actor.id!==target.id&&(actor.monster!==target.monster||(!actor.monster&&state.network.pvpEnabled&&actor.owner!==target.owner));}
function practiceAgainst(state,actor,opponent,rating,amount=1){if(!actor.monster&&opponent.monster&&!opponent.noReward)train(state,actor.id,rating,`encounter:${opponent.id}:${actor.id}:${rating}`,amount);}
function facingBlock(target,attacker) {
 const dx=attacker.position.x-target.position.x,dz=attacker.position.z-target.position.z;
 const angle=target.heading*Math.PI/4;return dx*Math.sin(angle)-dz*Math.cos(angle)>0;
}
function damage(state,actor,target,ability) {
 const a=Inv.derived(state,actor),b=Inv.derived(state,target),gear=Inv.activeEquipment(state,actor.id);
 const roll=random(state),hit=clamp(a.hit-b.ratings.evasion*.006,.15,.98);
 if(roll>hit)return {amount:0,outcome:'miss'};
 const shield=Inv.activeEquipment(state,target.id).off?.definition==='shield'||target.behavior==='sentinel';
 const guarding=target.effects.some(e=>e.kind==='guard'&&e.until>state.now)||target.behavior==='sentinel';
 if(shield&&guarding&&facingBlock(target,actor)&&random(state)<clamp(.25+b.ratings.block*.025,.25,.8))return {amount:0,outcome:'block'};
 const critical=random(state)<a.crit,physical=ability.tag==='physical';
 const stat=physical?b.ratings.defense:b.ratings.warding;
 let mitigation=clamp(stat/(stat+45),0,.72);
 if(target.resist===ability.tag||(target.resist==='physical'&&physical))mitigation=Math.min(.85,mitigation+.22);
 if(target.behavior==='guardian'&&!target.wardSuppressed)mitigation=Math.min(.88,mitigation+.22);
 const weapon=Inv.definition(state,gear.main),base=ability.power+(a.ratings[ability.rating]||0)*1.6+(physical?(weapon?.power||0):0);
 const amount=Math.max(1,Math.round(base*(1-mitigation)*(critical?1.45+a.ratings.critPower*.015:1)));
 return{amount,outcome:critical?'critical':'hit'};
}
function effect(actor,kind,now,duration,amount=0,creators=null) {
 actor.effects=actor.effects.filter(e=>e.kind!==kind);actor.effects.push({kind,until:now+duration,amount,next:now+2000,...(creators?{creators:[...creators]}:{})});
}
function monsterRewards(state,actor) {
 if(actor.rewarded)return;actor.rewarded=true;
 if(!actor.noReward){const cache={id:id(state,'loot'),world:actor.world,map:actor.position.map,x:actor.position.x,z:actor.position.z,owner:actor.owner,cause:actor.name,created:state.now};state.caches[cache.id]=cache;
  Inv.mint(state,'tonic',1,'cache:'+cache.id,{issuer:actor.owner,creator:actor.owner,owner:actor.owner,source:{world:actor.world,monster:actor.id}});
  if(actor.type==='guardian')Inv.mint(state,'trophy',1,'cache:'+cache.id,{issuer:actor.owner,creator:actor.owner,owner:actor.owner,source:{world:actor.world,monster:actor.id}});
 }
 if(actor.lastAttacker===PLAYER&&!actor.noReward){const hero=state.actors[PLAYER];practiceAgainst(state,hero,actor,actor.lastRating||'melee',2);if(hero.alive){practiceAgainst(state,hero,actor,'vitality');practiceAgainst(state,hero,actor,'stamina');}}
}
export function resolveCombat(state) {
 const ready=Object.values(state.actors).filter(a=>a.alive&&a.pending?.due<=state.now).sort((a,b)=>a.pending.due-b.pending.due||a.id.localeCompare(b.id));
 // Resolve a simultaneous wave against living participants, then apply defeats.
 const impacts=[];
 for(const actor of ready) {
  const pending=actor.pending,ability=lookup(ABILITIES,pending.ability),target=state.actors[pending.target];actor.pending=null;actor.cooldownUntil=state.now+pending.recovery;
  if(pending.kind==='consume') {
   const item=state.items[pending.item],def=Inv.definition(state,item);
   if(item&&!Inv.policyProblem(state.worlds[actor.world],item)&&state.reservations[pending.id]) {
    Inv.consume(state,item.id,1,{reservation:pending.id});actor.lastConsumable=state.now;
    if(def.effect==='heal')actor.hp=Math.min(Inv.derived(state,actor).hp,actor.hp+def.amount);
    else if(def.effect==='mana')actor.mana=Math.min(Inv.derived(state,actor).mana,actor.mana+def.amount);
    else if(def.effect==='cleanse')actor.effects=actor.effects.filter(e=>!['poison','stun'].includes(e.kind));
    else {effect(actor,def.effect,state.now,def.duration,def.amount,item.creators);if(def.effect==='fed')effect(actor,'renewal',state.now,8000,3,item.creators);}
    emit(state,'inventory',`${actor.name} used ${def.name.toLowerCase()}.`);
   }else emit(state,'inventory','Consumable use cancelled because the item is no longer eligible.');
   delete state.reservations[pending.id];continue;
  }
  if(!target?.alive||target.position.map!==pending.map||actor.position.map!==pending.map)continue;
  if(ability.tag==='heal'){const before=target.hp;target.hp=Math.min(Inv.derived(state,target).hp,target.hp+ability.power+Inv.ratingValues(state,actor).magic);const opponent=state.actors[target.lastAttacker];if(target.hp>before&&opponent){practiceAgainst(state,actor,opponent,'recovery');practiceAgainst(state,actor,opponent,'magic');}emit(state,'combat',`${actor.name} mends ${target.name}.`);continue;}
  if(ability.tag==='guard'||ability.tag==='conceal'){effect(actor,ability.tag,state.now,ability.duration);continue;}
  if(ability.tag==='cleanse'){const wasAffected=actor.effects.some(e=>['poison','stun'].includes(e.kind));actor.effects=actor.effects.filter(e=>!['poison','stun'].includes(e.kind));const opponent=state.actors[actor.lastAttacker];if(wasAffected&&opponent)practiceAgainst(state,actor,opponent,'recovery');continue;}
  const range=ability.id==='strike'?(Inv.definition(state,Inv.activeEquipment(state,actor.id).main)?.range||ability.range):ability.range;
  const aim=ability.area?(pending.aim||target.position):target.position;
  if(distance(actor.position,aim)>range+.4||!lineOfSight(state,pending.map,actor.position,aim)){practiceAgainst(state,target,actor,'evasion');practiceAgainst(state,target,actor,'speed');emit(state,'combat',`${actor.name} misses as the target moves out of reach.`);continue;}
  const victims=ability.area?Object.values(state.actors).filter(a=>a.alive&&canHarm(state,actor,a)&&a.position.map===pending.map&&a.activity!=='puzzle-bound'&&distance(a.position,aim)<=ability.area):[target];
  if(ability.area&&!victims.includes(target)){practiceAgainst(state,target,actor,'evasion');practiceAgainst(state,target,actor,'speed');}
  for(const victim of victims)if(victim.activity!=='puzzle-bound')impacts.push({actor,victim,ability,...damage(state,actor,victim,ability),receipt:pending.id});
 }
 for(const impact of impacts) {
  const {actor,victim,ability,amount,outcome}=impact;victim.hp-=amount;victim.lastCombat=state.now;victim.lastAttacker=actor.id;victim.lastRating=ability.rating;victim.hidden=false;
  if(amount){practiceAgainst(state,actor,victim,ability.rating||'melee');practiceAgainst(state,actor,victim,'accuracy');practiceAgainst(state,actor,victim,ability.mana?'mana':'stamina');practiceAgainst(state,victim,actor,ability.tag==='physical'?'defense':'warding');}
  if(outcome==='critical'){practiceAgainst(state,actor,victim,'critChance');practiceAgainst(state,actor,victim,'critPower');}
  if(outcome==='block')practiceAgainst(state,victim,actor,'block');if(outcome==='miss')practiceAgainst(state,victim,actor,'evasion');
  if(amount&&ability.poison)practiceAgainst(state,victim,actor,'fortitude');if(amount&&ability.stun)practiceAgainst(state,victim,actor,'resolve');
  if(amount&&ability.poison)effect(victim,'poison',state.now,ability.poison,Math.max(1,4-Math.floor(Inv.ratingValues(state,victim).fortitude/6)));
  if(amount&&ability.stun)effect(victim,'stun',state.now,Math.max(250,ability.stun-Inv.ratingValues(state,victim).resolve*30));
  if(amount&&actor.effects.some(e=>e.kind==='venom'&&e.until>state.now))effect(victim,'poison',state.now,12000,3);
  if(amount){const weapon=Inv.equipment(state,actor.id).main;if(weapon?.durability>0)weapon.durability--;}
  actor.mastery[ability.id]=(actor.mastery[ability.id]||0)+(amount?1:0);
  emit(state,'combat',amount?`${actor.name} ${outcome==='critical'?'critically strikes':'hits'} ${victim.name} for ${amount}.`:`${victim.name}: ${outcome}.`,{actor:actor.id,target:victim.id,amount,outcome});
 }
 for(const actor of Object.values(state.actors))if(actor.alive&&actor.hp<=0){death(state,actor.id,'were defeated');if(actor.monster)monsterRewards(state,actor);}
}
export function advanceActors(state,dt) {
 const hero=state.actors[PLAYER];
 for(const actor of Object.values(state.actors)) {
  if(!actor.alive)continue;
  actor.effects=actor.effects.filter(e=>!e.creators?.some(c=>state.worlds[actor.world].policy.bannedCreators.includes(c)));
  for(const e of actor.effects)if(e.kind==='renewal'&&e.next<=Math.min(state.now,e.until)){const ticks=Math.min(30,Math.floor((Math.min(state.now,e.until)-e.next)/2000)+1);actor.hp=Math.min(Inv.derived(state,actor).hp,actor.hp+e.amount*ticks);e.next+=ticks*2000;}
  for(const e of actor.effects)if(e.kind==='poison'&&e.next<=Math.min(state.now,e.until)){const ticks=Math.min(30,Math.floor((Math.min(state.now,e.until)-e.next)/2000)+1);actor.hp-=e.amount*ticks;e.next+=ticks*2000;if(actor.hp<=0){death(state,actor.id,'succumbed to poison');if(actor.monster)monsterRewards(state,actor);break;}}
  actor.effects=actor.effects.filter(e=>e.until>state.now);
  if(!actor.alive)continue;
  const caps=Inv.derived(state,actor);actor.stamina=Math.min(caps.stamina,actor.stamina+dt*.006);actor.mana=Math.min(caps.mana,actor.mana+dt*.0015);
  if(state.now-actor.lastCombat>7000)actor.hp=Math.min(caps.hp,actor.hp+dt*(.0006+caps.ratings.recovery*.00008));
  if((!actor.monster&&!actor.hostileController)||actor.position.map!==hero.position.map||!hero.alive||hero.activity==='puzzle-bound'||actor.aiAt>state.now)continue;
  actor.aiAt=state.now+500;
  const dist=distance(actor.position,hero.position),concealed=hero.effects.some(e=>e.kind==='conceal');
  if(dist<=9&&concealed&&dist>2.2)practiceAgainst(state,hero,actor,'stealth');
  if(dist>9||(concealed&&dist>2.2)||!lineOfSight(state,actor.position.map,actor.position,hero.position))continue;
  if(actor.hidden&&Inv.ratingValues(state,hero).perception>=6){actor.hidden=false;practiceAgainst(state,hero,actor,'perception');}
  const dx=hero.position.x-actor.position.x,dz=hero.position.z-actor.position.z;
  actor.heading=(Math.round(Math.atan2(dx,-dz)/(Math.PI/4))+8)%8;
  if(actor.behavior==='guardian'&&actor.hp<actor.maxHp*.5&&actor.phase===1){actor.phase=2;actor.resist='physical';actor.ability='ember';emit(state,'combat','The rune guardian enters its second phase. Its ward shifts to physical resistance.');}
  if(actor.behavior==='slime'&&actor.hp<actor.maxHp*.5&&!actor.split&&!actor.small){actor.split=true;for(const sign of [-1,1])spawnMonster(state,actor.position.map,'slime',actor.position.x+sign,actor.position.z,{small:true,noReward:true});emit(state,'combat','The mire slime splits.');}
  if(actor.pending||actor.cooldownUntil>state.now)continue;
  const ranged=['ranged','mage','guardian'].includes(actor.behavior),preferred=ranged?6:1.6;
  let movement=dist>preferred?1:ranged&&dist<3?-1:0;
  if(movement&&dist>.1){const nx=actor.position.x+dx/dist*.65*movement,nz=actor.position.z+dz/dist*.65*movement;if(!collision(state,actor.position.map,nx,nz)){actor.position.x=nx;actor.position.z=nz;}}
  if(distance(actor.position,hero.position)<=lookup(ABILITIES,actor.ability).range)try{queueAction(state,actor.id,actor.ability,PLAYER);}catch{}
 }
}
