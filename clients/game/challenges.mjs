import {PLAYER,HOME} from './catalog.mjs';
import {createPuzzle,puzzleInput,puzzleHint,puzzleDefinition} from './puzzles.mjs';
import {findObject,nearObject} from './world.mjs';
import {requireRule,id} from './util.mjs';
import {emit,actorReady,train} from './events.mjs';
import {death,respawn,recoverHost} from './commerce.mjs';
import * as Inv from './inventory.mjs';

export function startChallenge(state,objectId,kind=null) {
 const actor=actorReady(state),object=findObject(state,objectId);requireRule(object?.puzzle&&object.map===actor.position.map&&nearObject(actor,object),'Use a nearby arcade or puzzle seal');
 requireRule(!state.challenge||state.challenge.status!=='active','Finish or surrender the current challenge first');
 const mode=object.escape?'escape':'arcade';
 if(mode==='escape')requireRule(state.now-actor.lastCombat>4500,'An escape challenge cannot be entered during combat');
 const definition=mode==='arcade'&&kind?puzzleDefinition(kind,{...object.puzzle.parameters,seed:object.puzzle.seed}):object.puzzle;
 state.challenge=createPuzzle(definition,{id:id(state,'challenge'),mode,now:state.now,map:object.map,consoleId:object.id,doorId:object.doorId,raidId:state.expedition?.id||'home-session-'+state.session.epoch});
 actor.activity=mode==='escape'?'puzzle-bound':'arcade';
 emit(state,'puzzle',mode==='escape'?'Escape seal engaged. Solve it or surrender your carried loadout.':'Arcade session started. Combat continues around the console.');
}
function resolve(state) {
 const p=state.challenge,actor=state.actors[PLAYER];if(!p||p.resolved)return;
 if(p.status==='won') {
  p.resolved=true;p.receipt=id(state,'puzzle-receipt');actor.activity='exploring';
  if(p.mode==='escape') {
   requireRule(p.raidId===(state.expedition?.id||'home-session-'+state.session.epoch),'This receipt belongs to a different expedition');
   const door=state.maps[p.map]?.objects.find(o=>o.id===p.doorId);if(door)door.locked=false;
   emit(state,'puzzle','Escape challenge completed. Its bound door is unlocked.',{receipt:p.receipt});
  }else {
   p.score=Math.max(10,Math.floor(1000-(state.now-p.start)/1000*3-p.moves*3-p.hints*50));
   state.scores.push({kind:p.kind,score:p.score,name:actor.name,time:state.now});state.scores.sort((a,b)=>b.score-a.score);state.scores=state.scores.slice(0,20);
   emit(state,'puzzle',`Arcade completed: ${p.score} points.`,{receipt:p.receipt});
  }
  train(state,PLAYER,'intellect',p.id,1);
 }else if(p.status==='lost'||p.status==='expired') {
  p.resolved=true;
  if(p.mode==='escape'){const kind=p.status;death(state,PLAYER,kind==='expired'?'ran out of time in the escape seal':'exhausted the escape attempts');respawn(state);emit(state,'puzzle','Escape failure restored control at home and forfeited the carried loadout.');}
  else {actor.activity='exploring';emit(state,'puzzle','Arcade attempt ended. You can try another game.');}
 }
}
export function inputChallenge(state,input) {
 const p=state.challenge;requireRule(p?.status==='active','No active puzzle');requireRule(state.actors[PLAYER].position.map===p.map,'Return to the puzzle’s scene before continuing');
 puzzleInput(p,input,state.now);p.highlight=null;resolve(state);
}
export function hintChallenge(state) {
 const p=state.challenge,actor=state.actors[PLAYER];requireRule(p?.status==='active','No active puzzle');
 requireRule(p.hints<4,'Hint budget exhausted');requireRule(actor.mana>=3,'A hint costs 3 mana');
 const r=Inv.ratingValues(state,actor);requireRule(r.intellect>=2||r.perception>=2,'Train Intellect or Perception to purchase hints');
 const hint=puzzleHint(p);actor.mana-=3;p.hints++;p.highlight=hint.input;emit(state,'puzzle',hint.text);
}
export function surrenderChallenge(state) {
 const p=state.challenge;requireRule(p?.status==='active','No active challenge');
 if(p.mode==='escape'){p.status='surrendered';death(state,PLAYER,'surrendered the escape challenge');respawn(state);emit(state,'puzzle','Surrender forfeited the expedition backpack and equipment. The home vault remains safe.');}
 else {p.status='cancelled';p.resolved=true;state.actors[PLAYER].activity='exploring';emit(state,'puzzle','Arcade session closed.');}
}
export function advanceChallenge(state) {
 if(state.challenge?.status==='active'&&state.challenge.deadline<=state.now){state.challenge.status='expired';resolve(state);}
}
