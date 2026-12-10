#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
# No Cargo dependencies or upstream overlays needed for this benchmark.
rustc --edition=2024 -C opt-level=3 "$here/fast-rs-bench.rs" -o "$tmp/timing"
rustc --edition=2024 -C opt-level=3 --cfg 'feature="fast-rs-operation-count"' "$here/fast-rs-bench.rs" -o "$tmp/counting"
if [[ $# == 0 ]]; then set -- 16 18 20; fi
for exp in "$@"; do
  "$tmp/timing" "$exp"
  "$tmp/counting" "$exp"
done
