import {RATINGS,allocation} from './catalog.mjs';
export function makeActor(id,name,owner,world,map,{archetype='warrior',x=12,z=21,monster=false}={}) {
 return {id,name,owner,world,position:{map,x,z},heading:4,archetype,allocation:allocation(archetype),
  training:Object.fromEntries(RATINGS.map(r=>[r.id,0])),practice:{},trainingDay:0,dailyPractice:0,masteryPoints:0,
  unlocks:archetype==='rogue'?['dual-wield']:[],mastery:{},milestones:[],effects:[],activity:'exploring',alive:true,
  hp:120,mana:60,stamina:70,pending:null,cooldownUntil:0,lastCombat:-100000,revision:0,monster,
  appearance:{preset:2,body:'Body_B',parts:{}},lastConsumable:-100000};
}
