import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeSha512MemoryLog} from './sha512-memory-phases.mjs';

const sample=(phase,t,rss,anon,swap)=>(
  '# AEGIS_WIRED_PROVER_PHASE='+phase+' elapsed_ms='+t+' rows=524288 '+
  'VmRSS: '+rss+' kB VmHWM: '+rss+' kB RssAnon: '+anon+
  ' kB RssFile: 1000 kB VmSwap: '+swap+' kB VmData: 50000 kB');

test('memory phase profiler separates preprocessing, batch peak and swap',()=>{
  const d=analyzeSha512MemoryLog([
    sample('public-preprocessed-committed',1000,2000000,1999000,0),
    sample('batch-stark-progress',5000,10000000,9999000,0),
    sample('batch-stark-progress',10000,15000000,14999000,0),
    sample('batch-stark-progress',15000,14000000,13999000,1000),
    sample('batch-stark-complete',20000,9000000,8999000,0),
  ].join('\n'));
  assert.equal(d.samples,5);
  assert.equal(d.post_preprocessing_rss_kib,2000000);
  assert.equal(d.maximum_sampled_rss_kib,15000000);
  assert.equal(d.batch_minus_preprocessing_kib,13000000);
  assert.equal(d.maximum_sampled_rss_phase,'batch-stark-progress');
  assert.equal(d.max_sampled_swap_kib,1000);
  assert.equal(d.phases['batch-stark-progress'].samples,3);
  assert.equal(d.polynomial_allocation_attribution_proved,false);
  assert.equal(d.pq128_demonstrated,false);
});

test('memory profiler fails closed on uninstrumented logs',()=>{
  const d=analyzeSha512MemoryLog('some other log\n');
  assert.equal(d.samples,0);
  assert.equal(d.maximum_sampled_rss_kib,null);
  assert.equal(d.batch_minus_preprocessing_kib,null);
  assert.equal(d.polynomial_allocation_attribution_proved,false);
});
