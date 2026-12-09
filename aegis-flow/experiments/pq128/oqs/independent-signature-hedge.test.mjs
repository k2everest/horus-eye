import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {DUAL_PQ_SIGNATURE_POLICY,frameDualPqResearchReceipt,
  fingerprintPqResearchPublicKey,verifyDualPqResearchReceipt} from './independent-signature-hedge.mjs';

test('research policy rejects lattice-only claim and never promotes mainnet',()=>{
  assert.deepEqual(DUAL_PQ_SIGNATURE_POLICY.signature_algorithms,
    ['ML-DSA-87','SLH-DSA-SHAKE-256f']);
  assert.equal(DUAL_PQ_SIGNATURE_POLICY.require_both_signatures,true);
  assert.equal(DUAL_PQ_SIGNATURE_POLICY.signatures_integrated_in_consensus,false);
  assert.equal(DUAL_PQ_SIGNATURE_POLICY.independently_authenticated_key_registry_integrated,false);
  assert.equal(DUAL_PQ_SIGNATURE_POLICY.code_based_kem_implemented,false);
  assert.equal(DUAL_PQ_SIGNATURE_POLICY.pq128_demonstrated,false);
});
test('bound, domain-separated framing rejects untrusted scalar and empty data',()=>{
  assert.throws(()=>frameDualPqResearchReceipt(undefined));
  assert.throws(()=>frameDualPqResearchReceipt('hello'));
  assert.throws(()=>frameDualPqResearchReceipt(new Uint8Array(0)));
  assert.throws(()=>frameDualPqResearchReceipt(new Uint8Array(1048577)));
  const p=frameDualPqResearchReceipt(Buffer.from('test payload'));
  assert.ok(p.includes(Buffer.from('AEGIS_DUAL_PQ_SIGNATURE_RESEARCH_V1')));
  assert.ok(p.includes(Buffer.from('test payload')));
});
test('signature AND: both valid; fail with absent, mutated, wrong or downgraded signature',
  {timeout:120000},()=>{
  const ml=crypto.generateKeyPairSync('ml-dsa-87');
  const slh=crypto.generateKeyPairSync('slh-dsa-shake-256f');
  const changedSlh=crypto.generateKeyPairSync('slh-dsa-shake-256f');
  const message=Buffer.from('AEGIS synthetic public financial proof digest');
  const framed=frameDualPqResearchReceipt(message);
  const mlSignature=crypto.sign(null,framed,ml.privateKey);
  const slhSignature=crypto.sign(null,framed,slh.privateKey);
  assert.equal(mlSignature.length,4627);
  assert.equal(slhSignature.length,49856);
  const input={message,mlDsaPublicKey:ml.publicKey,slhDsaPublicKey:slh.publicKey,
    mlDsaSignature:mlSignature,slhDsaSignature:slhSignature,
    expectedMlDsaSpkiSha512:fingerprintPqResearchPublicKey(ml.publicKey),
    expectedSlhDsaSpkiSha512:fingerprintPqResearchPublicKey(slh.publicKey)};
  const good=verifyDualPqResearchReceipt(input);
  assert.equal(good.valid,true);
  assert.equal(good.ml_dsa_87_valid,true);
  assert.equal(good.slh_dsa_shake_256f_valid,true);
  assert.equal(good.pq128_demonstrated,false);
  assert.equal(good.production_ready,false);
  assert.equal(verifyDualPqResearchReceipt({...input,expectedMlDsaSpkiSha512:undefined}).valid,false);
  assert.equal(verifyDualPqResearchReceipt({...input,expectedSlhDsaSpkiSha512:'00'.repeat(64)}).valid,false);
  assert.equal(verifyDualPqResearchReceipt({...input,expectedMlDsaSpkiSha512:'00'.repeat(64)}).valid,false);
  const noHash=verifyDualPqResearchReceipt({...input,slhDsaSignature:undefined});
  assert.equal(noHash.valid,false);
  const onlyHash=verifyDualPqResearchReceipt({...input,mlDsaSignature:undefined});
  assert.equal(onlyHash.valid,false);
  const badMessage=verifyDualPqResearchReceipt({...input,message:Buffer.from('modified')});
  assert.equal(badMessage.valid,false);
  const mutatedMl=Buffer.from(mlSignature);mutatedMl[0]^=1;
  assert.equal(verifyDualPqResearchReceipt({...input,mlDsaSignature:mutatedMl}).valid,false);
  const mutatedSlh=Buffer.from(slhSignature);mutatedSlh[0]^=1;
  assert.equal(verifyDualPqResearchReceipt({...input,slhDsaSignature:mutatedSlh}).valid,false);
  assert.equal(verifyDualPqResearchReceipt({...input,slhDsaPublicKey:changedSlh.publicKey}).valid,false);
  assert.equal(verifyDualPqResearchReceipt({...input,slhDsaPublicKey:ml.publicKey}).valid,false);
  assert.equal(verifyDualPqResearchReceipt({...input,mlDsaPublicKey:slh.publicKey}).valid,false);
  assert.equal(verifyDualPqResearchReceipt({...input,slhDsaSignature:slhSignature.subarray(1)}).valid,false);
  framed.fill(0);mlSignature.fill(0);slhSignature.fill(0);mutatedMl.fill(0);mutatedSlh.fill(0);
});
