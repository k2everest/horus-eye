import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyBabyBear12FieldCertificate} from './babybear12-field-certificate.mjs';
const fresh=()=>JSON.parse(readFileSync(new URL('./babybear12-field-certificate.json',import.meta.url),'utf8'));
test('all 57 recursive integer certificates prove the full degree12 field and primitive generator',()=>{
 const r=verifyBabyBear12FieldCertificate();
 assert.equal(r.prime_certificates_checked,57);assert.equal(r.group_prime_factors_checked,18);
 assert.equal(r.mathematical_field_certificate_verified,true);assert.equal(r.primitive_extension_generator_verified,true);
 assert.deepEqual(r.primitive_generator,[3,1,...Array(10).fill(0)]);
 assert.equal(r.frobenius_dth_root,782862608);assert.equal(r.extension_two_adicity,29);
 assert.equal(r.two_adic_chain_compatible_with_base,true);
 assert.ok(r.field_cardinality_bits>370&&r.field_cardinality_bits<371);
 for(const key of ['default_native_profile_selected','full_financial_proof_verified','qrom_security_proved',
  'quantum_knowledge_proved','zero_knowledge_proved','pq128_demonstrated','production_ready'])assert.equal(r[key],false);
});
test('incomplete factors, composite certificate nodes and invalid witnesses are rejected',()=>{
 for(const mutate of [c=>c.group_prime_factorization.pop(),
  c=>c.group_prime_factorization[0].exponent--,
  c=>c.prime_certificates.find(x=>x.prime==='31').prime='33',
  c=>c.prime_certificates.find(x=>x.prime==='31').witness='1',
  c=>c.prime_certificates.find(x=>x.prime==='31').factors.pop(),
  c=>c.prime_certificates.reverse(),c=>c.group_order='1']){
  const c=fresh();mutate(c);assert.throws(()=>verifyBabyBear12FieldCertificate(c));
 }
});
test('field8-style modulus reuse and nonprimitive extension candidates cannot pass',()=>{
 for(const mutate of [c=>c.nonresidue=11,c=>c.modulus='x^12-11',
  c=>c.primitive_generator.coordinates[0]=1,c=>c.primitive_generator.coordinates[0]=2,
  c=>c.DTH_ROOT=1,c=>c.two_adic_extension_generators[29]=c.two_adic_extension_generators[28],
  c=>{ // These roots have the right orders but square into a different base chain.
   c.two_adic_extension_generators[28]=[0,0,0,0,0,0,515232003,0,0,0,0,0];
   c.two_adic_extension_generators[29]=[0,0,0,180129916,0,0,0,0,0,0,0,0];
  },
  c=>c.pq128_demonstrated=true,c=>c.production_native_profile_selected=true]){
  const c=fresh();mutate(c);assert.throws(()=>verifyBabyBear12FieldCertificate(c));
 }
});
test('sparse coordinates and overlong integer assertions cannot substitute for certificates',()=>{
 for(const mutate of [c=>delete c.primitive_generator.coordinates[5],
  c=>delete c.prime_certificates[2],c=>c.prime_certificates[2].witness='9'.repeat(121),
  c=>c.group_prime_factorization[0].exponent=1000000]){
  const c=fresh();mutate(c);assert.throws(()=>verifyBabyBear12FieldCertificate(c));
 }
});
test('explicit missing or coerced certificates are not interpreted as the trusted default',()=>{
 for(const c of [null,true,[],{},'verified'])assert.throws(()=>verifyBabyBear12FieldCertificate(c));
 for(const bad of ['782862608',[782862608],true]){
  const c=fresh();c.DTH_ROOT=bad;assert.throws(()=>verifyBabyBear12FieldCertificate(c));
 }
});
test('native constants are the exact parameters verified by the public certificate',()=>{
 const c=fresh(),source=readFileSync(new URL('../v4/plonky3/src/p3_babybear12_spike.rs',import.meta.url),'utf8');
 const integers=(name,pattern)=>{
  const match=source.match(pattern);assert.ok(match,`missing native ${name}`);
  return match[1].split(',').map(x=>x.trim()).filter(Boolean).map(x=>BigInt(x));
 };
 const limbs=integers('group order',/const GROUP_ORDER:\[u64;6\]=\[([\s\S]*?)\];/);
 assert.equal(limbs.length,6);
 assert.equal(limbs.reduce((sum,x,i)=>sum+(x<<BigInt(64*i)),0n),BigInt(c.group_order));
 const factors=integers('group factors',/const FACTORS:\[u64;18\]=\[([\s\S]*?)\];/);
 assert.deepEqual(factors,c.group_prime_factorization.map(x=>BigInt(x.prime)));
 assert.equal(Number(source.match(/const DTH_ROOT:SpikeBase=SpikeBase::new\((\d+)\)/)?.[1]),c.DTH_ROOT);
 assert.equal(Number(source.match(/const W:SpikeBase=SpikeBase::new\((\d+)\)/)?.[1]),c.nonresidue);
 const generator=integers('extension generator',
  /const EXT_GENERATOR:\[SpikeBase;12\]=SpikeBase::new_array\(\[([\s\S]*?)\]\);/);
 assert.deepEqual(generator,c.primitive_generator.coordinates.map(BigInt));
 assert.equal(Number(source.match(/const EXT_TWO_ADICITY:usize=(\d+);/)?.[1]),c.extension_two_adicity);
 const roots=source.match(/const TWO_ADIC_EXTENSION_GENERATORS:Self::ArrayLike=SpikeBase::new_2d_array\(\[([\s\S]*?)\]\);/);
 assert.ok(roots,'missing native extension two-adic generators');
 const rootCoordinates=[...roots[1].matchAll(/\[([\d,\s]+)\]/g)]
  .map(match=>match[1].split(',').map(x=>x.trim()).filter(Boolean).map(Number));
 assert.deepEqual(rootCoordinates,[28,29].map(bits=>c.two_adic_extension_generators[bits]));
});
