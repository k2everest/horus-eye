// Compare two completed ONE-SHA512 proof/verify runs on the same public
// Boolean program. Never extrapolate automatically to six SHA512.
import {readFileSync,writeFileSync} from 'node:fs';
import {parse} from 'node:path';

function secs(clock){
  if(typeof clock!=='string')return null;
  const parts=clock.split(':').map(Number);
  if(![2,3].includes(parts.length)||parts.some(v=>!Number.isFinite(v)))return null;
  return parts.reduce((n,v)=>60*n+v,0);
}
export function comparePcsFriMemory(before,after){
  const schema='AEGIS_SHA512_NATIVE_PROVER_RESOURCE_PROFILE_V1';
  if(before.schema!==schema||after.schema!==schema||
    before.native_exit_code!==0||after.native_exit_code!==0||
    !Number.isFinite(before.peak_rss_kib)||!Number.isFinite(after.peak_rss_kib)||
    before.peak_rss_kib<=0||after.peak_rss_kib<=0||
    before.program_sha512!==after.program_sha512||
    before.gate_count!==after.gate_count||
    before.wire_count!==after.wire_count)
    throw Error('INVALID_DIFFERENTIAL_SHA512_BENCHMARK');
  const beforeSeconds=secs(before.wall_clock);
  const afterSeconds=secs(after.wall_clock);
  return {
    schema:'AEGIS_P3_FRI_MEMORY_DIFFERENTIAL_V1',
    program_sha512:before.program_sha512,
    gate_count:before.gate_count,
    wire_count:before.wire_count,
    before_peak_rss_kib:before.peak_rss_kib,
    after_peak_rss_kib:after.peak_rss_kib,
    before_peak_rss_gib:Number((before.peak_rss_kib/1048576).toFixed(3)),
    after_peak_rss_gib:Number((after.peak_rss_kib/1048576).toFixed(3)),
    rss_reduction_percent:Number(
      (100*(1-after.peak_rss_kib/before.peak_rss_kib)).toFixed(3)),
    before_wall_seconds:beforeSeconds,
    after_wall_seconds:afterSeconds,
    time_change_percent:beforeSeconds&&afterSeconds?
      Number((100*(afterSeconds/beforeSeconds-1)).toFixed(3)):null,
    identical_public_program:true,
    both_native_proving_exited_successfully:true,
    independently_verified_receipts_require_original_integration_tests:true,
    full_financial_six_sha512_proved:false,
    p3_fri_memory_upper_bound_proved:false,
    pq128_demonstrated:false,production_ready:false
  };
}
if(process.argv[1]?.endsWith('/p3-fri-memory-comparison.mjs')){
  const [beforeFile,afterFile,outputFile]=process.argv.slice(2);
  if(!beforeFile||!afterFile)throw Error('usage: comparison.mjs old.json new.json [out.json]');
  const r=comparePcsFriMemory(
    JSON.parse(readFileSync(beforeFile,'utf8')),
    JSON.parse(readFileSync(afterFile,'utf8')));
  const json=JSON.stringify(r,null,2)+'\n';
  if(outputFile)writeFileSync(outputFile,json);
  process.stdout.write(json);
}
