#!/usr/bin/env bash
set -euo pipefail
root=$(git rev-parse --show-toplevel)
cd "$root"
lab=aegis-flow/experiments/pq128/v4/plonky3
manifest="$lab/Cargo.toml"
out="$root/work/pq128-e16-indexed-overlay"
cargo fetch --locked --manifest-path "$manifest"
node "$lab/scripts/prepare-indexed-mmcs-overlay.mjs" "$out"
host=$(rustc -vV | sed -n 's/^host: //p')
cargo metadata --locked --format-version 1 --filter-platform "$host" --manifest-path "$manifest" > "$out/metadata.json"
python3 - "$out" <<'PY'
import json, shutil, sys
from pathlib import Path
out=Path(sys.argv[1])
packages=json.loads((out/'metadata.json').read_text())['packages']
for name in ['p3-monty-31','p3-matrix']:
    xs=[p for p in packages if p['name']==name and p['version']=='0.8.0' and p['source']=='registry+https://github.com/rust-lang/crates.io-index']
    assert len(xs)==1, name
    shutil.copytree(Path(xs[0]['manifest_path']).parent,out/(name+'-0.8.0'))
PY
python3 - "$out/p3-monty-31-0.8.0/src/extension.rs" <<'PY'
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
python3 - "$out/p3-matrix-0.8.0/src/lib.rs" <<'PY'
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

cp -a aegis-flow/experiments/pq128 "$out/lab"
args=()
for crate in commit fri batch-stark monty-31 matrix; do
 args+=(--config "patch.crates-io.p3-$crate.path=\"$out/p3-$crate-0.8.0\"")
done
# Only the new E16 experiment is selected; the legacy unpatched-panic
# regression must not run against the intentionally patched Monty backend.
cargo "${args[@]}" test --release --offline --features indexed-e16-overlay \
 --manifest-path "$out/lab/v4/plonky3/Cargo.toml" native_e16_indexed_full_history_768_wired -- --test-threads=1
# Public program sizing only: no private assignment or full proof allocation.
node aegis-flow/experiments/pq128/v4/prepare-e16-algebraic-public-program.mjs "$out/financial-program.bin"
export AEGIS_E16_PUBLIC_PROGRAM="$out/financial-program.bin"
export AEGIS_E16_SHAPE_REPORT="$out/financial-shape.json"
cargo "${args[@]}" test --release --offline --features indexed-e16-overlay \
 --manifest-path "$out/lab/v4/plonky3/Cargo.toml" native_e16_financial_public_algebraic_shape -- --test-threads=1 --nocapture
node --input-type=module - "$AEGIS_E16_SHAPE_REPORT" <<'JS'
import {readFileSync} from 'node:fs';
import {closure} from './aegis-flow/experiments/pq128/qrom-research/rrbr-e16-algebraic-closure.mjs';
const r=closure(JSON.parse(readFileSync(process.argv[2],'utf8')));
console.log('AEGIS_E16_CONDITIONAL_CLOSURE',JSON.stringify(r));
if(!r.algebraicTermsBelowTerminal||!r.conditionalResidualComponentPass||!r.mask.upstreamBudgetPass)throw Error('CONDITIONAL_SCREEN_FAILED');
JS
cargo "${args[@]}" test --release --offline --features indexed-e16-overlay \
 --manifest-path "$out/lab/v4/plonky3/Cargo.toml" fast_rs_native -- --test-threads=1 --nocapture
# Separate fresh-process timing and field-operation inventory.
bash "$lab/scripts/benchmark-fast-rs.sh" 16 18 20
