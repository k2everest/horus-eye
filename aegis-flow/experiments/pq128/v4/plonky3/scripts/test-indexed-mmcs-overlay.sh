#!/usr/bin/env bash
set -euo pipefail
root=$(git rev-parse --show-toplevel)
cd "$root"
manifest=aegis-flow/experiments/pq128/v4/plonky3/Cargo.toml
out="$root/work/pq128-indexed-mmcs-overlay"
cargo fetch --locked --manifest-path "$manifest"
node aegis-flow/experiments/pq128/v4/plonky3/scripts/prepare-indexed-mmcs-overlay.mjs "$out"
# Copy the lab and path dependency tree into an isolated workdir so Cargo
# does not rewrite the checked-in lockfile when local crates are selected.
cp -a aegis-flow/experiments/pq128 "$out/lab"
args=()
for crate in commit fri batch-stark; do
 args+=(--config "patch.crates-io.p3-$crate.path=\"$out/p3-$crate-0.8.0\"")
done
cargo "${args[@]}" test --release --features indexed-mmcs-overlay \
 --manifest-path "$out/lab/v4/plonky3/Cargo.toml" indexed_full_history_native_wired_proof -- --test-threads=1
cargo "${args[@]}" test --release --features indexed-mmcs-overlay \
 --manifest-path "$out/lab/v4/plonky3/Cargo.toml" indexed_database_mixed_height_and_small_cap_regressions -- --test-threads=1
