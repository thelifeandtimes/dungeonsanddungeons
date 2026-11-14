import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validatePng, validatePack, commonClips, MAX_PNG_BYTES} from './contract.mjs';

const idle = new Uint8Array(readFileSync(new URL('./assets/masculine/torso/navy/idle.png', import.meta.url)));
const data = 'data:image/png;base64,' + Buffer.from(idle).toString('base64');
const pack = () => ({format:'lpc-viewer-character-v1',name:'Test',rig:'masculine',cellSize:64,
  anchor:[32,63],directions:['north','west','south','east'],clips:{idle:data},
  credits:[{asset:'Shirt',authors:['Eliza Wyatt'],license:'OGA-BY-3.0',licenseUrl:'https://static.opengameart.org/OGA-BY-3.0.txt',source:'https://github.com/ElizaWy/LPC'}],changes:'Composited into aligned animation sheets.'});

test('PNG admission checks real bytes and exact animation dimensions before decode', () => {
  assert.deepEqual(validatePng(idle,'idle'),{width:192,height:256});
  assert.throws(()=>validatePng(idle,'walk'),/expected 512/);
  assert.throws(()=>validatePng(new TextEncoder().encode('<svg>'+' '.repeat(50)),'idle'),/must be a PNG/);
  assert.throws(()=>validatePng(new Uint8Array(MAX_PNG_BYTES+1),'idle'),/smaller than 1 MiB/);
  const changed=idle.slice();new DataView(changed.buffer).setUint32(20,1000000);
  assert.throws(()=>validatePng(changed,'idle'),/expected/);
});

test('character packs retain credits and require the same facing and anchor conventions', () => {
  const {clips:actualClips,...actual}=validatePack(pack());
  const {clips:expectedClips,...expected}=pack();
  assert.deepEqual(actual,expected);assert.ok(actualClips.idle===expectedClips.idle);
  const facing=pack();facing.directions=['south','west','north','east'];assert.throws(()=>validatePack(facing),/compatible/);
  const anchor=pack();anchor.anchor=[0,0];assert.throws(()=>validatePack(anchor),/compatible/);
  const unknown=pack();unknown.clips.dance=data;assert.throws(()=>validatePack(unknown),/Unsupported/);
});

test('untrusted packs cannot load remote resources or executable credit links', () => {
  const remote=pack();remote.clips.idle='https://example.com/tracking.png';assert.throws(()=>validatePack(remote),/embedded PNG/);
  const link=pack();link.credits[0].source='javascript:alert(1)';assert.throws(()=>validatePack(link),/HTTP/);
  const name=pack();name.name='x'.repeat(161);assert.throws(()=>validatePack(name),/160/);
});

test('missing animations remain unavailable when combining imported layers', () => {
  assert.deepEqual(commonClips([{clips:{idle:1,walk:1,run:1}},{clips:{idle:1}}]),['idle']);
  assert.deepEqual(commonClips([{clips:{idle:1}},{clips:{walk:1}}]),[]);
  assert.deepEqual(commonClips([]),[]);
});
