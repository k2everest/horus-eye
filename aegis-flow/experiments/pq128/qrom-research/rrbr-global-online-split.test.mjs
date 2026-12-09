import {test} from 'node:test';
import assert from 'node:assert/strict';
import {splitChecks,fixedScheduleBudget,superpositionBudget} from './rrbr-global-online-split.mjs';
test('global Split involution, exact Record conjugation and relative order three',()=>{
 const r=splitChecks();assert.equal(r.involutions,2304);assert.equal(r.conjugations,9216);assert.equal(r.cubes,20736);assert.equal(r.entries,132300);assert.ok(r.nonzero>0);
});
test('online metric budgets distinguish active-root envelope from arbitrary Record support',()=>{
 const q=1n<<128n,a=fixedScheduleBudget({q,R:224n}),b=superpositionBudget({t:q,w:q,rootsPerKey:224n});
 assert.ok(a.bits>123.99&&a.bits<124.01);assert.ok(b.bits>117&&b.bits<118);
 assert.equal(a.screenPassed,false);assert.equal(b.screenPassed,false);
 assert.equal(a.pq128Demonstrated,false);assert.equal(b.fullBcsCompositionProved,false);
 assert.equal(fixedScheduleBudget({q:0n,R:224n}).numerator,0n);
 assert.equal(superpositionBudget({t:q,w:0n,rootsPerKey:224n}).numerator,0n);
});
