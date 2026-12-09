#!/usr/bin/env bash
# AEGIS PQ128 RESEARCH. Never replaces default PCS dependencies.
# --smoke runs native WiredAir LogUp adversarial prove/verify in CI.
# --one-sha512 also benchmarks one complete SHA512 on a >=48 GiB host.
set -euo pipefail
umask 077
mode="${1:---smoke}"
case "$mode" in --prepare|--smoke|--one-sha512) ;; *)
  echo 'Usage: bash test-early-drop-memory-overlays.sh --prepare|--smoke|--one-sha512' >&2
  exit 64;;
esac
for tool in cargo rustc node git; do
  command -v "$tool" >/dev/null || { echo "MISSING_TOOL: $tool" >&2; exit 78; }
done
if [[ "$(node -p 'process.versions.node.split(".")[0]')" != "24" ]]; then
  echo AEGIS_NODE24_REQUIRED >&2
  exit 78
fi
root=$(git rev-parse --show-toplevel)
cd "$root"
manifest=aegis-flow/experiments/pq128/v4/plonky3/Cargo.toml
overlay="$root/work/pq128-early-drop-memory-overlays"
mkdir -p "$root/work"
if [[ -e "$overlay" ]]; then
  echo "AEGIS_OVERLAY_ALREADY_EXISTS_REFUSE_OVERWRITE: $overlay" >&2
  exit 78
fi
cargo fetch --manifest-path "$manifest"
AEGIS_EARLY_DROP_OVERLAY_ROOT="$overlay" node \
  aegis-flow/experiments/pq128/v4/plonky3/scripts/prepare-early-drop-memory-overlays.mjs \
  > "$root/work/pq128-early-drop-patch-manifest.json"
if [[ "$mode" == "--prepare" ]]; then
  echo "AEGIS_EARLY_DROP_OVERLAYS_PREPARED=$overlay"
  exit 0
fi

batch_arg="patch.crates-io.p3-batch-stark.path=\"$overlay/p3-batch-stark-0.8.0\""
fri_arg="patch.crates-io.p3-fri.path=\"$overlay/p3-fri-0.8.0\""
# Build exact same native proof engine with only two local source overlays.
RUSTFLAGS='-C target-cpu=native' cargo \
  --config "$batch_arg" --config "$fri_arg" \
  build --release --features parallel-sha512-research --manifest-path "$manifest"
# Cargo test compiles unrelated BabyBear16 spike modules even with test filter;
# keep these *test binaries* scalar to avoid the pinned AVX2 trait mismatch.
RUSTFLAGS='-C target-cpu=x86-64 -C target-feature=-avx2,-avx512f' cargo \
  --config "$batch_arg" --config "$fri_arg" \
  test --release --features parallel-sha512-research --manifest-path "$manifest" \
  wired_r1cs::tests:: -- --test-threads=1

# Rebuild native binary after scalar tests to ensure highmem benchmark uses
# the fastest separately cached native target for a fair comparison.
RUSTFLAGS='-C target-cpu=native' cargo \
  --config "$batch_arg" --config "$fri_arg" \
  build --release --features parallel-sha512-research --manifest-path "$manifest"
binary="$root/aegis-flow/experiments/pq128/v4/plonky3/target/release/aegis-v4-plonky3-lab"
AEGIS_V4_P3_INTEGRATION=1 AEGIS_V4_P3_BINARY="$binary" \
  node --test aegis-flow/experiments/pq128/v4/wired-r1cs.integration.test.mjs
echo 'AEGIS_EARLY_DROP_SMALL_STARK_PROVE_VERIFY_PASSED'
if [[ "$mode" == "--smoke" ]]; then
  echo 'AEGIS_EARLY_DROP_SMOKE_VERIFIED (not a highmem result or PQ128 proof)'
  exit 0
fi
for tool in timeout awk; do
  command -v "$tool" >/dev/null || { echo "MISSING_TOOL: $tool" >&2; exit 78; }
done
[[ -x /usr/bin/time ]] || { echo GNU_TIME_REQUIRED >&2; exit 78; }
mem_kib=$(awk '/^MemTotal:/ {print $2;exit}' /proc/meminfo)
if [[ ! "$mem_kib" =~ ^[0-9]+$ ]] || (( mem_kib < 48*1024*1024 )); then
  echo AEGIS_ONE_SHA512_48GIB_RAM_REQUIRED >&2
  exit 78
fi
for limit_file in /sys/fs/cgroup/memory.max /sys/fs/cgroup/memory/memory.limit_in_bytes; do
  if [[ -r "$limit_file" ]]; then
    limit=$(cat "$limit_file")
    if [[ "$limit" =~ ^[0-9]+$ ]] && (( limit < 48*1024*1024*1024 )); then
      echo "AEGIS_ONE_SHA512_48GIB_CGROUP_REQUIRED: $limit" >&2
      exit 78
    fi
  fi
done
profile="$root/work/sha512-early-drop-memory-profile.json"
log="$root/work/sha512-early-drop-memory.log"
[[ ! -e "$profile" && ! -e "$log" ]] || {
  echo 'AEGIS_PROTECTED_EXISTING_RESEARCH_EVIDENCE' >&2
  exit 78
}
set -o pipefail
AEGIS_V4_P3_INTEGRATION=1 \
AEGIS_V4_P3_PROFILE=1 \
AEGIS_V4_P3_BINARY="$binary" \
AEGIS_SHA512_BENCH_ALLOCATOR='glibc-plonky3-early-drop' \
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
JS
baseline="$root/work/sha512-one-highmem-profile.json"
if [[ -s "$baseline" ]]; then
  node aegis-flow/experiments/pq128/v4/p3-fri-memory-comparison.mjs \
    "$baseline" "$profile" "$root/work/sha512-early-drop-memory-delta.json"
fi
echo "AEGIS_EARLY_DROP_SHA512_PROVEN_AND_VERIFIED: $profile"
echo 'Research-only; six-SHA512 financial and PQ128 security remain unproven.'
