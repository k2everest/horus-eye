// SHA-512 financial Boolean programs for the research WiredAir prover.
// The local constraint checker receives a private witness and returns status only.
import {assertFinancialStatement512,financialStatementDigest512} from '../financial/relation.mjs';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {isAbsolute} from 'node:path';
import {compileTransferConstraints512,assignTransferConstraints512,checkTransferConstraints512} from '../constraints/transfer.mjs';
import {bitCircuitDigest512,bitConstraintCount,bitCircuitPublicProgramBinary,snapshotBitWitness} from '../constraints/bit-circuit.mjs';

const trusted=new WeakMap();
const MAX_NATIVE_ROWS=2**23;
const MIN_NATIVE_ROWS=4096;

function compileFinancialProgram({statement,expectedStatementDigest}={},oneLeafOnly){
  // Only the public statement determines the entire circuit program shape.
  // Callers must pin this digest independently of prover-supplied proof data.
  const st=structuredClone(statement);
  assertFinancialStatement512(st);
  const inputCount=st.input_commitments.length,outputCount=st.output_commitments.length;
  if(oneLeafOnly&&(inputCount!==1||outputCount!==1||st.anchor_leaf_count!==1))
    throw new TypeError('ONE_IN_ONE_OUT_SINGLE_LEAF_ONLY');
  if(inputCount>st.anchor_leaf_count)throw new RangeError('INPUT_COUNT_EXCEEDS_ANCHOR_LEAVES');
  if(typeof expectedStatementDigest!=='string'||
     financialStatementDigest512(st)!==expectedStatementDigest)
    throw new TypeError('INDEPENDENT_PUBLIC_STATEMENT_DIGEST_REQUIRED');
  const relation=compileTransferConstraints512({statement:st,expectedStatementDigest});
  const {circuit}=relation;
  const depth=Math.ceil(Math.log2(st.anchor_leaf_count));
  if(relation.hashCalls!==inputCount*(5+depth)+outputCount)
    throw new Error('INCOMPLETE_SHA512_RELATION');
  // WiredAir allocates a table source for the two pinned constants and
  // every private input bit, in addition to the rows for the gates.
  const inputWires=2+8*Object.values(circuit.inputByteLengths).reduce((sum,width)=>sum+width,0);
  const unpaddedRows=Math.max(MIN_NATIVE_ROWS,circuit.gateCount+inputWires,circuit.wireCount);
  if(unpaddedRows>MAX_NATIVE_ROWS)throw new RangeError('NATIVE_FINANCIAL_TRACE_TOO_LARGE');
  const manifest=Object.freeze({
    schema:oneLeafOnly?'AEGIS_V4_SINGLE_TRANSFER_BOOLEAN_CONSTRAINT_MANIFEST_V1':
      'AEGIS_V4_FINANCIAL_BOOLEAN_CONSTRAINT_MANIFEST_V1',
    network_id:st.network_id,
    statement_digest:expectedStatementDigest,
    boolean_circuit_sha512:bitCircuitDigest512(circuit),
    hash_calls:relation.hashCalls,
    gate_count:circuit.gateCount,
    wire_count:circuit.wireCount,
    r1cs_constraint_rows:bitConstraintCount(circuit),
    ...(!oneLeafOnly&&{
      input_count:inputCount,output_count:outputCount,
      anchor_leaf_count:st.anchor_leaf_count,membership_depth:depth,
      native_trace_rows:2**Math.ceil(Math.log2(unpaddedRows)),
    }),
    complete_private_financial_relation_locally_expressible:true,
    plonky3_proof_of_entire_relation:false,
    oracle_witness_private:true,
    quantum_soundness_proved:false,
    aegis_target_met:false,
    production_ready:false,
  });
  trusted.set(manifest,{relation,oneLeafOnly});
  return manifest;
}

export const compileOneInOneOut512=options=>compileFinancialProgram(options,true);
export const compileFinancialTransfer512=options=>compileFinancialProgram(options,false);

function trustedRelation(manifest,oneLeafOnly){
  const data=trusted.get(manifest);
  if(!data||data.oneLeafOnly!==oneLeafOnly)throw new TypeError('TRUSTED_COMPILED_CIRCUIT_REQUIRED');
  return data.relation;
}

function checkFinancialWitnessLocally(manifest,witness,oneLeafOnly){
  const relation=trustedRelation(manifest,oneLeafOnly);
  let valid=false;
  try{
    const assignment=assignTransferConstraints512(relation,witness);
    try{valid=checkTransferConstraints512(relation,assignment);}
    finally{assignment.values.fill(0);}
  }catch{valid=false;}
  return Object.freeze({
    local_constraints_satisfied:valid,
    statement_digest:manifest.statement_digest,
    boolean_circuit_sha512:manifest.boolean_circuit_sha512,
    cryptographic_proof:false,
    plonky3_proof_of_entire_relation:false,
    knowledge_demonstrated:false,
    privacy_demonstrated:false,
    aegis_target_met:false,
    production_ready:false,
  });
}

export const checkOneInOneOutWitnessLocally=(manifest,witness)=>checkFinancialWitnessLocally(manifest,witness,true);
export const checkFinancialTransferWitnessLocally=(manifest,witness)=>checkFinancialWitnessLocally(manifest,witness,false);

// Generate a verifier-owned, deterministic public program. In production this
// must be rebuilt from a statement authenticated by an independent node;
// a program file sent by the prover is untrusted, even with a self-hash.
function writeFinancialPublicProgram(manifest,path,oneLeafOnly){
  const relation=trustedRelation(manifest,oneLeafOnly);
  if(!isAbsolute(path))throw new TypeError('absolute public destination required');
  const bytes=bitCircuitPublicProgramBinary(relation.circuit,{
    financialStatementDigest512:manifest.statement_digest,
  });
  const programSha512=createHash('sha512').update(bytes).digest('hex');
  writeFileSync(path,bytes,{mode:0o600,flag:'wx'});
  return Object.freeze({
    schema:oneLeafOnly?'AEGIS_V4_SINGLE_TRANSFER_NATIVE_PUBLIC_PROGRAM_V2':
      'AEGIS_V4_FINANCIAL_NATIVE_PUBLIC_PROGRAM_V2',
    program_sha512:programSha512,
    canonical_circuit_digest512:manifest.boolean_circuit_sha512,
    statement_digest:manifest.statement_digest,
    byte_length:bytes.length,
    gate_count:manifest.gate_count,
    private_witness_written:false,
    pq128_demonstrated:false,
    production_ready:false,
  });
}

export const writeOneInOneOutPublicProgram512=(manifest,path)=>writeFinancialPublicProgram(manifest,path,true);
export const writeFinancialTransferPublicProgram512=(manifest,path)=>writeFinancialPublicProgram(manifest,path,false);

// Keep raw wire assignments private. This is ONLY a prover-side helper;
// successful local preflight is NOT the proof. Native verifier must
// independently validate the public program and the LogUp STARK.
function writeFinancialPrivateAssignment(manifest,witness,path,oneLeafOnly){
  const relation=trustedRelation(manifest,oneLeafOnly);
  if(!isAbsolute(path))throw new TypeError('absolute private destination required');
  const assigned=assignTransferConstraints512(relation,witness);
  let bits;
  try{
    if(!checkTransferConstraints512(relation,assigned))throw new Error('INVALID_PRIVATE_SINGLE_TRANSFER');
    bits=snapshotBitWitness(relation.circuit,assigned);
    writeFileSync(path,bits,{mode:0o600,flag:'wx'});
    return Object.freeze({
      schema:'AEGIS_V4_PRIVATE_WIRING_MATERIAL_V1',
      private_assignment_file_created:true,
      byte_length:bits.length,
      scope:'local-prover-only',
      cryptographic_proof:false,
      production_ready:false,
    });
  }finally{
    bits?.fill(0);
    assigned.values.fill(0);
  }
}

export const writeOneInOneOutPrivateAssignment512=(manifest,witness,path)=>writeFinancialPrivateAssignment(manifest,witness,path,true);
export const writeFinancialTransferPrivateAssignment512=(manifest,witness,path)=>writeFinancialPrivateAssignment(manifest,witness,path,false);
