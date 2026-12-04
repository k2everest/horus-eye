#!/usr/bin/env bash
# Research-only patched p3-fri 0.8.0, never a consensus dependency.
set -euo pipefail
umask 077
mode="--smoke"
if (( $# > 0 )); then mode="$1"; fi
case "$mode" in --prepare|--smoke|--one-sha512) ;; *)
  echo 'Usage: bash test-fri-memory-overlay.sh --prepare|--smoke|--one-sha512' >&2
  exit 64;;
esac
for tool in cargo rustc node git; do
  command -v "$tool" >/dev/null || { echo "MISSING_TOOL: $tool" >&2; exit 78; }
done
[[ "$(node -p 'process.versions.node.split(".")[0]')" == "24" ]] ||
  { echo NODE24_REQUIRED >&2; exit 78; }
root=$(git rev-parse --show-toplevel)
cd "$root"
manifest=aegis-flow/experiments/pq128/v4/plonky3/Cargo.toml
script=aegis-flow/experiments/pq128/v4/plonky3/scripts/prepare-fri-memory-overlay.mjs
overlay="$root/work/pq128-fri-memory-overlay/p3-fri-0.8.0"
mkdir -p work
cargo fetch --manifest-path "$manifest"
if [[ -e "$overlay" ]]; then
  echo "P3_FRI_PATCH_OVERLAY_ALREADY_EXISTS: $overlay" >&2
  echo 'Preserve evidence and remove only work/pq128-fri-memory-overlay before a fresh run.' >&2
  exit 78
fi
AEGIS_FRI_MEMORY_OVERLAY="$overlay" node "$script" > work/pq128-fri-memory-patch-manifest.json
if [[ "$mode" == "--prepare" ]]; then
  echo "AEGIS_P3_FRI_PATCH_PREPARED=$overlay"
  exit 0
fi
# Override only p3-fri in this invocation. No repository manifest or
# existing globally installed crate is modified.
patch_arg="patch.crates-io.p3-fri.path=\"$overlay\""
RUSTFLAGS='-C target-cpu=native' cargo --config "$patch_arg" build \
  --release --features parallel-sha512-research --manifest-path "$manifest"
# The native x86-64 AVX2/AVX512 code path is valid for standard BabyBear,
# but the separately gated BabyBear16 research spike requires a temporary
# Monty31 SIMD patch and does not implement MontyParametersAVX2 upstream.
# Cargo compiles all #[cfg(test)] modules even with a test-name filter.
# Compile the Rust TEST binary for baseline x86-64 (no AVX2), as the
# successful ordinary CI does; the actual RELEASE prover stays native.
RUSTFLAGS='-C target-cpu=x86-64 -C target-feature=-avx2,-avx512f' cargo --config "$patch_arg" test \
  --release --features parallel-sha512-research --manifest-path "$manifest" \
  wired_r1cs::tests:: -- --test-threads=1
binary="$root/aegis-flow/experiments/pq128/v4/plonky3/target/release/aegis-v4-plonky3-lab"
AEGIS_V4_P3_INTEGRATION=1 AEGIS_V4_P3_BINARY="$binary" \
  node --test aegis-flow/experiments/pq128/v4/wired-r1cs.integration.test.mjs
if [[ "$mode" == "--smoke" ]]; then
  echo 'AEGIS_P3_FRI_MEMORY_PATCH_SMOKE_VERIFIED: native prove/verify OK'
  exit 0
fi
for tool in timeout awk; do
  command -v "$tool" >/dev/null || { echo "MISSING_TOOL: $tool" >&2; exit 78; }
done
[[ -x /usr/bin/time ]] || { echo GNU_TIME_REQUIRED >&2; exit 78; }
mem_kib=$(awk '/^MemTotal:/ {print $2; exit}' /proc/meminfo)
if [[ ! "$mem_kib" =~ ^[0-9]+$ ]] || (( mem_kib < 48*1024*1024 )); then
  echo AEGIS_48GIB_PHYSICAL_MEMORY_REQUIRED >&2
  exit 78
fi
for limit_file in /sys/fs/cgroup/memory.max /sys/fs/cgroup/memory/memory.limit_in_bytes; do
  if [[ -r "$limit_file" ]]; then
    limit=$(cat "$limit_file")
    if [[ "$limit" =~ ^[0-9]+$ ]] && (( limit < 48*1024*1024*1024 )); then
      echo "AEGIS_48GIB_CGROUP_LIMIT_REQUIRED: $limit" >&2
      exit 78
    fi
  fi
done
profile="$root/work/sha512-pcs-fri-memory-patched-profile.json"
log="$root/work/sha512-pcs-fri-memory-patched.log"
[[ ! -e "$profile" && ! -e "$log" ]] ||
  { echo 'PATCH_BENCHMARK_ALREADY_EXISTS; preserve existing evidence' >&2; exit 78; }
set -o pipefail
AEGIS_V4_P3_INTEGRATION=1 \
AEGIS_V4_P3_PROFILE=1 \
AEGIS_V4_P3_BINARY="$binary" \
AEGIS_SHA512_BENCH_ALLOCATOR='glibc-p3-fri-memory-patch' \
AEGIS_SHA512_PROFILE_ARTIFACT="$profile" \
AEGIS_SHA512_PROVER_TIMEOUT_MS=1200000 \
RAYON_NUM_THREADS=2 \
  /usr/bin/time -v timeout --signal=TERM --kill-after=30s 1320s \
  node --test --test-concurrency=1 \
  aegis-flow/experiments/pq128/v4/sha512-wired-native.integration.test.mjs \
  2>&1 | tee "$log"
node --input-type=module - "$profile" <<'JS'
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const p=JSON.parse(readFileSync(process.argv[2],'utf8'));
assert.equal(p.schema,'AEGIS_SHA512_NATIVE_PROVER_RESOURCE_PROFILE_V1');
assert.equal(p.native_exit_code,0);
assert.ok(p.peak_rss_kib>0);
assert.equal(p.pq128_demonstrated,false);
console.log('AEGIS_P3_FRI_MEMORY_PATCHED_SHA512_PROFILE='+JSON.stringify(p));
JS
echo "AEGIS_P3_FRI_MEMORY_PATCHED_SHA512_VERIFIED $profile"
baseline="$root/work/sha512-one-highmem-profile.json"
if [[ -s "$baseline" ]]; then
  node aegis-flow/experiments/pq128/v4/p3-fri-memory-comparison.mjs \
    "$baseline" "$profile" "$root/work/sha512-pcs-fri-memory-delta.json"
fi
echo 'Not a six-SHA512 proof, quantum soundness proof, or ZK certificate.'
