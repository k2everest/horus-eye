import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compilePositionSelector,runBasis,basisFixture,checkExhaustive} from './reversible-mmcs-selector.mjs';
test('exhaustive 4096 query/activity configurations, clean workspace, inverse and nonzero target',()=>{
  assert.equal(checkExhaustive().cases,4096);
});
test('different global queries with the same position yield the same selected payload',()=>{
  const c=compilePositionSelector({logTall:6,logMatrix:4,position:2,slots:3,payloadBits:8});
  const a=basisFixture(c,[{active:1,index:8,payload:173},{active:1,index:12,payload:1}]);
  const b=basisFixture(c,[{active:1,index:12,payload:2},{active:1,index:11,payload:173}]);
  const x=runBasis(c,a),y=runBasis(c,b);
  for(const w of [c.output.found,...c.output.payload,...c.ancillas])assert.equal(x[w],y[w]);
  assert.notDeepEqual(x,y); // input query labels remain, not erased or measured
  assert.ok(c.ancillas.every(w=>x[w]===0&&y[w]===0));
  assert.equal(c.quantum_cpb_proved,false);
});
test('all gates use disjoint controls and target; inverse works with arbitrary basis state',()=>{
  const c=compilePositionSelector({logTall:6,logMatrix:6,position:9,slots:8,payloadBits:12});
  for(const [op,...w] of c.gates){
    assert.ok(['X','CX','CCX'].includes(op));
    assert.equal(new Set(w).size,w.length);
    assert.ok(w.every(i=>Number.isInteger(i)&&i>=0&&i<c.wireCount));
  }
  const b=Uint8Array.from({length:c.wireCount},(_,i)=>i%2);
  assert.deepEqual(runBasis(c,runBasis(c,b),true),b);
});
test('reject invalid shape and preserve fail-closed certification flags',()=>{
  assert.throws(()=>compilePositionSelector({logTall:3,logMatrix:4,position:0,slots:1,payloadBits:1}));
  const c=compilePositionSelector({logTall:3,logMatrix:0,position:0,slots:1,payloadBits:1});
  const b=basisFixture(c,[{active:1,index:7,payload:1}]);
  assert.equal(runBasis(c,b)[c.output.payload[0]],1);
  assert.equal(c.native_multiproof_parser_complete,false);
  assert.equal(c.pq128_demonstrated,false);
});
