// AEGIS PQ128 — 2026-11-30 lattice incident defensive research.
// ML-DSA-87 (module lattices, FIPS 204) AND SLH-DSA-SHAKE-256f
// (hash based, FIPS 205). A failure of one verifier is a failure of BOTH.
// This research-only verifier is NOT connected to consensus admission,
// wallet signing, KEM, or mainnet release. Independent trusted public
// keys MUST come from an authenticated application policy, never solely
// from attacker-controlled proof bytes.
import crypto from 'node:crypto';

export const DUAL_PQ_SIGNATURE_POLICY=Object.freeze({
  schema:'AEGIS_PQ128_INDEPENDENT_SIGNATURE_RESEARCH_V1',
  signature_algorithms:Object.freeze(['ML-DSA-87','SLH-DSA-SHAKE-256f']),
  signature_security_families:Object.freeze(['module-lattice','hash-based']),
  require_both_signatures:true,
  quantum_lattice_research_2026_11_30_reviewed:true,
  signatures_integrated_in_consensus:false,
  independently_authenticated_key_registry_integrated:false,
  full_transaction_zero_knowledge_proved:false,
  code_based_kem_implemented:false,
  pq128_demonstrated:false,
  production_ready:false,
});
const DOMAIN=Buffer.from('AEGIS_DUAL_PQ_SIGNATURE_RESEARCH_V1\0','ascii');
const MAX_MESSAGE=1024*1024;
const SIG_LENGTHS=Object.freeze({
  'ml-dsa-87':4627,
  'slh-dsa-shake-256f':49856,
});
function asMessage(value){
  if(!(value instanceof Uint8Array)||value.byteLength<1||
     value.byteLength>MAX_MESSAGE)throw new TypeError('BOUNDED_RECEIPT_BYTES_REQUIRED');
  return Buffer.from(value);
}
function approvedKey(key,type){
  return key instanceof crypto.KeyObject&&key.type==='public'&&
    key.asymmetricKeyType===type;
}
function validSig(bytes,kind){
  return bytes instanceof Uint8Array&&bytes.length===SIG_LENGTHS[kind];
}
function canonicalPin(v){return typeof v==='string'&&/^[a-f0-9]{128}$/.test(v);}
export function fingerprintPqResearchPublicKey(key){
  if(!(key instanceof crypto.KeyObject)||key.type!=='public'||
    !['ml-dsa-87','slh-dsa-shake-256f'].includes(key.asymmetricKeyType))
    throw new TypeError('APPROVED_PQ_PUBLIC_KEY_REQUIRED');
  return crypto.createHash('sha512').update(
    key.export({format:'der',type:'spki'})).digest('hex');
}
function requiredRuntime(){
  const [major,minor]=process.versions.node.split('.').map(Number);
  if(major<24||(major===24&&minor<8)||typeof crypto.verify!=='function')
    throw new Error('NODE_24_8_PQ_CRYPTO_REQUIRED_NO_DOWNGRADE');
}
export function frameDualPqResearchReceipt(message){
  const bytes=asMessage(message);
  const len=Buffer.allocUnsafe(4);
  len.writeUInt32BE(bytes.length,0);
  return Buffer.concat([DOMAIN,len,bytes]);
}
// A caller MUST already have authenticated the two public keys out of band.
// This function neither imports untrusted key registries nor establishes
// proof of possession for the key material. No implicit ML-DSA fallback.
export function verifyDualPqResearchReceipt({
  message,mlDsaPublicKey,slhDsaPublicKey,mlDsaSignature,slhDsaSignature,
  expectedMlDsaSpkiSha512,expectedSlhDsaSpkiSha512,
}={}){
  requiredRuntime();
  if(!approvedKey(mlDsaPublicKey,'ml-dsa-87')||
     !approvedKey(slhDsaPublicKey,'slh-dsa-shake-256f')||
     !validSig(mlDsaSignature,'ml-dsa-87')||
     !validSig(slhDsaSignature,'slh-dsa-shake-256f')||
     !canonicalPin(expectedMlDsaSpkiSha512)||
     !canonicalPin(expectedSlhDsaSpkiSha512))
    return Object.freeze({valid:false,reason:'MISSING_OR_DOWNGRADED_DUAL_SIGNATURE_OR_TRUST_PIN',
      pq128_demonstrated:false,production_ready:false});
  // Pinned key digests must be supplied by a TRUSTED, separate registry.
  // Never let an attacker-controlled receipt self-authorize its keys.
  try{
    if(!crypto.timingSafeEqual(
      Buffer.from(fingerprintPqResearchPublicKey(mlDsaPublicKey),'hex'),
      Buffer.from(expectedMlDsaSpkiSha512,'hex'))||
       !crypto.timingSafeEqual(
      Buffer.from(fingerprintPqResearchPublicKey(slhDsaPublicKey),'hex'),
      Buffer.from(expectedSlhDsaSpkiSha512,'hex')))
      return Object.freeze({valid:false,reason:'UNTRUSTED_PQ_SIGNING_KEYS',
        pq128_demonstrated:false,production_ready:false});
  }catch{
    return Object.freeze({valid:false,reason:'UNTRUSTED_PQ_SIGNING_KEYS',
      pq128_demonstrated:false,production_ready:false});
  }
  const framed=frameDualPqResearchReceipt(message);
  let moduleValid=false,hashValid=false;
  try{
    moduleValid=crypto.verify(null,framed,mlDsaPublicKey,mlDsaSignature)===true;
    hashValid=crypto.verify(null,framed,slhDsaPublicKey,slhDsaSignature)===true;
  }catch{
    return Object.freeze({valid:false,reason:'SIGNATURE_VERIFICATION_FAILED',
      pq128_demonstrated:false,production_ready:false});
  }finally{framed.fill(0);}
  return Object.freeze({
    schema:'AEGIS_PQ128_DUAL_SIGNATURE_VERIFICATION_V1',
    valid:moduleValid&&hashValid,
    ml_dsa_87_valid:moduleValid,
    slh_dsa_shake_256f_valid:hashValid,
    independent_signature_families_used:true,
    independently_authenticated_key_registry_integrated:false,
    application_consensus_admission:false,
    kem_hybrid_verified:false,
    zero_knowledge_proved:false,
    pq128_demonstrated:false,
    production_ready:false,
  });
}
