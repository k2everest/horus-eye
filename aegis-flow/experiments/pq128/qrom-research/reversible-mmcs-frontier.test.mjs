import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileFrontier,runFrontier,decodeFrontier,referenceFrontier,frontierOutputWires} from './reversible-mmcs-frontier.mjs';
test('all 256 subsets of 8 leaves match independent frontier walk; clean XOR oracle',()=>{
 const c=compileFrontier({logTall:3,capHeight:0,slots:8});
 for(let mask=0;mask<256;mask++){
  const entries=Array.from({length:8},(_,i)=>({active:!!(mask&(1<<i)),index:i}));
  const out=runFrontier(c,entries);
  assert.deepEqual(decodeFrontier(c,out),referenceFrontier(3,0,entries));
  assert.ok(runFrontier(c,entries,out).every(x=>x===0));
 }
 for(const [op,...w] of c.gates){assert.ok(['X','CX','CCX'].includes(op));assert.equal(new Set(w).size,w.length);assert.ok(w.every(i=>i>=0&&i<c.wireCount));}
});
test('cap height three, repeated and permuted queries, inactive slots and nonzero targets',()=>{
 const c=compileFrontier({logTall:6,capHeight:3,slots:5});
 const entries=[11,8,23,11,63].map(index=>({active:true,index}));
 const out=runFrontier(c,entries);
 assert.deepEqual(decodeFrontier(c,out),referenceFrontier(6,3,entries));
 assert.deepEqual(runFrontier(c,entries.slice().reverse()),out);
 const drop=entries.map((x,i)=>({...x,active:i!==3}));
 assert.deepEqual(runFrontier(c,drop),out);
 const target=Uint8Array.from({length:frontierOutputWires(c).length},(_,i)=>i%2);
 const mixed=runFrontier(c,entries,target);
 assert.deepEqual(mixed,Uint8Array.from(out,(x,i)=>x^target[i]));
 assert.deepEqual(runFrontier(c,entries,mixed),target);
 assert.equal(c.quantum_cpb_proved,false);
});
test('no path above cap, empty sets and invalid query',()=>{
 const c=compileFrontier({logTall:3,capHeight:3,slots:2});
 assert.deepEqual(decodeFrontier(c,runFrontier(c,[{active:true,index:7}])),{nonempty:true,count:0,boundary:[]});
 assert.deepEqual(decodeFrontier(c,runFrontier(c,[])),{nonempty:false,count:0,boundary:[]});
 assert.throws(()=>runFrontier(c,[{active:true,index:8}]));
});
