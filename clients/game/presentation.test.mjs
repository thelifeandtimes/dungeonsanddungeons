// Presentation predictions must agree with the engine, and must never mutate state.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,act} from './engine.mjs';
import {mint,at} from './inventory.mjs';
import * as P from './presentation.mjs';

const fresh=(archetype='warrior')=>act(createState({now:1_700_000_000_000}),{type:'create',name:'Tester',archetype,biome:'mountain'}).state;
const run=(s,input)=>{const r=act(s,input);return{s:r.state,r:r.result};};

test('verbs name the one primary action of each target kind', () => {
 const s=fresh();
 assert.equal(P.verbFor(s,{kind:'object',id:'hearth/exterior:keep'}),'Enter keep');
 assert.equal(P.verbFor(s,{kind:'object',id:'hearth/exterior:workbench'}),'Craft here');
 assert.equal(P.verbFor(s,{kind:'object',id:'hearth/keep:vault'}),'Open vault');
 assert.equal(P.verbFor(s,{kind:'object',id:'hearth/dungeon:chest'}),'Unlock');
 assert.equal(P.verbFor(s,{kind:'object',id:'hearth/dungeon:trap'}),'Attempt seal');
 assert.equal(P.verbFor(s,{kind:'actor',id:'trader-hearth'}),'Trade');
 assert.equal(P.verbFor(s,{kind:'node',id:'node:hearth:0:0:3'}),'Gather');
 assert.equal(P.verbFor(s,{kind:'object',id:'hearth/exterior:wall-left'}),null,'scenery offers no verb');
 assert.equal(P.verbFor(s,{kind:'actor',id:'hero'}),null);
});

test('proximity reports reach the same way the controller approaches', () => {
 const s=fresh();
 const far=P.proximity(s,{kind:'object',id:'hearth/exterior:workbench'});
 assert.equal(far.inReach,false);assert.match(far.label,/m away/);
 s.actors.hero.position={...s.actors.hero.position,x:2,z:13.5};
 assert.equal(P.proximity(s,{kind:'object',id:'hearth/exterior:workbench'}).inReach,true);
 assert.equal(P.proximity(s,{kind:'object',id:'hearth/keep:vault'}).elsewhere,true);
});

test('ability hints explain gear, cost, target and range without changing state', () => {
 const s=fresh(),before=JSON.stringify(s);
 assert.equal(P.abilityHint(s,'shoot',null).state,'gear','warrior has no bow');
 assert.equal(P.abilityHint(s,'strike',null).state,'no-target');
 assert.equal(P.abilityHint(s,'guard',null).state,'ready','shield-bearing self action');
 assert.equal(JSON.stringify(s),before,'hints are read-only');
 s.actors.hero.mana=0;assert.equal(P.abilityHint(s,'mend',null).state,'short');
 s.actors.hero.cooldownUntil=s.now+1500;assert.equal(P.abilityHint(s,'strike',null).state,'cooldown');
});

test('gear comparison shows deltas, displaced items and unmet requirements', () => {
 let s=fresh();
 const bow=mint(s,'bow',1,'backpack:hero'),c=P.compareGear(s,bow.id);
 assert.equal(c.slot,'main');
 assert.deepEqual(c.displaced.map(i=>i.definition).sort(),['shield','sword'],'two hands displace main and shield');
 const delta=Object.fromEntries(c.deltas.map(d=>[d.rating,d.delta]));
 assert.equal(delta.ranged,4);assert.equal(delta.melee,-3);assert.equal(delta.block,-5);
 const mage=fresh('mage'),great=mint(mage,'greatsword',1,'backpack:hero');
 assert.ok(P.compareGear(mage,great.id).unmet.some(u=>u.rating==='melee'),'requirement is surfaced before equipping');
 const r=act(mage,{type:'equip',item:great.id});assert.equal(r.result.accepted,false,'engine agrees');
 assert.equal(P.compareGear(s,'missing-item'),null,'unknown item ids yield no comparison');
});

test('placement preview mirrors draft validation: bounds, overlap, possessions and entry', () => {
 let {s}=run(fresh(),{type:'editor-start',map:'hearth/keep'});
 assert.equal(P.previewPlacement(s,{part:'chair',x:4,z:2}).valid,false,'no carried chair yet');
 assert.match(P.previewPlacement(s,{part:'wall',x:0,z:-.3}).reason,/Overlaps/);
 assert.match(P.previewPlacement(s,{part:'pillar',x:20,z:0}).reason,/Outside the room/);
 assert.match(P.previewPlacement(s,{part:'pillar',x:0,z:5.8}).reason,/recovery entry/);
 assert.equal(P.previewPlacement(s,{part:'keep',x:0,z:0}).valid,false,'wrong map mode');
 const ok=P.previewPlacement(s,{part:'pillar',x:5,z:2});assert.equal(ok.valid,true);assert.match(ok.reason,/stone/);
 // A valid preview publishes; an overlapping one is refused by the engine too.
 ({s}=run(s,{type:'editor-place',part:'pillar',x:5,z:2,rotation:0}));
 assert.equal(run(s,{type:'editor-publish'}).r.accepted,true);
 ({s}=run(fresh(),{type:'editor-start',map:'hearth/keep'}));
 ({s}=run(s,{type:'editor-place',part:'wall',x:0,z:-.3,rotation:0}));
 const refused=run(s,{type:'editor-publish'}).r;assert.equal(refused.accepted,false);assert.match(refused.reason,/overlaps/);
});

test('draft summary totals publish cost against carried materials', () => {
 let {s}=run(fresh(),{type:'editor-start',map:'hearth/keep'});
 assert.equal(P.draftSummary(s).validation.ok,true);
 for(let i=0;i<6;i++)({s}=run(s,{type:'editor-place',part:'wall',x:-7+i*0.01,z:-7+i*4>6?6:-7+i*0,rotation:0}));
 const sum=P.draftSummary(s);assert.equal(sum.changes,6);assert.equal(sum.cost.stone,18);
 assert.equal(sum.have.stone,14);assert.equal(sum.validation.ok,false);
 const draft=s.editor.objects.length;P.draftSummary(s);assert.equal(s.editor.objects.length,draft,'summary is read-only');
});

test('outcome states keep pending, accepted, rejected and replayed distinct', () => {
 assert.equal(P.outcomeState({accepted:true}),'accepted');
 assert.equal(P.outcomeState({accepted:true,duplicate:true}),'replayed');
 assert.equal(P.outcomeState({accepted:false,pending:true}),'pending');
 assert.equal(P.outcomeState({accepted:false,reason:'x'}),'rejected');
 assert.equal(P.intentLabel({type:'action',ability:'ember'}),'Ember burst');
 assert.equal(P.intentLabel({type:'storage',destination:'vault'}),'Deposit in vault');
 assert.ok(at);
});

test('intent tree groups actions by intent and aims attacks without changing state', () => {
 const s=fresh(),before=JSON.stringify(s);
 const tree=P.intentTree(s,{nearby:[],selection:null});
 assert.deepEqual(tree.map(b=>b.id),['items','gather','attack','interact','support']);
 const attack=tree.find(b=>b.id==='attack');
 assert.deepEqual(attack.children.map(c=>c.ability),['strike','bash','shoot','ember'],'melee, ranged and magic attacks');
 assert.equal(attack.children.find(c=>c.ability==='shoot').state,'gear','warrior has no bow');
 assert.equal(attack.children[0].run.target,null,'no foe nearby');
 assert.equal(tree.find(b=>b.id==='gather').state,'empty','nothing to gather without nearby nodes');
 assert.ok(tree.find(b=>b.id==='items').children.every(c=>c.run.kind==='consume'),'items are carried consumables');
 const foe={pick:{kind:'actor',id:'trader-hearth'},distance:3};
 assert.equal(P.attackTarget(s,{nearby:[foe]}),null,'traders are never auto-targeted');
 const node={pick:{kind:'node',id:'node:hearth:0:0:3'},distance:6,name:'Node'};
 const gather=P.intentTree(s,{nearby:[node,foe]}).find(b=>b.id==='gather');
 assert.equal(gather.children[0].run.pick.kind,'node');
 assert.equal(P.intentTree(s,{nearby:[node,foe]}).find(b=>b.id==='interact').children[0].label,'Trade');
 assert.equal(JSON.stringify(s),before,'deriving the tree is read-only');
});
