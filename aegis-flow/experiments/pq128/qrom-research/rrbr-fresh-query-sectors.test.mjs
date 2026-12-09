import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checks,conditionalBudget,worstPhysical} from './rrbr-fresh-query-sectors.mjs';
test('exact label-sector identity, fresh/revisit interference and known-output bound',()=>{
 const r=checks();assert.equal(r.tests,1280);assert.equal(r.knownTests,1280);assert.equal(r.physical,640);assert.ok(r.maxDiff<1e-10);assert.ok(r.maxKnownScaled<=16);
 assert.ok(r.examples.at(-1).worstCoefficient>11.97);
});
test('conditional known-output bound is not a universal reachability theorem',()=>{
 const t=1n<<128n,b=conditionalBudget({slots:t,goodMass:t,badFirstMoment:0n,badSecondMoment:0n});
 assert.equal(b.bits,252);assert.equal(b.knownOutputFlagAssumed,true);assert.equal(b.pq128Demonstrated,false);
});
