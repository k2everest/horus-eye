import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {compileNativeByteCap,runNativeByteCap} from './reversible-mmcs-byte-cap.mjs';
const x=JSON.parse(readFileSync(process.argv[2],'utf8'));
assert.equal(x.schema,'AEGIS_NATIVE_SMALL_BYTE_CAP_V1');assert.equal(x.pq128_demonstrated,false);
const wire=Buffer.from(x.wire,'hex'),roots=x.roots.map(h=>Buffer.from(h,'hex'));
const c=compileNativeByteCap({capacity:wire.length,logTall:x.log_tall,capHeight:x.cap_height,queries:x.indices.length,widths:x.widths,heights:x.heights,siblingCount:x.sibling_count});
const r=runNativeByteCap(c,wire,x.indices,roots);
assert.equal(r.out,1);assert.equal(r.cleanWorkspace,true);
const bad=roots.map(x=>Buffer.from(x));bad[0][0]^=1;
const rejected=runNativeByteCap(c,wire,x.indices,bad);
assert.equal(rejected.out,0);assert.equal(rejected.cleanWorkspace,true);
console.log(JSON.stringify({native_bytes:wire.length,queries:x.indices.length,gate_count:r.gates,wire_count:r.wires,clean_workspace:true,tampered_cap_rejected:true,fixed_shape_only:true,pq128_demonstrated:false}));

const other=Buffer.from(x.other_wire,'hex');
const dynamic=compileNativeByteCap({capacity:Math.max(wire.length,other.length),logTall:x.log_tall,capHeight:x.cap_height,queries:x.indices.length,widths:x.widths,heights:x.heights,siblingCount:x.sibling_count,variableSiblings:true});
assert.notEqual(x.sibling_count,x.other_sibling_count);
for(const [bytes,indices] of [[wire,x.indices],[other,x.other_indices]]){
 const r=runNativeByteCap(dynamic,bytes,indices,roots);
 assert.equal(r.out,1);assert.equal(r.cleanWorkspace,true);
}
assert.equal(runNativeByteCap(dynamic,wire,x.other_indices,roots).out,0);
console.log(JSON.stringify({one_circuit_distinct_native_sibling_counts:[x.sibling_count,x.other_sibling_count],
 variable_sibling_count_verified:true,quantum_cpb_proved:false,pq128_demonstrated:false}));
