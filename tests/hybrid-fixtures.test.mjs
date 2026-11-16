import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {replay,canonical,claim} from '../clients/network/rules.mjs';
const fixtures=JSON.parse(readFileSync(new URL('../protocol/fixtures/hybrid-v2.json',import.meta.url)));
for(const fixture of fixtures.cases)test('portable hybrid: '+fixture.name,()=>{
 const before=structuredClone(fixture.world);
 if(fixture.reason==='accepted'){const result=replay(fixture.world,fixture.batch);assert.equal(canonical(claim(result.state)),canonical(fixture.batch.claim));assert.equal(result.state.tick,fixture.batch.endTick);}
 else assert.throws(()=>replay(fixture.world,fixture.batch),new RegExp('^Error: '+fixture.reason+'$'));
 assert.deepEqual(fixture.world,before,'replay must not mutate its committed input');
});
