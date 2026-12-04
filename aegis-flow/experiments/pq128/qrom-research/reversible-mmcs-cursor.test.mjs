import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compilePostcardWindow} from './reversible-postcard-window.mjs';
import {compileCursorStep,runCursorStep,cursorResult,nestedPostcardPlan,runNestedBasis} from './reversible-mmcs-cursor.mjs';
const dec={u64:compilePostcardWindow('u64'),babybear:compilePostcardWindow('babybear')};
test('coherent cursor, all address basis states including invalid and nonzero XOR target',()=>{
 const bytes=Uint8Array.of(5,128,1,127,255,0,128);
 const c=compileCursorStep(bytes.length,dec.u64);
 const expected=[{valid:true,next:1,value:5n},{valid:true,next:3,value:128n},{valid:true,next:3,value:1n},{valid:true,next:4,value:127n},{valid:false,next:0,value:0n},{valid:true,next:6,value:0n},{valid:false,next:0,value:0n},{valid:false,next:0,value:0n}];
 for(let i=0;i<8;i++){
   const out=runCursorStep(c,bytes,i);
   assert.deepEqual(cursorResult(c,out),expected[i]);
   const target=Uint8Array.from({length:c.output.length},(_,j)=>j%2);
   const mixed=runCursorStep(c,bytes,i,target);
   assert.deepEqual(mixed,Uint8Array.from(out,(v,j)=>v^target[j]));
   assert.deepEqual(runCursorStep(c,bytes,i,mixed),target);
 }
 for(const [op,...w] of c.gates){assert.ok(['X','CX','CCX'].includes(op));assert.equal(new Set(w).size,w.length);}
});
test('fixed BabyBear reads and expected vector length checks',()=>{
 const bytes=Uint8Array.of(1,0,0,0,128,1);
 const c=compileCursorStep(bytes.length,dec.babybear);
 assert.deepEqual(cursorResult(c,runCursorStep(c,bytes,0)),{valid:true,next:4,value:1n});
 assert.deepEqual(cursorResult(c,runCursorStep(c,bytes,3)),{valid:false,next:0,value:0n});
 const l=compileCursorStep(bytes.length,dec.u64,128n);
 assert.equal(cursorResult(l,runCursorStep(l,bytes,4)).valid,true);
 assert.equal(cursorResult(l,runCursorStep(l,bytes,0)).valid,false);
});
test('nested rows, salts and sibling digest schedule; wrong shape and trailing bytes reject',()=>{
 // Reduced synthetic shape: 1 query, 1 matrix, 1 row element, 1 salt,
 // 1 sibling with eight u64 words. No claim of a real MMCS opening.
 const plan=nestedPostcardPlan([1],1,1,1);
 const bytes=Uint8Array.of(1,1,1,5,0,0,0,1,1,1,7,0,0,0,1,0,1,2,3,4,5,6,128,1);
 const run=b=>runNestedBasis(b,plan,compileCursorStep,runCursorStep,cursorResult,dec);
 const result=run(bytes);
 assert.equal(result.valid,true);assert.equal(result.finalCursor,bytes.length);
 assert.equal(result.values[3],5n);assert.equal(result.values[7],7n);
 assert.equal(result.values.at(-1),128n);assert.equal(result.cleanStepWorkspace,true);
 const bad=bytes.slice();bad[1]=2;assert.equal(run(bad).valid,false);
 assert.equal(run(bytes.slice(0,-1)).valid,false);
 assert.equal(run(Uint8Array.from([...bytes,0])).valid,false);
});
