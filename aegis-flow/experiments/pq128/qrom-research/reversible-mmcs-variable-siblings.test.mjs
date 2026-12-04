import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compilePostcardWindow} from './reversible-postcard-window.mjs';
import {compileCursorStep,nestedPostcardPlan} from './reversible-mmcs-cursor.mjs';
import {compileVariableSiblingCircuit,runNestedCircuit,decodeNestedOutput,nestedGates} from './reversible-mmcs-nested.mjs';
const dec={u64:compilePostcardWindow('u64'),babybear:compilePostcardWindow('babybear')};
const prefix=[1,1,1,5,0,0,0,1,1,1,7,0,0,0];
const body=n=>[...prefix,n,...Array.from({length:8*n},(_,i)=>i+1)];
test('same gate circuit handles zero, one and two compact digests, masks unused slots',()=>{
 const c=compileVariableSiblingCircuit(40,nestedPostcardPlan([1],1,2,1),dec,compileCursorStep,2);
 for(const n of [0,1,2]){
   const bytes=new Uint8Array(40).fill(255),wire=body(n);bytes.set(wire);
   const out=runNestedCircuit(c,bytes,wire.length),r=decodeNestedOutput(c,out);
   assert.equal(r.valid,true);assert.equal(r.cursor,wire.length);assert.equal(r.values[8],BigInt(n));
   assert.deepEqual(r.values.slice(9),Array.from({length:16},(_,i)=>i<8*n?BigInt(i+1):0n));
   assert.ok(runNestedCircuit(c,bytes,wire.length,out).every(x=>x===0));
   assert.ok(runNestedCircuit(c,bytes,wire.length+1).every(x=>x===0));
 }
 const bytes=new Uint8Array(40);bytes.set(body(3));
 assert.ok(runNestedCircuit(c,bytes,body(3).length).every(x=>x===0));
 bytes.set(body(1));assert.ok(runNestedCircuit(c,bytes,body(1).length-1).every(x=>x===0));
 for(const [op,...w] of nestedGates(c)){assert.ok(['X','CX','CCX'].includes(op));assert.equal(new Set(w).size,w.length);}
});
