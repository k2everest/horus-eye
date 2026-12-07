import {test} from 'node:test';
import assert from 'node:assert/strict';
import {snapshot} from './rrbr-snapshot-consistency.mjs';
import {localTests,frontierCalls,jointSupportBudget} from './rrbr-active-record-lift.mjs';
test('lossless active record dictionary and disjoint-root obstruction',()=>{
 const r=localTests(snapshot);assert.equal(r.roundTrips,16);assert.equal(r.disjoint,100);assert.equal(r.shared,40);assert.equal(r.geometryChecks,3840);
});
test('exact native frontier query count and improved joint support',()=>{
 const r=frontierCalls({logTall:3,capHeight:1,indices:[0,1,7,7],injectionLevels:[1]});
 assert.equal(r.total,11);assert.equal(r.cleanLift,22);assert.equal(r.withOneCheckIo,55);
 const b=jointSupportBudget({t:1n<<128n,w:1n<<128n,a:224n});assert.ok(b.bits>117&&b.bits<118);assert.equal(b.pq128Demonstrated,false);
});
