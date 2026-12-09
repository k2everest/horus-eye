import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {babyBear16TwoAdicCertificate} from './babybear16-two-adic-certificate.mjs';
test('extension16 DTH_ROOT and all four new FFT generators have exact certified order',()=>{
  const v=babyBear16TwoAdicCertificate();
  assert.equal(v.dth_root,1400279418);
  assert.equal(v.total_two_adicity,31);
  assert.deepEqual(v.extension_generators.map(x=>[
    x.bits,x.canonical_basis_coefficient_index,
    x.canonical_basis_coefficient]),[
      [28,8,1996171314],
      [29,12,1888357945],
      [30,6,1864739833],
      [31,3,216917434],
    ]);
  assert.equal(v.exact_2_adic_orders_verified,true);
  assert.equal(v.two_adic_chain_compatible_with_base,true);
  assert.equal(v.full_multiplicative_generator_verified,false);
  assert.equal(v.native_binomial_extension_data_16_implemented,false);
  assert.equal(v.pq128_demonstrated,false);
});
test('native extension16 roots match the certified chain',()=>{
  const cert=babyBear16TwoAdicCertificate();
  const source=readFileSync(new URL('../v4/plonky3/src/p3_babybear16_spike.rs',import.meta.url),'utf8');
  const match=source.match(/const TWO_ADIC_EXTENSION_GENERATORS:Self::ArrayLike=\s*SpikeBase::new_2d_array\(\[([\s\S]*?)\]\s*\);/);
  assert.ok(match,'native extension roots must be present');
  const rows=[...match[1].matchAll(/\[([\d,\s]+)\]/g)].map(m=>m[1].split(',').map(Number));
  assert.deepEqual(rows,cert.extension_generators.map(root=>Array.from({length:16},(_,i)=>
    i===root.canonical_basis_coefficient_index?root.canonical_basis_coefficient:0)));
});
test('source-derived roots cannot be promoted into an implemented PQ128 field',()=>{
  const v=babyBear16TwoAdicCertificate();
  assert.equal(v.native_challenger_sampling_verified,false);
  assert.equal(v.fri_pcs_proof_compatibility_verified,false);
  assert.equal(v.production_ready,false);
});
