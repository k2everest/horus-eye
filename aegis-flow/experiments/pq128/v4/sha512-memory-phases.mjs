// Public profiler parsing ONLY; never serializes circuit wire assignments.
// Parse native /proc/status sampling emitted by WiredAir for a reproducible
// phase-by-phase working-set breakdown. No performance benefit is asserted.
import {readFileSync} from 'node:fs';

export function analyzeSha512MemoryLog(logText){
  if(typeof logText!=='string')throw new TypeError('LOG_TEXT_REQUIRED');
  const entries=[];
  for(const line of logText.split(/\r?\n/)){
    const m=line.match(/AEGIS_WIRED_PROVER_PHASE=([^\s]+)\s+elapsed_ms=(\d+)\s+rows=(\d+)\s+VmRSS:\s*(\d+)\s+kB\s+VmHWM:\s*(\d+)\s+kB(?:\s+RssAnon:\s*(\d+)\s+kB\s+RssFile:\s*(\d+)\s+kB\s+VmSwap:\s*(\d+)\s+kB\s+VmData:\s*(\d+)\s+kB)?/);
    if(!m)continue;
    entries.push({
      phase:m[1],elapsed_ms:Number(m[2]),rows:Number(m[3]),
      rss_kib:Number(m[4]),hwm_kib:Number(m[5]),
      anonymous_kib:m[6]===undefined?null:Number(m[6]),
      file_backed_kib:m[7]===undefined?null:Number(m[7]),
      swap_kib:m[8]===undefined?null:Number(m[8]),
      virtual_data_kib:m[9]===undefined?null:Number(m[9]),
    });
  }
  const phases={};
  for(const e of entries){
    const old=phases[e.phase];
    if(!old||e.rss_kib>old.peak_sample_rss_kib)
      phases[e.phase]={
        samples:(old?.samples??0)+1,
        peak_sample_rss_kib:e.rss_kib,
        at_elapsed_ms:e.elapsed_ms,
      };
    else phases[e.phase].samples++;
  }
  const firstProver=entries.find(e=>e.phase==='batch-stark-progress');
  const lastPrep=entries.findLast(e=>e.phase==='public-preprocessed-committed');
  const peak=entries.reduce((a,b)=>!a||b.rss_kib>a.rss_kib?b:a,null);
  const baseline=lastPrep?.rss_kib??null;
  return Object.freeze({
    schema:'AEGIS_SHA512_NATIVE_MEMORY_PHASES_V1',
    samples:entries.length,
    phases,
    post_preprocessing_rss_kib:baseline,
    first_batch_stark_rss_kib:firstProver?.rss_kib??null,
    maximum_sampled_rss_kib:peak?.rss_kib??null,
    maximum_sampled_rss_phase:peak?.phase??null,
    maximum_sampled_rss_elapsed_ms:peak?.elapsed_ms??null,
    batch_minus_preprocessing_kib:
      peak&&baseline!==null?Math.max(0,peak.rss_kib-baseline):null,
    max_sampled_swap_kib:entries.length?
      Math.max(...entries.map(e=>e.swap_kib??0)):null,
    measurement_is_only_sampled_rss:true,
    peak_gnu_time_may_be_higher:true,
    polynomial_allocation_attribution_proved:false,
    pq128_demonstrated:false,
  });
}
if(process.argv[1]?.endsWith('/sha512-memory-phases.mjs')){
  const log=process.argv[2];
  if(!log)throw new TypeError('USAGE: node sha512-memory-phases.mjs <logfile>');
  process.stdout.write(JSON.stringify(
    analyzeSha512MemoryLog(readFileSync(log,'utf8')),null,2)+'\n');
}
