import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mmcsGeometryBudget,floorCubeRoot,assessCpbQrom} from './cpb-qrom-budget.mjs';
import {compileNativeByteCap} from './reversible-mmcs-byte-cap.mjs';
const small={logTall:2,capHeight:1,querySlots:2,injectionLevels:[1],targetLevel:1};
test('actual bounded circuit schedule matches hash overhead formula',()=>{
 const c=compileNativeByteCap({capacity:64,logTall:2,capHeight:1,queries:2,widths:[1,2],heights:[2,1],siblingCount:2,variableSiblings:true,extractPosition:{level:1,index:0}});
 const g=mmcsGeometryBudget(small);
 assert.equal(g.callsPerExtractor,2n*BigInt(c.leafCalls.length)+4n*BigInt(c.cap.hashInvocations));
 assert.equal(g.pathHashes,c.cap.pathOut.length+1);
 assert.equal(g.reductionOverhead,292n);
});
test('integer cube root and exact query threshold',()=>{
 for(let n=0n;n<1000n;n++){const r=floorCubeRoot(n);assert.ok(r**3n<=n&&(r+1n)**3n>n);}
 const r=assessCpbQrom({geometry:small,adversaryQueries:0n});
 assert.equal(assessCpbQrom({geometry:small,adversaryQueries:r.maxAdversaryQueries}).idealModelNumericScreenPassed,true);
 assert.equal(assessCpbQrom({geometry:small,adversaryQueries:r.maxAdversaryQueries+1n}).idealModelNumericScreenPassed,false);
});
test('large ideal model only, separate advantage and work budgets',()=>{
 const geometry={logTall:27,capHeight:3,querySlots:512,injectionLevels:Array.from({length:24},(_,i)=>i+1),targetLevel:0};
 const a=assessCpbQrom({geometry,adversaryQueries:1n<<64n});
 const b=assessCpbQrom({geometry,adversaryQueries:1n<<128n});
 assert.equal(a.pathHashes,49);
 assert.equal(a.idealModelNumericScreenPassed,true);
 assert.equal(b.idealModelNumericScreenPassed,false);
 assert.equal(b.pq128Demonstrated,false);
 assert.equal(b.boundedCompilerGeometry,false);
 assert.ok(b.minimumIdealDigestBits>512);
 const multi=assessCpbQrom({geometry,adversaryQueries:1n<<64n,invocations:16n});
 assert.equal(multi.numerator,16n*a.numerator);
});
