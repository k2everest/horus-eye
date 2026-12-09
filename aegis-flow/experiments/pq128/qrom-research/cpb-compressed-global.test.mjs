import {test} from 'node:test';
import assert from 'node:assert/strict';
import {databasePath,globalCpbBudget,checkLocalDatabase} from './cpb-compressed-global.mjs';
import {mmcsGeometryBudget} from './cpb-qrom-budget.mjs';
test('database inverse walk: one-coordinate change can only affect answer at an encountered digest',()=>{
 const r=checkLocalDatabase();
 assert.equal(r.comparisons,34992);
 assert.ok(r.goodPaths>0);
});
test('native-sized node and leaf domain matching and selected row projection',()=>{
 const left='11'.repeat(64),right='22'.repeat(64),root='33'.repeat(64);
 const plan=[{domain:'NODE',payloadBytes:128,child:1},{domain:'LEAF',payloadBytes:8,child:null}];
 const records=[{domain:'NODE',payload:left+right,output:root},{domain:'LEAF',payload:'0102030405060708',output:right}];
 const r=databasePath({records,cap:root,plan,answerOffset:4,answerBytes:4});
 assert.equal(r.answer,'05060708');
 assert.deepEqual(r.trace,[root,right]);
 assert.equal(databasePath({records:records.slice(0,1),cap:root,plan,answerOffset:4,answerBytes:4}).answer,null);
});
test('global bound exact threshold and fail closed PQ128 status',()=>{
 const g=mmcsGeometryBudget({logTall:27,capHeight:3,querySlots:512,injectionLevels:Array.from({length:24},(_,i)=>i+1),targetLevel:0});
 const args={callsPerExtractor:g.callsPerExtractor,pathHashes:g.pathHashes};
 const r=globalCpbBudget({...args,adversaryQueries:1n<<128n});
 assert.equal(r.overhead,2n*g.callsPerExtractor);
 assert.equal(r.explicitDepthFactorRemoved,true);
 assert.equal(r.squareRootLoss,true);
 assert.equal(r.idealNumericScreenPassed,false);
 assert.equal(r.pq128Demonstrated,false);
 for(const targetAdvantageBits of [1,128]){
   const b=globalCpbBudget({...args,adversaryQueries:0n,targetAdvantageBits});
   assert.equal(globalCpbBudget({...args,adversaryQueries:b.maxAdversaryQueries,targetAdvantageBits}).idealNumericScreenPassed,true);
   assert.equal(globalCpbBudget({...args,adversaryQueries:b.maxAdversaryQueries+1n,targetAdvantageBits}).idealNumericScreenPassed,false);
 }
});
