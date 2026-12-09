import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compilePostcardWindow} from './reversible-postcard-window.mjs';
import {compileCursorStep,nestedPostcardPlan,runNestedBasis,runCursorStep,cursorResult} from './reversible-mmcs-cursor.mjs';
import {compileNestedCircuit,nestedGates,runNestedCircuit,decodeNestedOutput} from './reversible-mmcs-nested.mjs';
const dec={u64:compilePostcardWindow('u64'),babybear:compilePostcardWindow('babybear')};
test('single flat circuit parses nested rows, salts and a complete sibling hash',()=>{
 const plan=nestedPostcardPlan([1],1,1,1);
 const wire=Uint8Array.of(1,1,1,5,0,0,0,1,1,1,7,0,0,0,1,0,1,2,3,4,5,6,128,1);
 const c=compileNestedCircuit(wire.length+2,plan,dec,compileCursorStep);
 const bytes=Uint8Array.from([...wire,255,255]);
 const expected=runNestedBasis(wire,plan,compileCursorStep,runCursorStep,cursorResult,dec);
 const out=runNestedCircuit(c,bytes,wire.length);
 const r=decodeNestedOutput(c,out);
 assert.equal(r.valid,true);assert.equal(r.cursor,wire.length);
 assert.deepEqual(r.values,expected.values);
 assert.equal(r.values[3],5n);assert.equal(r.values[7],7n);assert.equal(r.values.at(-1),128n);
 const target=Uint8Array.from({length:c.output.length},(_,i)=>i%2);
 const mixed=runNestedCircuit(c,bytes,wire.length,target);
 assert.deepEqual(mixed,Uint8Array.from(out,(x,i)=>x^target[i]));
 assert.deepEqual(runNestedCircuit(c,bytes,wire.length,mixed),target);
 let n=0;
 for(const [op,...w] of nestedGates(c)){
   assert.ok(['X','CX','CCX'].includes(op));
   assert.equal(new Set(w).size,w.length);
   assert.ok(w.every(i=>i>=0&&i<c.wireCount));n++;
 }
 assert.equal(n,c.gateCount);
 assert.equal(c.quantumCpbProved,false);
});
test('invalid lengths, vector shapes, field residues and truncated varint mask every output',()=>{
 const plan=nestedPostcardPlan([1],1,1,1);
 const wire=Uint8Array.of(1,1,1,5,0,0,0,1,1,1,7,0,0,0,1,0,1,2,3,4,5,6,128,1);
 const c=compileNestedCircuit(wire.length+1,plan,dec,compileCursorStep);
 const bytes=Uint8Array.from([...wire,0]);
 for(const len of [0,wire.length-1,wire.length+1,31])
   assert.ok(runNestedCircuit(c,bytes,len).every(x=>x===0));
 for(const [offset,value] of [[0,2],[1,2],[2,2],[7,2],[8,2],[9,2],[14,0],[23,0]]){
   const bad=bytes.slice();bad[offset]=value;
   assert.ok(runNestedCircuit(c,bad,wire.length).every(x=>x===0));
 }
 const bad=bytes.slice();bad.fill(255,3,7);
 assert.ok(runNestedCircuit(c,bad,wire.length).every(x=>x===0));
});
