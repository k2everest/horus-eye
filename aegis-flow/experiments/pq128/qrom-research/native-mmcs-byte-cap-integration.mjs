import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileNativeByteCap,runNativeByteCapBatch} from './reversible-mmcs-byte-cap.mjs';
const x=JSON.parse(readFileSync(process.argv[2],'utf8'));
assert.equal(x.schema,'AEGIS_NATIVE_SMALL_BYTE_CAP_V2');assert.equal(x.pq128_demonstrated,false);
const wire=Buffer.from(x.wire,'hex'),roots=x.roots.map(h=>Buffer.from(h,'hex'));
const c=compileNativeByteCap({capacity:wire.length,logTall:x.log_tall,capHeight:x.cap_height,queries:x.indices.length,widths:x.widths,heights:x.heights,siblingCount:x.sibling_count});
const bad=roots.map(x=>Buffer.from(x));bad[0][0]^=1;
const a={wire,indices:x.indices,roots};
const [r,rejected,seeded]=runNativeByteCapBatch(c,[a,{...a,roots:bad},{...a,target:1}]);
assert.equal(r.out,1);assert.equal(r.cleanWorkspace,true);
assert.equal(rejected.out,0);assert.equal(rejected.cleanWorkspace,true);
assert.equal(seeded.out,0);
console.log(JSON.stringify({native_bytes:wire.length,queries:x.indices.length,gate_count:r.gates,wire_count:r.wires,clean_workspace:true,tampered_cap_rejected:true,fixed_shape_only:true,pq128_demonstrated:false}));

const other=Buffer.from(x.other_wire,'hex');
assert.equal(x.openings.length,16);
const inputs=x.openings.map(({wire,indices},i)=>{
 assert.deepEqual(indices,[i>>2,i&3]);
 return {wire:Buffer.from(wire,'hex'),indices,roots};
});
const dynamic=compileNativeByteCap({capacity:Math.max(...inputs.map(input=>input.wire.length)),logTall:x.log_tall,capHeight:x.cap_height,queries:x.indices.length,widths:x.widths,heights:x.heights,siblingCount:x.sibling_count,variableSiblings:true,extractPosition:{level:1,index:0}});
assert.notEqual(x.sibling_count,x.other_sibling_count);
const b={wire:other,indices:x.other_indices,roots};
assert.deepEqual(inputs[2],a);
assert.deepEqual(inputs[1],b);
const computed=runNativeByteCapBatch(dynamic,inputs);
const first=computed[2];
const label=first.targetBits.slice();
const seed=Uint8Array.from(label,(_,i)=>i&1);
const wrong={...a,indices:b.indices};
// Reuse the entire verdict, presence bit, salted row and path. The second
// opening has a different sibling count, but shares the selected position.
// Copy to a fresh result register by one CX per bit. Keep that register
// untouched while the original output register is uncomputed.
const evidence=computed.map(({targetBits})=>{
 const fresh=new Uint8Array(targetBits.length);
 targetBits.forEach((bit,i)=>fresh[i]^=bit);
 return fresh;
});
const results=runNativeByteCapBatch(dynamic,[
 b,{...a,target:label},{...b,target:label},wrong,{...wrong,target:label},
 {...b,target:seed},{...a,roots:bad,target:label},{...a,wire:wire.subarray(0,-1),target:label},
 ...inputs.map((input,i)=>({...input,target:computed[i].targetBits})),
]);
const [second,selfErase,crossErase,invalid,preserved,mixed,badCap,truncated]=results;
for(const result of [...computed,...results]){
 assert.equal(result.cleanWorkspace,true);
 assert.equal(result.outputXorOnly,true);
 assert.deepEqual(result.gateCounts,first.gateCounts);
 const {X,CX,CCX}=result.gateCounts;
 assert.ok(X>0&&CX>0&&CCX>0);
 assert.equal(result.gates,X+CX+CCX);
}
for(const accepted of [first,second]){
 assert.equal(accepted.out,1);
 assert.equal(accepted.extract.found,true);
 const {raw,path}=accepted.extract;
 const padded=Buffer.concat([raw,Buffer.alloc((8-raw.length%8)%8)]);
 const leaf=createHash('sha512').update('AEGIS_V4_P3_LEAF_SHA512_V2\0').update(padded).digest();
 assert.equal(path.length,1);
 assert.deepEqual(Buffer.from(path[0].right),leaf);
 const root=createHash('sha512').update('AEGIS_V4_P3_NODE_SHA512_V2\0').update(path[0].left).update(path[0].right).digest();
 assert.deepEqual(root,roots[0]);
}
assert.deepEqual(first.targetBits,label);
assert.deepEqual(first.extract,second.extract);
assert.deepEqual(second.targetBits,label);
const zero=new Uint8Array(dynamic.output.length);
for(const result of [selfErase,crossErase,invalid])assert.deepEqual(result.targetBits,zero);
let covered=0;
for(const [i,input] of inputs.entries()){
 const read=computed[i];
 const found=input.indices.some(q=>(q>>1)===0);
 assert.equal(read.out,1);
 assert.equal(read.extract.found,found);
 assert.deepEqual(results[8+i].targetBits,zero);
 if(found){
   covered++;
   assert.deepEqual(evidence[i],label);
   assert.deepEqual(Buffer.from(read.extract.raw),Buffer.from(x.original_raw,'hex'));
   const path=read.extract.path;
   assert.equal(path.length,1);
   assert.deepEqual(Buffer.concat([path[0].left,path[0].right]),Buffer.from(x.original_pair,'hex'));
 }else{
   assert.deepEqual(evidence[i].slice(1),zero.slice(1));
 }
}
assert.equal(covered,12);
for(const result of [preserved,badCap,truncated])assert.deepEqual(result.targetBits,label);
assert.deepEqual(mixed.targetBits,seed.map((v,i)=>v^label[i]));
console.log(JSON.stringify({one_circuit_distinct_native_sibling_counts:[x.sibling_count,x.other_sibling_count],
 variable_sibling_count_verified:true,gate_counts_per_application:first.gateCounts,
 fixed_cap_basis_inputs:inputs.length,constant_output_subspace_dimension:covered,
 clean_read_copy_erase_gates:2*first.gates+label.length,
 clean_read_copy_erase_wires:first.wires+label.length,
 target_bits:label.length,output_xor_only:true,full_target_erased:true,
 same_position_cross_erase:true,rejection_preserves_target:true,
 quantum_state_restoration_proved:false,quantum_cpb_proved:false,pq128_demonstrated:false}));
