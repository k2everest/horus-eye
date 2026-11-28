import test from 'node:test';
import assert from 'node:assert/strict';
import {sliceFinancialProgramForResourceStudy,prefixMemoryScreen} from './financial-prefix-capacity.mjs';
const magic=Buffer.from('AEGIS_V4_BOOLEAN_PROGRAM_V2\0','ascii');
function syntheticProgram(){
  const gates=[
    [1,1,2,4], // AND(1,1)=1
    [2,4,1,5], // XOR(1,1)=0
    [3,5,0,6], // NOT(0)=1
    [4,6,1,0], // EQ(1,1)
  ];
  const bytes=Buffer.alloc(magic.length+8+64+13*gates.length);
  magic.copy(bytes);
  bytes.writeUInt32BE(7,magic.length);
  bytes.writeUInt32BE(gates.length,magic.length+4);
  let offset=magic.length+8+64;
  for(const [op,a,b,z] of gates){
    bytes[offset]=op;bytes.writeUInt32BE(a,offset+1);
    bytes.writeUInt32BE(b,offset+5);bytes.writeUInt32BE(z,offset+9);
    offset+=13;
  }
  return bytes;
}
test('partial prefixes are V1 only, never valid financial V2 proofs',()=>{
  const full=syntheticProgram();
  const witness=Uint8Array.of(0,1,1,0,1,0,1);
  const {prefixProgram,witness:part,publicSummary:report}=
    sliceFinancialProgramForResourceStudy(full,witness,3);
  assert.ok(prefixProgram.subarray(0,32).toString().includes('PROGRAM_V1'));
  assert.equal(prefixProgram.readUInt32BE(
    Buffer.from('AEGIS_V4_BOOLEAN_PROGRAM_V1\0','ascii').length+4),3);
  assert.equal(part.length,7);
  assert.equal(report.partial_gate_count,3);
  assert.equal(report.full_gate_count,4);
  assert.equal(report.financial_six_sha512_proved,false);
  assert.equal(report.pq128_demonstrated,false);
  assert.equal(report.private_witness_included_in_public_summary,false);
  assert.ok(!JSON.stringify(report).includes('"witness"'));
});
test('invalid gate/witness and full-size prefix are rejected',()=>{
  const p=syntheticProgram(),w=Uint8Array.of(0,1,1,0,1,0,1);
  assert.throws(()=>sliceFinancialProgramForResourceStudy(p,w,4));
  assert.throws(()=>sliceFinancialProgramForResourceStudy(p,w,0));
  const corrupt=Uint8Array.from(w);corrupt[5]=1;
  assert.throws(()=>sliceFinancialProgramForResourceStudy(p,corrupt,3),
    /INVALID_PREFIX_GATE_CONSTRAINT/);
  const tampered=Buffer.from(p);tampered[magic.length+8+64]=5;
  assert.throws(()=>sliceFinancialProgramForResourceStudy(tampered,w,3),
    /CORRUPT_SOURCE_GATE/);
});
test('memory pilot cannot assert 64GiB sufficient above screen',()=>{
  const small=prefixMemoryScreen({traceRows:524288,availableMemoryKiB:64*1048576});
  const large=prefixMemoryScreen({traceRows:4194304,availableMemoryKiB:64*1048576});
  assert.equal(small.can_attempt_prefix_research,true);
  assert.equal(large.can_attempt_prefix_research,false);
  assert.equal(large.financial_six_sha512_proved,false);
  assert.equal(large.model_is_not_peak_memory_upper_bound,true);
});

test('exact native row geometry accounts for EQ rows with no wire outputs',()=>{
  const program=syntheticProgram();
  program.writeUInt32BE(8192,magic.length);
  const third=magic.length+8+64+13*2;
  program[third]=4;
  program.writeUInt32BE(1,third+1);
  program.writeUInt32BE(1,third+5);
  program.writeUInt32BE(0,third+9);
  const witness=new Uint8Array(8192);
  witness.set(Uint8Array.of(0,1,1,0,1,0,1));
  const r=sliceFinancialProgramForResourceStudy(program,witness,3);
  assert.equal(r.publicSummary.partial_gate_count,3);
  assert.equal(r.publicSummary.partial_wire_count,6);
  // The prefix only needs wires 0..5, and with two produced
  // wires it requires 3 + (6-2) = 7 rows, padded to 4096.
  assert.equal(r.publicSummary.source_rows_required,7);
  assert.equal(r.publicSummary.trace_rows,4096);
});
