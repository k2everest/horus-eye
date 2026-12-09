#!/usr/bin/env bash
# Research-only Plonky3 0.8.0 degree-12 and degree-16 compatibility probe.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MANIFEST="$ROOT/Cargo.toml"
TARGET="${CARGO_TARGET_DIR:-$ROOT/target}"
echo "AEGIS_PQ128_FIELD12_FIELD16_PATCHED_SPIKE_ONLY: start"
cargo test --locked --release --manifest-path "$MANIFEST" --target-dir "$TARGET" --no-run
TEMP="$(mktemp -d)"
trap 'rm -rf "$TEMP"' EXIT
HOST="$(rustc -vV | sed -n 's/^host: //p')"
cargo metadata --locked --format-version 1 --filter-platform "$HOST" \
  --manifest-path "$MANIFEST" > "$TEMP/metadata.json"
PATCHED_MANIFEST_DIR="$TEMP/lab/v4/plonky3"
PATCHED_GUEST_DIR="$TEMP/lab/native/guest"
mkdir -p "$PATCHED_MANIFEST_DIR" "$PATCHED_GUEST_DIR"
cp -a "$MANIFEST" "$ROOT/src" "$PATCHED_MANIFEST_DIR/"
cp -a "$ROOT/../../native/guest/Cargo.toml" "$ROOT/../../native/guest/src" "$PATCHED_GUEST_DIR/"
python3 - "$TEMP" "$ROOT/Cargo.lock" "$PATCHED_MANIFEST_DIR/Cargo.lock" <<'PY'
import json
from pathlib import Path
import shutil
import sys

temp, source_lock, patched_lock = map(Path, sys.argv[1:])
packages = json.loads((temp / "metadata.json").read_text())["packages"]
registry = "registry+https://github.com/rust-lang/crates.io-index"
crates = {"p3-matrix", "p3-monty-31"}
for name in sorted(crates):
    candidates = [p for p in packages if p["name"] == name]
    if len(candidates) != 1:
        raise SystemExit(f"expected one resolved {name} package")
    pkg = candidates[0]
    if pkg["source"] != registry or pkg["version"] != "0.8.0":
        raise SystemExit(f"expected registry {name} 0.8.0")
    shutil.copytree(Path(pkg["manifest_path"]).parent, temp / name)

# A Cargo path override keeps the package version and dependencies but
# has no registry source or checksum. Preserve every other lock entry.
original = source_lock.read_text()
sections = original.split("[[package]]\n")
replaced = set()
for index, section in enumerate(sections[1:], 1):
    for name in crates:
        header = f'name = "{name}"\nversion = "0.8.0"\nsource = "{registry}"\nchecksum = "'
        if section.startswith(header):
            lines = section.splitlines(keepends=True)
            sections[index] = "".join(lines[:2] + lines[4:])
            replaced.add(name)
if replaced != crates:
    raise SystemExit("missing patched package in the pinned Cargo.lock")
patched_lock.write_text("[[package]]\n".join(sections))
PY
python3 - "$TEMP/p3-monty-31/src/extension.rs" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); s=p.read_text()
old='_ => panic!("Unsupported binomial extension degree: {}", WIDTH),'
new='_ => binomial_mul(a, b, res, <Self as BinomiallyExtendable<WIDTH>>::W),'
assert s.count(old)==1, "PINNED_MONTY31_MUL_FALLBACK_NOT_FOUND"
s=s.replace(old,new)
old_import='QuinticTrinomialExtendable, binomial_square,'
new_import='QuinticTrinomialExtendable, binomial_mul, binomial_square,'
assert s.count(old_import)==1, "PINNED_MONTY31_BINOMIAL_IMPORT_NOT_FOUND"
s=s.replace(old_import,new_import)
assert 'panic!("Unsupported binomial extension degree' not in s
p.write_text(s)
print('AEGIS_RESEARCH_PATCH_APPLIED: generic p3-field::binomial_mul for D=12/16')
PY
python3 - "$TEMP/p3-matrix/src/lib.rs" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]); s=p.read_text()
old='''                let coeff_accs = T::Packing::coeffwise_dot_product(
                    d,
                    vec.iter()
                        .zip(row_packed)
                        .map(|(v, r)| (v.as_basis_coefficients_slice(), r)),
                );

                // Construct the result ExtPacking from the accumulators and sum the coefficients.
                let packed_result =
                    EF::ExtensionPacking::from_basis_coefficients_fn(|i| coeff_accs[i]);'''
new='''                let packed_result = if d <= 8 {
                    let coeff_accs = T::Packing::coeffwise_dot_product(
                        d,
                        vec.iter()
                            .zip(row_packed)
                            .map(|(v, r)| (v.as_basis_coefficients_slice(), r)),
                    );
                    EF::ExtensionPacking::from_basis_coefficients_fn(|i| coeff_accs[i])
                } else {
                    // Generic fallback for D>8. The optimized
                    // packed coefficient accumulator is hardcoded to D<=8.
                    vec.iter().zip(row_packed).fold(
                        EF::ExtensionPacking::ZERO,
                        |acc, (v, r)| acc + *v * r,
                    )
                };'''
assert s.count(old)==1, "PINNED_MATRIX_D8_FAST_PATH_NOT_FOUND"
s=s.replace(old,new)
p.write_text(s)
print('AEGIS_RESEARCH_PATCH_APPLIED: generic rowwise packed D>8 fallback')
PY
node "$ROOT/../../qrom-research/babybear16-group-certificate.mjs" > "$TEMP/e16-order.json"
export AEGIS_E16_ORDER_CERTIFICATE="$TEMP/e16-order.json"
# Both overrides and the derived lock live in the temporary directory.
PATCH="patch.crates-io.p3-monty-31.path=\"$TEMP/p3-monty-31\""
MATRIX_PATCH="patch.crates-io.p3-matrix.path=\"$TEMP/p3-matrix\""
cargo test --manifest-path "$PATCHED_MANIFEST_DIR/Cargo.toml" --target-dir "$TARGET" \
  --locked --offline --release \
  --config "$PATCH" \
  --config "$MATRIX_PATCH" \
  p3_babybear -- --ignored
echo "AEGIS_PQ128_FIELD12_FIELD16_PATCHED_SPIKE_ONLY: tests finished"
