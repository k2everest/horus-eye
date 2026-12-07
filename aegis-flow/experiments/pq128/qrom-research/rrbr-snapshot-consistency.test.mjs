import {test} from 'node:test';
import assert from 'node:assert/strict';
import {referenceChecks,snapshotBudget} from './rrbr-snapshot-consistency.mjs';
test('all tagged database insertions preserve snapshot outside root/half-preimage set',()=>{
 const r=referenceChecks();assert.equal(r.dbCases,15625);assert.equal(r.insertions,75000);assert.equal(r.changes,14725);assert.ok(r.collisionFreeChanges>0&&r.erasuresFilled>0);
});
test('global snapshot mismatch budget is not online indistinguishability or PQ128',()=>{
 const r=snapshotBudget({queries:1n<<128n,roots:224n});
 assert.ok(r.bits>125&&r.bits<126);assert.equal(r.screenPassed,false);
 assert.equal(r.onlineIndistinguishabilityProved,false);assert.equal(r.pq128Demonstrated,false);
 assert.equal(snapshotBudget({queries:0n,roots:224n}).numerator,0n);
 assert.equal(snapshotBudget({queries:1n<<127n,roots:224n}).screenPassed,true);
});
