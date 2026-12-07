import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkDual,physicalChecks,amplitudeBudget,fixedSchedule} from './rrbr-amplitude-weighted-online.mjs';
test('exact weighted dual envelopes including fractional correlated query masses',()=>{
 const r=checkDual();assert.equal(r.schedules,1530);assert.equal(r.fractional,19530);assert.equal(r.dualExact,24);
});
test('state-dependent physical local commutator bound and extraction counterexample',()=>{
 const r=physicalChecks();assert.equal(r.tests,1024);assert.ok(r.physicalWins>0);assert.equal(r.extractionCounterexampleDefectSquared,.25);
});
test('strict numeric screens and zero Record mass',()=>{
 const t=1n<<128n;
 const a=amplitudeBudget({t,a:224n});assert.ok(a.bits>117&&a.bits<120);assert.equal(a.screenPassed,false);
 assert.equal(amplitudeBudget({t,a:224n,recordUpper:0n}).numerator,0n);
 assert.ok(amplitudeBudget({t,a:224n,recordUpper:1n<<20n}).bits>a.bits);
 assert.equal(fixedSchedule({h:t,r:0n,a:224n}).numerator,0n);
 assert.equal(a.pq128Demonstrated,false);
});
