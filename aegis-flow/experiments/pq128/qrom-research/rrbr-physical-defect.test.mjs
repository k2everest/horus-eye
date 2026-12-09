import {test} from 'node:test';
import assert from 'node:assert/strict';
import {testPhysical,budget,physicalDefectBudget} from './rrbr-physical-defect.mjs';
test('plain Record reference commutator and local leakage',()=>{
 const r=testPhysical();assert.equal(r.tests,1024);assert.equal(r.leakageChecks,1792);assert.ok(r.concentration.at(-1).z>.9999);
});
test('global defect upper bound and conservative improved online metric',()=>{
 const t=1n<<128n,b=budget({t,a:224n});
 assert.ok(b.bits>118.4&&b.bits<118.5);assert.equal(b.screenPassed,false);
 const d=physicalDefectBudget({hashCalls:t,extractCalls:1n<<20n,rootsPerExtract:224n});assert.equal(d.nontrivial,true);
 assert.equal(physicalDefectBudget({hashCalls:t,extractCalls:t,rootsPerExtract:224n}).nontrivial,false);
 assert.equal(physicalDefectBudget({hashCalls:t,extractCalls:0n,rootsPerExtract:224n}).numerator,0n);
});
