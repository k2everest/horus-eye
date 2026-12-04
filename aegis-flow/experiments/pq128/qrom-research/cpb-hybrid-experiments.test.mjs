import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileHybridPlan,dephase,checkPathRefinesAnswer,composeDephasings,conditionalBound} from './cpb-hybrid-experiments.mjs';
test('top-down path follows merge and injection children to fixed group',()=>{
 const p=compileHybridPlan({logTall:5,capHeight:1,level:1,index:3,injectionLevels:[1,2,4],groupElements:17});
 assert.equal(p.capIndex,0);
 assert.deepEqual(p.path.map(x=>[x.kind,x.level,x.index,x.child]),[
 ['inject',4,0,0],['merge',4,0,0],['merge',3,0,1],
 ['inject',2,1,0],['merge',2,1,1],['inject',1,3,1],['leaf',1,3,null]]);
 assert.equal(p.path.at(-1).payloadBytes,72);
 assert.equal(p.pq128Demonstrated,false);
 const q=compileHybridPlan({logTall:3,capHeight:3,level:0,index:7,injectionLevels:[],groupElements:2});
 assert.equal(q.capIndex,7);assert.equal(q.hybrids,1);
});
test('exact dephasing partition identity on 729 pairs of labelings',()=>{
 const M=[[1,2,3],[4,5,6],[7,8,9]];
 let refining=0;
 for(let i=0;i<27;i++)for(let j=0;j<27;j++){
  const a=Array.from({length:3},(_,k)=>Math.floor(i/3**k)%3);
  const b=Array.from({length:3},(_,k)=>Math.floor(j/3**k)%3);
  const ref=checkPathRefinesAnswer(a,b);
  const x=dephase(M,a),y=composeDephasings(M,[a,b]),z=composeDephasings(M,[b,a]);
  assert.deepEqual(y,z);
  assert.equal(JSON.stringify(x)===JSON.stringify(y),ref);
  if(ref)refining++;
 }
 assert.equal(refining,333);
});
test('measuring query label is not justified by measuring answer',()=>{
 const rho=[[0.5,0.5],[0.5,0.5]];
 assert.deepEqual(dephase(rho,['same','same']),rho);
 assert.deepEqual(dephase(rho,['queryA','queryB']),[[0.5,0],[0,0.5]]);
});
test('conditional loss is twice sum, not a concrete hash guarantee',()=>{
 assert.equal(conditionalBound([0.01,0.02]).upperBound,0.06);
 assert.equal(conditionalBound([0.4,0.4]).upperBound,1);
 assert.throws(()=>conditionalBound([NaN]));
 assert.equal(conditionalBound([0]).pq128Demonstrated,false);
});
