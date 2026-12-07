import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeField} from './rrbr-fri-fold.mjs';
import {checks,budget} from './rrbr-joint-polynomial.mjs';
test('symbolic BW certificates, all challenge specializations, partial inverse DEEP',()=>{
 const r=checks(makeField(17));assert.equal(r.trials,85);assert.ok(r.curves>=2&&r.obstructions>=2&&r.certRoots>0);assert.equal(r.partialExtraction,true);
});
test('joint budget does not multiply terminal coverage by ladder length',()=>{
 const top=1n<<26n,K=7n*top/32n;
 const b=budget({top,K,heights:[{N:top,d:top/8n,M:512n}],fieldSize:2013265921n**16n});
 assert.ok(b.bits>400);assert.equal(b.pq128Demonstrated,false);
});
