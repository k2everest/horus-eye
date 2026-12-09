// Candidate only: public transaction envelope for linkability reduction.
// This is NOT a cryptographic proof, KEM decryption check, or consensus rule.
// All fields rejected unless explicitly required by a one-in/one-out
// shielded statement. Ownership and note membership MUST eventually be
// enforced by the authenticated financial STARK verifier.
import {bindingDigest512} from '../pq128/bindings.mjs';

export const QUEER_V5_CANDIDATE_VERSION='QUEER_SHIELDED_TRANSFER_V5_CANDIDATE';
const HEX512=/^[0-9a-f]{128}$/;
const DECIMAL_U53=/^(0|[1-9][0-9]{0,15})$/;
const PUBLIC_FIELDS=Object.freeze([
  'version','network_id','anchor_root','nullifiers','output_commitments',
  'fee_atomic','asset_id','proof_program_id','encrypted_outputs',
]);
const OUTPUT_FIELDS=Object.freeze(['algorithm','kem_ciphertext_hex','one_time_view_tag']);
const exactOwnKeys=(value,keys)=>Reflect.ownKeys(value).length===keys.length&&
  keys.every(key=>Object.hasOwn(value,key));
const exact=(value,keys)=>value&&typeof value==='object'&&
  !Array.isArray(value)&&exactOwnKeys(value,keys);
const fail=()=>{throw new TypeError('INVALID_QUEER_SHIELDED_V5_CANDIDATE');};
const validHex=value=>typeof value==='string'&&HEX512.test(value);

const DISCLOSURE=Object.freeze({
  scope:'canonical_candidate_public_statement',
  public_fields:PUBLIC_FIELDS,
  public_encrypted_output_fields:OUTPUT_FIELDS,
  public_input_and_output_counts:true,
  same_anchor_root_equality_visible:true,
  same_nullifier_equality_visible:true,
  same_output_commitment_equality_visible:true,
  same_output_view_tag_equality_visible:true,
  excluded_identifiers:Object.freeze(['input_commitments','sender_tag','pq_public_key','recipient_tag']),
  outside_scope:Object.freeze(['proof_bytes','ledger_timing','p2p_metadata','wallet_custody']),
});

export function candidateV5PublicStatement(value){
  if(!exact(value,PUBLIC_FIELDS))fail();
  // Read caller properties once and retain only checked primitive values.
  const {version,network_id,anchor_root,nullifiers,output_commitments,
    fee_atomic,asset_id,proof_program_id,encrypted_outputs}=value;
  const singleton=list=>{
    if(!Array.isArray(list))fail();
    const length=list.length;
    if(length!==1||!exactOwnKeys(list,['0','length']))fail();
    return list[0];
  };
  const nullifier=singleton(nullifiers),commitment=singleton(output_commitments),
    output=singleton(encrypted_outputs);
  if(version!==QUEER_V5_CANDIDATE_VERSION||
    typeof network_id!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(network_id)||
    asset_id!=='QUEER'||!validHex(anchor_root)||!validHex(proof_program_id)||
    typeof fee_atomic!=='string'||!DECIMAL_U53.test(fee_atomic)||
    !Number.isSafeInteger(Number(fee_atomic))||!validHex(nullifier)||!validHex(commitment))fail();
  // Only structural lengths. A real KEM encapsulation must be validated
  // cryptographically by the receiver; a random hex string is insufficient.
  if(!exact(output,OUTPUT_FIELDS))fail();
  const {algorithm,kem_ciphertext_hex,one_time_view_tag}=output;
  if(algorithm!=='ML-KEM-1024'||typeof kem_ciphertext_hex!=='string'||
    !/^[0-9a-f]{3136}$/.test(kem_ciphertext_hex)||!validHex(one_time_view_tag))fail();
  const statement=Object.freeze({
    version,network_id,anchor_root,
    nullifiers:Object.freeze([nullifier]),
    output_commitments:Object.freeze([commitment]),
    fee_atomic,asset_id,proof_program_id,
    encrypted_outputs:Object.freeze([
      Object.freeze({algorithm,kem_ciphertext_hex,one_time_view_tag})
    ]),
  });
  // Snapshot property order is fixed above. The framed domain separates
  // this binding from the legacy financial statement and signed transcripts.
  const statement_digest=bindingDigest512({domain:'QUEER_V5_PUBLIC_STATEMENT',
    parts:[Buffer.from(JSON.stringify(statement),'utf8')]});
  return Object.freeze({
    schema:'QUEER_V5_PUBLIC_STATEMENT_STRUCTURAL_ONLY',
    statement,
    statement_digest,
    disclosure:DISCLOSURE,
    public_linkable_input_commitment_included:false,
    public_reusable_sender_key_included:false,
    KEM_ciphertext_authenticity_proved:false,
    one_time_view_tag_uniqueness_proved:false,
    ownership_and_membership_proved:false,
    zero_knowledge_proved:false,
    transaction_unlinkability_proved:false,
    pq128_demonstrated:false,
    consensus_admitted:false,
  });
}

// The verifier obtains the digest independently of the candidate envelope.
// These bytes are the public statement that an eventual proof must bind.
export function assertV5PublicStatementBinding(value,expectedDigest){
  const result=candidateV5PublicStatement(value);
  if(!validHex(expectedDigest)||expectedDigest!==result.statement_digest)
    throw new TypeError('QUEER_V5_PUBLIC_STATEMENT_BINDING_MISMATCH');
  return result;
}
