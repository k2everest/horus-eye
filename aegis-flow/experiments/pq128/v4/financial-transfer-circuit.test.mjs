import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {isAbsolute,join} from 'node:path';
import {createNote512,createSpendIdentity512,noteCommitment512,nullifier512} from '../financial/notes.mjs';
import {buildNoteTree512} from '../financial/membership.mjs';
import {RELATION_VERSION,checkTransferWitness512,financialStatementDigest512} from '../financial/relation.mjs';
import {expectedNative512Statement,native512Fixture} from '../native/fixtures.mjs';
import {
  compileOneInOneOut512,compileFinancialTransfer512,checkFinancialTransferWitnessLocally,
  writeFinancialTransferPublicProgram512,writeFinancialTransferPrivateAssignment512,
} from './single-transfer-circuit.mjs';
import {verifyFinancialTransferNative512} from './verify-one-in-one-out.mjs';

function transferWithChange({leafCount=2}={}){
  const networkId='native512-laboratory';
  const owners=Array.from({length:4},()=>createSpendIdentity512({networkId}));
  const notes=['60','40','70','29'].map((value,i)=>createNote512({
    networkId,value,ownerTag:owners[i].owner_tag,
  }));
  const [first,second,...outputs]=notes;
  const positions=[0,leafCount-1];
  const commitments=[noteCommitment512(first),noteCommitment512(second)];
  const leaves=Array.from({length:leafCount},(_,i)=>
    commitments[positions.indexOf(i)]??'aa'.repeat(64));
  const tree=buildNoteTree512({networkId,commitments:leaves});
  const inputs=[first,second].map((note,i)=>({
    note,spend_secret:owners[i].spend_secret,membership:tree.proof(positions[i]),
  }));
  const statement={
    version:RELATION_VERSION,network_id:networkId,asset_id:'QUEER',
    anchor_root:tree.root,anchor_leaf_count:leafCount,input_commitments:commitments,
    output_commitments:outputs.map(noteCommitment512),
    nullifiers:inputs.map(input=>nullifier512({note:input.note,spendSecret:input.spend_secret})),
    fee:'1',transaction_binding:'ab'.repeat(64),
  };
  return {statement,witness:{inputs,outputs},expectedStatementDigest:financialStatementDigest512(statement)};
}

test('native financial program compiles two inputs, two outputs and both ordered Merkle paths',()=>{
  const fixture=transferWithChange();
  const {statement,witness,expectedStatementDigest}=fixture;
  assert.equal(checkTransferWitness512({statement,witness,expected:expectedNative512Statement(statement)}).valid,true);
  const manifest=compileFinancialTransfer512({statement,expectedStatementDigest});
  assert.equal(manifest.input_count,2);
  assert.equal(manifest.output_count,2);
  assert.equal(manifest.anchor_leaf_count,2);
  assert.equal(manifest.membership_depth,1);
  assert.equal(manifest.hash_calls,14);
  assert.equal(manifest.native_trace_rows,2**23);
  assert.equal(manifest.plonky3_proof_of_entire_relation,false);
  assert.equal(checkFinancialTransferWitnessLocally(manifest,witness).local_constraints_satisfied,true);
  const incorrectPath=structuredClone(witness);
  incorrectPath.inputs[1].membership.leaf_index=0;
  assert.equal(checkFinancialTransferWitnessLocally(manifest,incorrectPath).local_constraints_satisfied,false);
  const incorrectOutput=structuredClone(witness);
  incorrectOutput.outputs[1].value='30';
  assert.equal(checkFinancialTransferWitnessLocally(manifest,incorrectOutput).local_constraints_satisfied,false);
  assert.throws(()=>compileOneInOneOut512({statement,expectedStatementDigest}),/ONE_IN_ONE_OUT_SINGLE_LEAF_ONLY/);
  assert.throws(()=>compileFinancialTransfer512({statement:{...statement,fee:'2'},expectedStatementDigest}),
    /INDEPENDENT_PUBLIC_STATEMENT_DIGEST_REQUIRED/);
  assert.throws(()=>checkFinancialTransferWitnessLocally({...manifest},witness),/TRUSTED_COMPILED_CIRCUIT_REQUIRED/);
  assert.equal(verifyFinancialTransferNative512({statement,expectedStatementDigest}).valid,false);
});

test('native financial program checks the odd-width Merkle path and enforces its gate budget',()=>{
  const {statement,witness}=native512Fixture({leafCount:3});
  const manifest=compileFinancialTransfer512({statement,expectedStatementDigest:financialStatementDigest512(statement)});
  assert.equal(manifest.membership_depth,2);
  assert.equal(manifest.hash_calls,8);
  assert.equal(checkFinancialTransferWitnessLocally(manifest,witness).local_constraints_satisfied,true);
  const incorrectPath=structuredClone(witness);
  incorrectPath.inputs[0].membership.siblings[0]='00'.repeat(64);
  assert.equal(checkFinancialTransferWitnessLocally(manifest,incorrectPath).local_constraints_satisfied,false);
  const oversized=transferWithChange({leafCount:3});
  assert.throws(()=>compileFinancialTransfer512(oversized),/bit gate budget exhausted/);
});

test('opt-in native proof of multispend with change under independently pinned verification',
  {skip:process.env.AEGIS_V4_FULL_MULTI_TRANSFER!=='1',timeout:4_500_000},()=>{
  const binaryPath=process.env.AEGIS_V4_P3_BINARY??'';
  const expectedBinarySha512=process.env.AEGIS_V4_P3_BINARY_SHA512;
  assert.ok(isAbsolute(binaryPath));
  assert.match(expectedBinarySha512,/^[a-f0-9]{128}$/);
  assert.equal(createHash('sha512').update(readFileSync(binaryPath)).digest('hex'),expectedBinarySha512);
  const fixture=transferWithChange();
  const {statement,witness,expectedStatementDigest}=fixture;
  const manifest=compileFinancialTransfer512({statement,expectedStatementDigest});
  const folder=mkdtempSync(join(tmpdir(),'aegis-v4-multi-transfer-'));
  try{
    const programPath=join(folder,'program.bin');
    const witnessPath=join(folder,'assignment.bin');
    const proofPath=join(folder,'proof.json');
    const program=writeFinancialTransferPublicProgram512(manifest,programPath);
    writeFinancialTransferPrivateAssignment512(manifest,witness,witnessPath);
    execFileSync(binaryPath,['prove-wired',programPath,witnessPath,proofPath],{
      stdio:['ignore','ignore','ignore'],timeout:3_600_000,
    });
    rmSync(witnessPath);
    const verdict=verifyFinancialTransferNative512({statement,expectedStatementDigest,
      binaryPath,expectedBinarySha512,proofPath});
    assert.equal(verdict.valid,true);
    assert.equal(verdict.financial_relation_proved,true);
    assert.equal(verdict.verified_program_sha512,program.program_sha512);
    assert.equal(verdict.proof_security_qualified,false);
  }finally{rmSync(folder,{recursive:true,force:true});}
});
