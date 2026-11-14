import {requireRule,hash,integer} from './util.mjs';

export function puzzleDefinition(kind,parameters={}) {
 requireRule(['memory','sliding','circuit','tactical'].includes(kind),'Unknown puzzle kind');
 const length=parameters.length??4,seconds=parameters.seconds??120,attempts=parameters.attempts??3;
 integer(length,3,6,'Sequence length');integer(seconds,30,300,'Time limit');integer(attempts,1,5,'Attempts');
 return {kind,version:1,parameters:{length,seconds,attempts},seed:integer(parameters.seed??42,0,1000000,'Seed')};
}
export function createPuzzle(definition,{id,mode='arcade',now=0,map,consoleId,doorId,raidId}) {
 const d=puzzleDefinition(definition.kind,{...definition.parameters,seed:definition.seed});
 const p={...d,id,mode,map,consoleId,doorId,raidId,status:'active',start:now,deadline:now+d.parameters.seconds*1000,
   attempts:d.parameters.attempts,inputs:[],moves:0,hints:0,revealUntil:now+3500,progress:0};
 if(p.kind==='memory')p.sequence=Array.from({length:d.parameters.length},(_,i)=>Math.floor(hash(d.seed,i)*4));
 if(p.kind==='sliding') {
   p.tiles=[1,2,3,4,5,6,7,8,0];let old=-1;
   for(let i=0;i<12;i++){const blank=p.tiles.indexOf(0),neighbors=adjacent(blank,3).filter(x=>x!==old),next=neighbors[Math.floor(hash(p.seed,i,8)*neighbors.length)];[p.tiles[blank],p.tiles[next]]=[p.tiles[next],0];old=blank;}
   if(p.tiles.join()===SOLVED.join())[p.tiles[7],p.tiles[8]]=[p.tiles[8],p.tiles[7]];
 }
 if(p.kind==='circuit') {p.masks=[3,6,12,10,9,3,6,5,9];p.rotations=Array.from({length:9},(_,i)=>Math.floor(hash(p.seed,i,20)*4));}
 if(p.kind==='tactical') {p.cell=20;p.hasKey=false;p.key=12;p.exit=4;p.walls=[16,13];p.watched=[1,6,11];}
 return p;
}
const SOLVED=[1,2,3,4,5,6,7,8,0];
export function adjacent(cell,width) {
 const x=cell%width,y=Math.floor(cell/width),a=[];
 if(x>0)a.push(cell-1);if(x<width-1)a.push(cell+1);if(y>0)a.push(cell-width);if(y<width-1)a.push(cell+width);return a;
}
export function rotateMask(mask,turns) {for(let i=0;i<turns%4;i++)mask=((mask<<1)&15)|(mask>>3);return mask;}
export function circuitPath(p) {
 const start=3,masks=p.masks.map((m,i)=>rotateMask(m,p.rotations[i]));
 if(!(masks[start]&8))return [];
 const visited=new Set([start]),queue=[start];
 const directions=[[-3,1,4],[1,2,8],[3,4,1],[-1,8,2]];
 while(queue.length){const cell=queue.shift();if(cell===5&&(masks[cell]&2))return [...visited];
   for(const [delta,bit,other]of directions){const next=cell+delta;if(next<0||next>8||Math.abs(next%3-cell%3)>1||visited.has(next))continue;
     if(masks[cell]&bit&&masks[next]&other){visited.add(next);queue.push(next);}}
 }return [];
}
export function puzzleInput(p,input,now) {
 requireRule(p.status==='active','This puzzle has already resolved');
 requireRule(now<p.deadline,'The challenge deadline has passed');
 integer(input,0,p.kind==='memory'?3:p.kind==='tactical'?24:8,'Puzzle input');
 p.inputs.push(input);if(p.inputs.length>256)throw new Error('Puzzle input budget exhausted');p.moves++;
 if(p.kind==='memory') {
   requireRule(now>=p.revealUntil,'Watch the sequence before entering it');
   if(input===p.sequence[p.progress])p.progress++;else{p.attempts--;p.progress=0;p.revealUntil=now+2200;}
   if(p.progress===p.sequence.length)p.status='won';
 }else if(p.kind==='sliding') {
   const blank=p.tiles.indexOf(0);requireRule(adjacent(blank,3).includes(input),'Choose a tile next to the empty space');
   [p.tiles[blank],p.tiles[input]]=[p.tiles[input],0];if(p.tiles.join()===SOLVED.join())p.status='won';
 }else if(p.kind==='circuit') {
   p.rotations[input]=(p.rotations[input]+1)%4;if(circuitPath(p).length)p.status='won';
 }else {
   requireRule(adjacent(p.cell,5).includes(input),'Move one square at a time');requireRule(!p.walls.includes(input),'A wall blocks that square');
   if(p.watched.includes(input)){p.attempts--;p.cell=20;p.hasKey=false;}else{p.cell=input;if(input===p.key)p.hasKey=true;if(input===p.exit&&p.hasKey)p.status='won';}
 }
 if(p.attempts<=0)p.status='lost';
 return p.status;
}
function slidingHint(tiles) {
 const goal=SOLVED.join(),heuristic=t=>t.reduce((sum,n,i)=>sum+(n?Math.abs(i%3-(n-1)%3)+Math.abs(Math.floor(i/3)-Math.floor((n-1)/3)):0),0);
 const pending=[{tiles:[...tiles],g:0,first:null,f:heuristic(tiles)}],seen=new Map();let work=0;
 while(pending.length&&work++<30000){pending.sort((a,b)=>a.f-b.f);const n=pending.shift(),key=n.tiles.join();if(key===goal)return n.first;
   if((seen.get(key)??Infinity)<=n.g)continue;seen.set(key,n.g);const blank=n.tiles.indexOf(0);
   for(const move of adjacent(blank,3)){const next=[...n.tiles];[next[blank],next[move]]=[next[move],0];pending.push({tiles:next,g:n.g+1,first:n.first??move,f:n.g+1+heuristic(next)});}
 }throw new Error('This layout exceeds the bounded solver budget');
}
export function puzzleHint(p) {
 if(p.kind==='memory')return {input:p.sequence[p.progress],text:'The next rune glows in the panel.'};
 if(p.kind==='sliding')return {input:slidingHint(p.tiles),text:'Move the highlighted tile.'};
 if(p.kind==='circuit') {
   const route=[3,4,1,2,5];const cell=route.find(i=>rotateMask(p.masks[i],p.rotations[i])!==p.masks[i]);
   return {input:cell??3,text:'Rotate the highlighted conduit toward the original route.'};
 }
 const queue=[{cell:p.cell,key:p.hasKey,first:null}],seen=new Set();
 while(queue.length){const n=queue.shift(),k=n.cell+':'+n.key;if(seen.has(k))continue;seen.add(k);if(n.cell===p.exit&&n.key)return{input:n.first,text:'Move to the highlighted safe square.'};
   for(const cell of adjacent(n.cell,5))if(!p.walls.includes(cell)&&!p.watched.includes(cell))queue.push({cell,key:n.key||cell===p.key,first:n.first??cell});}
 throw new Error('No reachable solution');
}
export function validatePuzzle(definition) {
 const p=createPuzzle(definition,{id:'validation',now:0});
 if(p.kind==='sliding')slidingHint(p.tiles);
 if(p.kind==='tactical')puzzleHint(p);
 if(p.kind==='circuit')requireRule(circuitPath({...p,rotations:Array(9).fill(0)}).length>0,'Circuit has no solution');
 return true;
}
