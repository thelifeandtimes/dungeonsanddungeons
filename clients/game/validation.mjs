import {requireRule,integer} from './util.mjs';

export function validateCustomAssets(assets={}) {
 requireRule(assets&&typeof assets==='object'&&!Array.isArray(assets)&&Object.keys(assets).length<=8,'At most eight custom sprite sheets can be imported');
 for(const [key,asset] of Object.entries(assets)){
  requireRule(/^[A-Za-z0-9_-]{1,80}$/.test(key)&&asset&&typeof asset.name==='string'&&asset.name.length<=80,'Invalid custom sprite name');
  requireRule(typeof asset.image==='string'&&asset.image.startsWith('data:image/png;base64,')&&asset.image.length<2800000,'Invalid custom image');
  const binary=atob(asset.image.slice(22));requireRule(binary.length>=24&&[137,80,78,71,13,10,26,10].every((n,i)=>binary.charCodeAt(i)===n),'Custom sprite is not a PNG');
  const bytes=Uint8Array.from(binary.slice(0,24),c=>c.charCodeAt(0)),view=new DataView(bytes.buffer),w=view.getUint32(16),h=view.getUint32(20);
  requireRule(h===384&&w>=48&&w<=288&&w%48===0,'Custom sprite dimensions exceed the 48 px / eight-direction contract');
  integer(asset.frames,1,6,'Sprite frame count');integer(asset.fps,1,24,'Sprite frame rate');requireRule(asset.frames===w/48&&asset.cell===48&&asset.contract===1,'Sprite metadata does not match its PNG');
 }return true;
}
export function validatePending(game,pending) {
 if(!pending)return true;
 requireRule(pending.protocol===1&&typeof pending.id==='string'&&pending.id.length<100&&pending.intent&&typeof pending.intent.type==='string','Invalid pending command');
 integer(pending.seq,1,1e9,'Pending sequence');integer(pending.epoch,1,1e9,'Pending epoch');integer(pending.expected,0,1e9,'Pending actor revision');
 requireRule(game.receipts.some(r=>r.id===pending.id)||(pending.seq===game.commandSeq+1&&pending.epoch===game.session.epoch&&pending.expected===game.actors.hero.revision),'Pending command does not belong to this snapshot');return true;
}
