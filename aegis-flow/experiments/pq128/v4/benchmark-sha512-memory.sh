#!/usr/bin/env bash
# AEGIS V4 experiment ONLY. Same SHA512/LogUp/FRI/HidingFriPcs proof, varying
# process allocation/worker scheduling. Four independent prove + verify runs.
# Does not execute the 6-SHA512 financial proof or authorize PQ128.
set -euo pipefail
umask 077

mode="${1:---check}"
if [[ "$mode" != "--check" && "$mode" != "--compare" ]]; then
  echo "USAGE: bash benchmark-sha512-memory.sh --check|--compare" >&2
  exit 64
fi
[[ "$(uname -s)" == "Linux" ]] || { echo AEGIS_LINUX_REQUIRED >&2; exit 78; }
for c in awk node cargo rustc timeout; do
  command -v "$c" >/dev/null || { echo "MISSING_TOOL: $c" >&2; exit 78; }
done
[[ -x /usr/bin/time ]] || { echo GNU_TIME_REQUIRED >&2; exit 78; }
[[ "$(node -p 'process.versions.node.split(".")[0]')" == "24" ]] ||
  { echo NODE24_REQUIRED >&2; exit 78; }

root=$(git rev-parse --show-toplevel)
cd "$root"
bench="aegis-flow/experiments/pq128/v4/sha512-wired-native.integration.test.mjs"
manifest="aegis-flow/experiments/pq128/v4/plonky3/Cargo.toml"
binary="$root/aegis-flow/experiments/pq128/v4/plonky3/target/release/aegis-v4-plonky3-lab"
dir="$root/work/sha512-allocator-comparison"
jemalloc="/usr/lib/x86_64-linux-gnu/libjemalloc.so.2"

# Start from actual physical availability and cgroup capacity. This is a
# 1-hash benchmark, so the host requirement stays at 48 GiB as in the
# already successful one-hash script.
mem_kib=$(awk '/^MemTotal:/ {print $2;exit}' /proc/meminfo)
[[ "$mem_kib" =~ ^[0-9]+$ ]] && (( mem_kib >= 48*1024*1024 )) ||
  { echo AEGIS_ONE_SHA512_48GIB_RAM_REQUIRED >&2; exit 78; }
for limit_file in /sys/fs/cgroup/memory.max /sys/fs/cgroup/memory/memory.limit_in_bytes; do
  if [[ -r "$limit_file" ]]; then
    limit=$(cat "$limit_file")
    if [[ "$limit" =~ ^[0-9]+$ ]] && (( limit < 48*1024*1024*1024 )); then
      echo "CGROUP_MEMORY_LESS_THAN_48GIB: $limit" >&2
      exit 78
    fi
  fi
done

echo "AEGIS_SHA512_ALLOCATOR_RESEARCH platform=$(uname -m) mem_total_kib=$mem_kib"
echo "commit=$(git rev-parse HEAD)"
if [[ "$mode" == "--check" ]]; then
  echo "glibc variant: available"
  if [[ -r "$jemalloc" ]]; then
    echo "jemalloc variant: available ($jemalloc)"
  else
    echo "jemalloc variant: missing; install Ubuntu package libjemalloc2"
  fi
  echo "No proving occurred. --compare runs FOUR complete native proofs."
  exit 0
fi

# Comparing independent executions; protect previous evidence by refusing
# to overwrite a completed or partial benchmark.
[[ ! -e "$dir" ]] || { echo "BENCHMARK_DIRECTORY_ALREADY_EXISTS: $dir" >&2; exit 78; }
[[ -r "$jemalloc" ]] ||
  { echo "MISSING_JEMALLOC: sudo apt install libjemalloc2" >&2; exit 78; }
mkdir -m 700 -p "$dir"
cargo generate-lockfile --manifest-path "$manifest"
RUSTFLAGS='-C target-cpu=native' cargo build --locked --release \
  --features parallel-sha512-research --manifest-path "$manifest"

# The same trusted bytecode and proof verifier are regenerated in each run.
# The first experiment is the current glibc/Rayon baseline, the second
# reduces Rayon workers, and the third uses an opt-in Linux jemalloc arena.
run_one(){
  local label="$1" workers="$2" allocator="$3" trim="$4"
  local outfile="$dir/${label}.json" logfile="$dir/${label}.log"
  echo "AEGIS_SHA512_RUN_START label=$label threads=$workers allocator=$allocator"
  if [[ "$allocator" == "jemalloc" ]]; then
    env -u MALLOC_ARENA_MAX \
      LD_PRELOAD="$jemalloc" \
      MALLOC_CONF="narenas:2,dirty_decay_ms:0,muzzy_decay_ms:0,background_thread:true" \
      AEGIS_SHA512_BENCH_ALLOCATOR=jemalloc \
      AEGIS_V4_P3_TRIM_AFTER_PREPROCESS="$trim" \
      AEGIS_V4_P3_PROFILE=1 \
      AEGIS_V4_P3_INTEGRATION=1 \
      AEGIS_V4_P3_BINARY="$binary" \
      AEGIS_SHA512_PROFILE_ARTIFACT="$outfile" \
      AEGIS_SHA512_PROVER_TIMEOUT_MS=1200000 \
      RAYON_NUM_THREADS="$workers" \
      /usr/bin/time -v timeout --signal=TERM --kill-after=30s 1320s \
        node --test --test-concurrency=1 "$bench" \
        2>&1 | tee "$logfile"
  else
    env -u LD_PRELOAD -u MALLOC_CONF \
      MALLOC_ARENA_MAX=2 \
      AEGIS_SHA512_BENCH_ALLOCATOR=glibc \
      AEGIS_V4_P3_TRIM_AFTER_PREPROCESS="$trim" \
      AEGIS_V4_P3_PROFILE=1 \
      AEGIS_V4_P3_INTEGRATION=1 \
      AEGIS_V4_P3_BINARY="$binary" \
      AEGIS_SHA512_PROFILE_ARTIFACT="$outfile" \
      AEGIS_SHA512_PROVER_TIMEOUT_MS=1200000 \
      RAYON_NUM_THREADS="$workers" \
      /usr/bin/time -v timeout --signal=TERM --kill-after=30s 1320s \
        node --test --test-concurrency=1 "$bench" \
        2>&1 | tee "$logfile"
  fi
  [[ -s "$outfile" ]] || { echo "MISSING_RESULT: $label" >&2; exit 1; }
  node aegis-flow/experiments/pq128/v4/sha512-memory-phases.mjs "$logfile" > "$dir/${label}-phases.json"
  node --input-type=module - "$outfile" <<'JS'
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const r=JSON.parse(readFileSync(process.argv[2],'utf8'));
assert.equal(r.schema,'AEGIS_SHA512_NATIVE_PROVER_RESOURCE_PROFILE_V1');
assert.equal(r.native_exit_code,0);
assert.ok(r.peak_rss_kib>0);
assert.equal(r.pq128_demonstrated,false);
console.log('AEGIS_SHA512_ALLOCATOR_MEASURED='+JSON.stringify({
  mode:r.benchmark_allocator,threads:r.benchmark_rayon_threads,trim:r.benchmark_glibc_trim,
  peak_rss_kib:r.peak_rss_kib,wall_clock:r.wall_clock,
  program_sha512:r.program_sha512
}));
JS
}
run_one "glibc-rayon2" 2 glibc 0
run_one "glibc-rayon2-trim" 2 glibc 1
run_one "glibc-rayon1" 1 glibc 0
run_one "jemalloc-rayon2" 2 jemalloc 0

node --input-type=module - "$dir" <<'JS'
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const dir=process.argv[2], labels=['glibc-rayon2','glibc-rayon2-trim','glibc-rayon1','jemalloc-rayon2'];
const results=labels.map(label=>{
  const r=JSON.parse(readFileSync(join(dir,label+'.json'),'utf8'));
  assert.equal(r.native_exit_code,0);
  return {label,peak_rss_kib:r.peak_rss_kib,
    peak_rss_gib:Number((r.peak_rss_kib/1048576).toFixed(3)),
    wall_clock:r.wall_clock,program_sha512:r.program_sha512};
});
assert.equal(new Set(results.map(r=>r.program_sha512)).size,1,
  'Same public program is mandatory for a valid allocator comparison');
const baseline=results[0];
const summary={schema:'AEGIS_SHA512_ALLOCATOR_COMPARISON_V1',
  benchmark:results,
  smallest_measured_rss:results.reduce((a,b)=>
    a.peak_rss_kib<=b.peak_rss_kib?a:b).label,
  variation_from_glibc_rayon2_percent:results.map(r=>({
    label:r.label,percent:Number((100*(r.peak_rss_kib/baseline.peak_rss_kib-1)).toFixed(2))
  })),
  run_is_same_one_sha512_program:true,
  prove_and_verify_required_for_each_mode:true,
  financial_six_sha512_proved:false,
  pq128_demonstrated:false,production_ready:false};
writeFileSync(join(dir,'comparison.json'),JSON.stringify(summary,null,2)+'\n');
console.log('AEGIS_SHA512_ALLOCATOR_COMPARISON='+JSON.stringify(summary,null,2));
JS
echo "AEGIS_SHA512_ALLOCATOR_BENCHMARK_COMPLETE: $dir/comparison.json"
