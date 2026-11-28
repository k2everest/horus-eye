#!/usr/bin/env bash
# AEGIS PQ128 RESEARCH ONLY: true 1-input/1-output SIX-SHA512 single
# Plonky3 WiredAir+LogUp proof with independently rebuilt public program.
# --preflight (default): read-only public sizing, valid on the existing 64GiB EC2.
# --prove: opt-in expensive private-fixture proof, requires adequate RAM.
# No mainnet activation, proof-of-knowledge, ZK or QROM certification.
set -euo pipefail
umask 077

mode="${1:---preflight}"
if [[ "$mode" != "--preflight" && "$mode" != "--prove" ]]; then
  echo 'Usage: bash run-six-sha512-highmem.sh [--preflight|--prove]' >&2
  exit 64
fi
if [[ "$(uname -s)" != Linux ]]; then
  echo 'AEGIS_SIX_SHA512_LINUX_REQUIRED' >&2
  exit 78
fi
for command in node git awk; do
  command -v "$command" >/dev/null || { echo "MISSING_TOOL: $command" >&2; exit 78; }
done
if [[ "$(node -p 'process.versions.node.split(".")[0]')" != "24" ]]; then
  echo 'AEGIS_SIX_SHA512_NODE24_REQUIRED' >&2
  exit 78
fi
root=$(git rev-parse --show-toplevel)
cd "$root"
sizing=aegis-flow/experiments/pq128/v4/financial-capacity-preflight.mjs
gate=aegis-flow/experiments/pq128/v4/financial-memory-gate.mjs

echo 'AEGIS_SIX_SHA512_PUBLIC_GEOMETRY:'
node "$sizing"
echo 'AEGIS_SIX_SHA512_NATIVE_E8_WARNING: This run uses extension-8, 320 FRI queries, 8 hiding codewords; NOT experimental BabyBear16, NOT PQ128'
echo 'AEGIS_SIX_SHA512_MEMORY_SCREEN:'
if [[ "$mode" == "--preflight" ]]; then
  node "$gate"
  echo 'AEGIS_SIX_SHA512_PREFLIGHT_ONLY: no witness or proof was generated'
  exit 0
fi

# The gate uses actual MemAvailable and remaining cgroup allocation. Its
# measured one-hash extrapolation with 50% headroom is an engineering screen,
# NOT a proven upper bound. Do not bypass it with swap or fake environment vars.
node "$gate" --require-capacity

for command in cargo rustc timeout tee sha512sum; do
  command -v "$command" >/dev/null || { echo "MISSING_TOOL: $command" >&2; exit 78; }
done
if [[ ! -x /usr/bin/time ]]; then
  echo 'AEGIS_SIX_SHA512_GNU_TIME_REQUIRED' >&2
  exit 78
fi
manifest=aegis-flow/experiments/pq128/v4/plonky3/Cargo.toml
binary="$root/aegis-flow/experiments/pq128/v4/plonky3/target/release/aegis-v4-plonky3-lab"
mkdir -p "$root/work"
profile="$root/work/six-sha512-financial-profile.json"
retained="$root/work/six-sha512-synthetic-proof"
offline_verdict="$root/work/six-sha512-offline-verification.json"
evidence_manifest="$root/work/six-sha512-evidence-manifest.json"
if [[ -e "$retained" || -e "$profile" || -e "$offline_verdict" || -e "$evidence_manifest" ]]; then
  echo "AEGIS_SIX_SHA512_EXISTING_EVIDENCE_REFUSE_OVERWRITE: $root/work" >&2
  exit 78
fi
git rev-parse HEAD > "$root/work/six-sha512-source-commit.txt"
chmod 600 "$root/work/six-sha512-source-commit.txt"
echo 'AEGIS_SIX_SHA512_EXPERIMENTAL_PROVING_STARTED'
echo 'Research uses SYNTHETIC notes only. Do not substitute real wallet secrets.'
cargo generate-lockfile --manifest-path "$manifest"
RUSTFLAGS='-C target-cpu=native' cargo build --locked --release \
  --features parallel-sha512-research --manifest-path "$manifest"
# Pin the executable at the moment it is built, before the proof exists.
# This is local artifact integrity, NOT an independently audited binary.
trusted_binary_sha512=$(sha512sum "$binary" | awk '{print $1}')
if [[ ! "$trusted_binary_sha512" =~ ^[0-9a-f]{128}$ ]]; then
  echo 'AEGIS_INVALID_PRE_PROVE_BINARY_PIN' >&2
  exit 78
fi

AEGIS_V4_FULL_WIRED_SHA512=1 \
AEGIS_V4_P3_PROFILE=1 \
AEGIS_V4_P3_BINARY="$binary" \
AEGIS_FULL_SHA512_PROFILE_ARTIFACT="$profile" \
AEGIS_FULL_SHA512_RETAIN_DIR="$retained" \
AEGIS_FULL_SHA512_PROVER_TIMEOUT_MS=1800000 \
RAYON_NUM_THREADS="${RAYON_NUM_THREADS:-2}" \
NODE_OPTIONS='--max-old-space-size=8192' \
  /usr/bin/time -v timeout --signal=TERM --kill-after=30s 2400s \
  node --test --test-concurrency=1 \
  aegis-flow/experiments/pq128/v4/full-single-transfer.integration.test.mjs

node --input-type=module - "$profile" <<'JS'
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const data=JSON.parse(readFileSync(process.argv[2],'utf8'));
assert.equal(data.schema,'AEGIS_SIX_SHA512_FINANCIAL_PROVER_RESOURCE_V1');
assert.equal(data.hash_calls,6);
assert.ok(data.gate_count>1_000_000);
assert.equal(data.native_exit_code,0);
assert.equal(data.native_proof_generated,true);
assert.equal(data.independent_financial_verification,true);
assert.equal(data.statement_rebinding_rejected,true);
assert.equal(data.zero_knowledge_proved,false);
assert.equal(data.qrom_soundness_proved,false);
assert.equal(data.pq128_demonstrated,false);
assert.equal(data.production_ready,false);
JS
# Independently recompile and verify a retained public receipt after the
# original test process has terminated. The verifying facade reconstructs
# the full circuit from the public financial statement, not from the proof.
node --input-type=module - "$profile" "$retained" "$binary" "$offline_verdict" "$trusted_binary_sha512" <<'JS'
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {verifyRetainedSixSha512} from './aegis-flow/experiments/pq128/v4/verify-retained-six-sha512.mjs';
const [profileFile,retainedDir,binaryPath,output,preProveBinarySha512]=process.argv.slice(2);
const profile=JSON.parse(readFileSync(profileFile,'utf8'));
assert.equal(profile.prover_binary_sha512,preProveBinarySha512,
  'executable changed after proof preparation');
const result=verifyRetainedSixSha512({
  retainedDir,binaryPath,
  expectedStatementDigest512:profile.statement_digest512,
  expectedBinarySha512:preProveBinarySha512,
});
assert.equal(result.valid,true,'independent retained financial verifier rejected');
assert.equal(result.financial_relation_proved,true);
assert.equal(result.hash_calls,6);
assert.equal(result.pq128_demonstrated,false);
assert.equal(result.production_ready,false);
writeFileSync(output,JSON.stringify(result,null,2)+'\n',{mode:0o600,flag:'wx'});
JS

# Evidence manifest hashes only the public/synthetic receipt, not the
# raw private witness. Proof confidentiality must NOT be assumed until
# a separate full zero-knowledge theorem and implementation audit exist.
node --input-type=module - "$profile" "$retained" "$binary" "$offline_verdict" "$evidence_manifest" <<'JS'
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const [profilePath,retained,binary,verdictPath,out]=process.argv.slice(2);
const profile=JSON.parse(readFileSync(profilePath,'utf8'));
const verified=JSON.parse(readFileSync(verdictPath,'utf8'));
assert.equal(verified.valid,true);
assert.equal(profile.hash_calls,6);
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const files=[
  ['financial_profile.json',profilePath],
  ['public_program.bin',join(retained,'trusted-public-program.bin')],
  ['public_statement.json',join(retained,'public-statement.json')],
  ['stark_proof.json',join(retained,'financial-proof.json')],
  ['independent_verification.json',verdictPath],
  ['native_binary',binary],
  ['git_commit', 'work/six-sha512-source-commit.txt'],
];
const evidence={
  schema:'AEGIS_SIX_SHA512_FULL_PROOF_EVIDENCE_V1',
  source_commit:readFileSync(files[6][1],'utf8').trim(),
  hashes:files.map(([label,p])=>({label,sha256:sha256(readFileSync(p))})),
  six_sha512_same_native_stark_proof:true,
  independently_recompiled_financial_verifier_accepted:true,
  no_private_witness_retained:true,
  full_financial_relation_proved:true,
  proof_uses_native_extension_degree:8,
  BabyBear16_integrated_into_this_proof:false,
  soundness_128_bits_proved:false,
  round_by_round_knowledge_soundness_proved:false,
  full_zero_knowledge_proved:false,
  qrom_128_bits_proved:false,
  pq128_demonstrated:false,
  commercial_release_allowed:false,
};
writeFileSync(out,JSON.stringify(evidence,null,2)+'\n',{mode:0o600,flag:'wx'});
JS
echo "AEGIS_SIX_SHA512_FINANCIAL_EXPERIMENT_VERIFIED profile=$profile"
echo "AEGIS_SIX_SHA512_FINANCIAL_RECEIPT_INDEPENDENTLY_VERIFIED=$offline_verdict"
echo "AEGIS_SIX_SHA512_EVIDENCE_MANIFEST=$evidence_manifest"
echo "Synthetic proof and public program retained LOCALLY at $retained"
echo 'RESEARCH ONLY: not PQ128, QROM, knowledge soundness or zero knowledge.'
