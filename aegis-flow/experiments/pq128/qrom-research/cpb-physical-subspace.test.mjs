import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mmcsGeometryBudget} from './cpb-qrom-budget.mjs';
import {checkPhysicalLocalRecurrence,physicalSectorBudget,ceilSqrt} from './cpb-physical-subspace.mjs';
test('physical local query identity and sharp norm bound in small spaces',()=>{
 const r=checkPhysicalLocalRecurrence();
 assert.equal(r.tests,257595);
 assert.ok(r.saturation>0&&r.projectionFailures>0);
});
test('exact threshold and residual absorption, single restricted ideal CPB invocation',()=>{
 const g=mmcsGeometryBudget({logTall:27,capHeight:3,querySlots:512,injectionLevels:Array.from({length:24},(_,i)=>i+1),targetLevel:0});
 const args={callsPerExtractor:g.callsPerExtractor,pathHashes:g.pathHashes};
 const r=physicalSectorBudget({...args,adversaryQueries:1n<<128n});
 assert.equal(r.coefficientNumerator,8n);assert.equal(r.coefficientDenominator,9n);
 assert.equal(r.idealNumericScreenPassed,true);
 assert.equal(r.residualAbsorbedIntoUnitCoefficient,true);
 assert.ok(r.numerator<=9n*r.absorbedNumerator);
 assert.equal(r.pq128Demonstrated,false);
 const x=r.maxAdversaryQueries;
 assert.equal(physicalSectorBudget({...args,adversaryQueries:x}).idealNumericScreenPassed,true);
 assert.equal(physicalSectorBudget({...args,adversaryQueries:x+1n}).idealNumericScreenPassed,false);
 assert.equal(physicalSectorBudget({...args,adversaryQueries:1n<<128n,uses:2n}).idealNumericScreenPassed,false);
 for(let n=0n;n<1000n;n++){const s=ceilSqrt(n);assert.ok(s*s>=n&&(s===0n||(s-1n)**2n<n));}
});
