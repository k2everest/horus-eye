import {test} from 'node:test';
import assert from 'node:assert/strict';
import {databasePath} from './cpb-compressed-global.mjs';
import {mmcsGeometryBudget} from './cpb-qrom-budget.mjs';
import {classifyLocalSectors,projectedSectorBound,ceilSqrt,globalSectorBudget} from './cpb-global-sector-bound.mjs';
test('exhaustive small database blocks have a single good answer sector',()=>{
 const domain=[...['0000','0001','0100','0101'].map(payload=>({domain:'node',payload})),...['00','01'].map(payload=>({domain:'leaf',payload}))];
 const plan=[{domain:'node',payloadBytes:2,child:0},{domain:'leaf',payloadBytes:1,child:null}];
 const r=classifyLocalSectors({domain,outputs:['00','01'],cap:'00',plan,decode:databasePath});
 assert.equal(r.blocks,4374);assert.ok(r.completeBlocks>0&&r.missingBlocks>0&&r.collisionBlocks>0);
});
test('projected sector error is quadratic in leakage, and constant 400 holds',()=>{
 const r=projectedSectorBound({beta:0,eta:0.001,steps:2});
 assert.ok(Math.abs(r.advantageUpper-0.000008)<1e-12);
 for(let i=0;i<=1000;i++){
   const a=i/1000,b=20*a**1.5,t=3*(1-a);
   assert.ok(b*b+6*b*t+3*t*t<=400+1e-9);
 }
});
test('exact integer square root, strict threshold, no certification',()=>{
 for(let n=0n;n<1000n;n++){const x=ceilSqrt(n);assert.ok(x*x>=n&&(x===0n||(x-1n)**2n<n));}
 const g=mmcsGeometryBudget({logTall:27,capHeight:3,querySlots:512,injectionLevels:Array.from({length:24},(_,i)=>i+1),targetLevel:0});
 const a={callsPerExtractor:g.callsPerExtractor,pathHashes:g.pathHashes};
 const r=globalSectorBudget({...a,adversaryQueries:1n<<128n});
 assert.ok(r.advantageBits>119&&r.advantageBits<120);
 assert.equal(r.idealNumericScreenPassed,false);assert.equal(r.pq128Demonstrated,false);
 const x=r.maxAdversaryQueries;
 assert.equal(globalSectorBudget({...a,adversaryQueries:x}).idealNumericScreenPassed,true);
 assert.equal(globalSectorBudget({...a,adversaryQueries:x+1n}).idealNumericScreenPassed,false);
});
