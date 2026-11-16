// Physical scene layout in metres. Map 2 refines movement to one metre while
// retaining the original scene dimensions and every old saved cell center.
export const CELL=1;
export const SUBDIVISION=3;
export const LEGACY_ZONES={outdoor:{width:12,height:10,name:'Fortress grounds'},keep:{width:8,height:8,name:'The keep'},dungeon:{width:8,height:8,name:'The old dungeon'}};
export const ZONES=Object.fromEntries(Object.entries(LEGACY_ZONES).map(([key,m])=>[key,{...m,width:m.width*SUBDIVISION,height:m.height*SUBDIVISION}]));
export const refine=n=>n*SUBDIVISION+1;
export function worldPoint(zone,x,y){const m=ZONES[zone];return{x:(x-(m.width-1)/2)*CELL,z:(y-(m.height-1)/2)*CELL};}
export function gridPoint(zone,x,z){const m=ZONES[zone];return{x:Math.round(x/CELL+(m.width-1)/2),y:Math.round(z/CELL+(m.height-1)/2)};}
export function doors(zone){return zone==='outdoor'?[{id:'keep-door',name:'Enter the keep',x:16,y:10,op:'enter',to:'keep'},{id:'dungeon-door',name:'Descend into the dungeon',x:25,y:10,op:'enter',to:'dungeon'}]:[{id:'exit-door',name:'Return to the grounds',x:4,y:4,op:'exit',to:'outdoor'}];}
// Used only to reconstruct the existing artwork's placement, never collision.
export function legacyBlocked(zone,x,y){return zone==='outdoor'?(x===0||y===0||x>=11||y>=9||(x>=5&&x<=7&&y===4)||(x>=4&&x<=6&&y===2)):(x===0||y===0||x>=7||y>=7||(x>=3&&x<=4&&y===3));}
export function legacyTiles(zone){const m=LEGACY_ZONES[zone];return Array.from({length:m.width*m.height},(_,i)=>{const gx=i%m.width,gy=Math.floor(i/m.width);return{gx,gy,...worldPoint(zone,refine(gx),refine(gy)),blocked:legacyBlocked(zone,gx,gy)};});}
