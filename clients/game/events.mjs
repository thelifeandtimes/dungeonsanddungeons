import {PLAYER,HOME} from './catalog.mjs';
import {requireRule,id} from './util.mjs';
export function emit(state,type,message,data={}) {
 const event={id:id(state,'event'),revision:state.revision+1,time:state.now,type,message,...data};
 state.events.push(event);state.events=state.events.slice(-160);return event;
}
export function actorReady(state,actor=state.actors[PLAYER],{combat=false}={}) {
 requireRule(actor?.alive,'Respawn before taking another action');
 requireRule(actor.activity!=='puzzle-bound','Resolve or surrender the escape challenge first');
 requireRule(actor.activity!=='ejected','This visitor session is being reconciled');
 requireRule(!actor.effects.some(e=>e.kind==='stun'&&e.until>state.now),'You are staggered');
 if(!combat)requireRule(!actor.pending,'Wait for your current action to resolve');return actor;
}
export function train(state,actorId,rating,receipt,amount=1) {
 const actor=state.actors[actorId];if(!actor||actor.monster||state.trainingReceipts.includes(receipt))return;
 state.trainingReceipts.push(receipt);state.trainingReceipts=state.trainingReceipts.slice(-2048);
 const day=Math.floor(state.now/86400000);if(actor.trainingDay!==day){actor.trainingDay=day;actor.dailyPractice=0;}
 if(actor.dailyPractice>=24||actor.training[rating]>=25)return;
 const gain=Math.min(amount,24-actor.dailyPractice);actor.dailyPractice+=gain;
 actor.practice[rating]=(actor.practice[rating]||0)+gain;
 const threshold=4+(actor.training[rating]||0)*2;
 if(actor.practice[rating]>=threshold){actor.practice[rating]-=threshold;actor.training[rating]=(actor.training[rating]||0)+1;actor.masteryPoints++;emit(state,'progress',`${actor.name} improved ${rating}.`);}
}
export function recordAcquisition(state,item,method) {
 if(!state.expedition||state.actors[PLAYER].world===HOME||!['harvest','raid','trade'].includes(method))return;
 state.expedition.acquisitions.push({id:item.id,definition:item.definition,method,world:state.actors[PLAYER].world});
 state.expedition.acquisitions=state.expedition.acquisitions.slice(-128);
}
