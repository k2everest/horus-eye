import test from 'node:test';
import assert from 'node:assert/strict';
import {comparePcsFriMemory} from './p3-fri-memory-comparison.mjs';

const baseline={
 schema:'AEGIS_SHA512_NATIVE_PROVER_RESOURCE_PROFILE_V1',
 program_sha512:'aa'.repeat(64),gate_count:271736,wire_count:271250,
 native_exit_code:0,peak_rss_kib:20803644,wall_clock:'1:10.75'
};
test('differential pinned SHA512 program checks identity and native success',()=>{
  const after={...baseline,peak_rss_kib:16500000,wall_clock:'1:24.12'};
  const result=comparePcsFriMemory(baseline,after);
  assert.ok(result.rss_reduction_percent>0);
  assert.ok(result.time_change_percent>0);
  assert.equal(result.identical_public_program,true);
  assert.equal(result.full_financial_six_sha512_proved,false);
  assert.equal(result.pq128_demonstrated,false);
});
test('reject substituted program or failed proof',()=>{
  for(const modified of [
    {...baseline,program_sha512:'bb'.repeat(64)},
    {...baseline,gate_count:123},
    {...baseline,native_exit_code:1},
    {...baseline,peak_rss_kib:null}
  ])assert.throws(()=>comparePcsFriMemory(baseline,modified));
});
