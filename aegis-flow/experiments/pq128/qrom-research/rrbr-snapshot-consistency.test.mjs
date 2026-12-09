import {test} from 'node:test';
import assert from 'node:assert/strict';
import {captureCommitmentSnapshot,referenceChecks,snapshot,snapshotBudget,snapshotEpochBudget} from './rrbr-snapshot-consistency.mjs';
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

test('a terminal checked label must come from the immutable pre-challenge record', () => {
 const db = [{tag: 'leaf', input: [1], output: 7}];
 const requests = [{caps: [7], paths: [{cap: 0, steps: [{tag: 'leaf', n: 1, canonicalBelow: 3}]}]}];
 const sampledPaths = [{request: 0, path: 0}];
 const captured = captureCommitmentSnapshot(db, requests);
 const terminal = labels => captured.checkTerminal(db, sampledPaths, labels);
 assert.equal(terminal(snapshot(db, requests)[0]).sampled_labels_agree_with_commitment, true);
 assert.equal(terminal([null]).sampled_labels_agree_with_commitment, false);

 // Changing the backing record and geometry cannot update the commitment.
 db[0].input[0] = 2;
 assert.equal(terminal(snapshot(db, requests)[0]).full_snapshot_matches, false);
 requests[0].caps[0] = 8;
 db[0].output = 8;
 assert.equal(terminal(snapshot(db, requests)[0]).sampled_labels_agree_with_commitment, false);

 // A previously missing row becoming recoverable is a snapshot mismatch.
 const missing = captureCommitmentSnapshot([], requests);
 const result = missing.checkTerminal(db, sampledPaths, snapshot(db, requests)[0]);
 assert.equal(result.full_snapshot_matches, false);
 assert.equal(result.sampled_labels_agree_with_commitment, false);
});

test('epoch mismatch budget counts previous queries even before the first commitment', () => {
 const options={digestBits:8};
 const result=snapshotEpochBudget({...options,epochs:[
  {queries:3n,activeRoots:0n},
  {queries:1n,activeRoots:2n},
 ]});
 // Only the fourth query can cause mismatch. Its cross-block
 // probability bound is 6*(2+2*3)/256, rounded at amplitude scale 256.
 assert.equal(result.numerator,111n**2n);
 assert.equal(result.denominator,256n**2n);
 assert.equal(result.totalQueries,4n);
 assert.equal(result.pq128Demonstrated,false);
 assert.equal(result.stateRestorationProved,false);
});

test('no mismatches can accumulate before any snapshot or after a final query-free append', () => {
 const report=snapshotEpochBudget({epochs:[
  {queries:1n<<128n,activeRoots:0n},
  {queries:0n,activeRoots:224n},
 ]});
 assert.equal(report.numerator,0n);
 assert.equal(report.screenPassed,true);
 assert.equal(report.epochScheduleApplicabilityProved,false);
 assert.throws(()=>snapshotEpochBudget({epochs:[
  {queries:1n,activeRoots:2n},
  {queries:1n,activeRoots:1n},
 ]}),/INVALID_SNAPSHOT_EPOCH/);
});
