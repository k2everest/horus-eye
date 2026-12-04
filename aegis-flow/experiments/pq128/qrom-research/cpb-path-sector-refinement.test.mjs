import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exhaustivePathSectors,exactLocalLeakageChecks,improvedSectorBudget,ceilSqrt} from './cpb-path-sector-refinement.mjs';
import {mmcsGeometryBudget} from './cpb-qrom-budget.mjs';
test('only ambiguities on authenticated path matter',()=>{
 const x=exhaustivePathSectors();assert.equal(x.blocks,24576);assert.ok(x.irrelevantCollisionGood>0&&x.complete>0&&x.missing>0&&x.ambiguous>0);
});
test('exact compressed Fourier query matrix and local leakage bound',()=>{
 const x=exactLocalLeakageChecks();assert.ok(x.matrixEntries>0&&x.subsets>0);
 for(let i=0n;i<1000n;i++){const s=ceilSqrt(i);assert.ok(s*s>=i&&(s===0n||(s-1n)**2n<i));}
});
test('refined coefficient and absorbed residual under strict budget',()=>{
 const g=mmcsGeometryBudget({logTall:27,capHeight:3,querySlots:512,injectionLevels:Array.from({length:24},(_,i)=>i+1),targetLevel:0});
 const args={callsPerExtractor:g.callsPerExtractor,pathHashes:g.pathHashes};
 const r=improvedSectorBudget({...args,adversaryQueries:1n<<128n});
 assert.equal(r.coefficientNumerator,8n);assert.equal(r.coefficientDenominator,3n);
 assert.equal(r.residualAbsorbedIntoConstantThree,true);
 assert.ok(r.numerator<=3n*r.absorbedNumerator);
 assert.ok(r.advantageBits>126&&r.advantageBits<127);
 assert.equal(r.idealNumericScreenPassed,false);assert.equal(r.pq128Demonstrated,false);
 const x=r.maxAdversaryQueries;
 assert.equal(improvedSectorBudget({...args,adversaryQueries:x}).idealNumericScreenPassed,true);
 assert.equal(improvedSectorBudget({...args,adversaryQueries:x+1n}).idealNumericScreenPassed,false);
});
