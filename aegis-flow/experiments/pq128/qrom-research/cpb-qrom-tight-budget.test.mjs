import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mmcsGeometryBudget} from './cpb-qrom-budget.mjs';
import {tightRational,batchedBudget,exactThreshold} from './cpb-qrom-tight-budget.mjs';
test('Eq14 rational bound dominates prior uniform bound in the correct direction',()=>{
 for(const d of [1,2,24,49,55])for(const q of [4n,5n,16n,1n<<64n,1n<<128n]){
   const r=tightRational(q,d);
   assert.ok(r.numerator<=(2502n*BigInt(d)*q**3n<<512n));
 }
});
test('four extractor calls, exact threshold, separate constant-advantage criterion',()=>{
 const g=mmcsGeometryBudget({logTall:27,capHeight:3,querySlots:512,injectionLevels:Array.from({length:24},(_,i)=>i+1),targetLevel:0});
 for(const target of [1,64,128,256]){
   const x=exactThreshold(4n*g.callsPerExtractor+4n,g.pathHashes,target);
   assert.notEqual(x,null);
   assert.equal(batchedBudget(g,x,target).passesIdealNumericScreen,true);
   assert.equal(batchedBudget(g,x+1n,target).passesIdealNumericScreen,false);
 }
 const r=batchedBudget(g,1n<<128n);
 assert.equal(r.passesIdealNumericScreen,false);
 assert.ok(r.advantageBits>112&&r.advantageBits<113);
 assert.ok(r.overhead<r.oldOverhead);
 assert.equal(r.pq128Demonstrated,false);
 assert.equal(r.depthLossEliminated,false);
});
