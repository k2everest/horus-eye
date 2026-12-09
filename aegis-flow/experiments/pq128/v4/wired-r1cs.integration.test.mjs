import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {validateNativeWiredVerifierAudit} from '../qrom-research/native-verifier-audit.mjs';

const enabled=process.env.AEGIS_V4_P3_INTEGRATION==='1';
const binary=process.env.AEGIS_V4_P3_BINARY;
const magic=Buffer.from('AEGIS_V4_BOOLEAN_PROGRAM_V1\0','ascii');
const ops=[
  [1,2,3,4], // w4 = w2 & w3
  [2,4,0,5], // w5 = w4 XOR 0
  [4,5,1,0], // assert w5 == 1
];
function publicProgram(){
  const out=Buffer.alloc(magic.length+8+13*ops.length);
  magic.copy(out);
  out.writeUInt32BE(6,magic.length);
  out.writeUInt32BE(ops.length,magic.length+4);
  ops.forEach(([op,a,b,z],i)=>{
    const off=magic.length+8+i*13;
    out[off]=op;
    [a,b,z].forEach((x,j)=>out.writeUInt32BE(x,off+1+j*4));
  });
  return out;
}
const run=(...argv)=>execFileSync(binary,argv,{encoding:'utf8',
  timeout:90000,maxBuffer:argv[0]==='audit-verify-wired'?8*1024*1024:65536,
  stdio:['ignore','pipe','pipe']});

test('native Plonky3 LogUp STARK proves a fixed Boolean program and rejects tampering',
  {skip:!enabled,timeout:120000},()=>{
  assert.ok(binary?.startsWith('/'));
  const dir=mkdtempSync(join(tmpdir(),'aegis-v4-wired-'));
  try{
    const prog=publicProgram(),programFile=join(dir,'program.bin'),
      privateFile=join(dir,'private.bin'),proofFile=join(dir,'proof.json');
    const digest=createHash('sha512').update(prog).digest('hex');
    writeFileSync(programFile,prog,{mode:0o600});
    writeFileSync(privateFile,Buffer.from([0,1,1,1,1,1]),{mode:0o600});
    const report=JSON.parse(run('security-report-wired',programFile));
    assert.equal(report.schema,'AEGIS_V4_WIRED_LOGUP_FRI_RBR_PROVEN_IOP_ONLY_V2');
    assert.equal(report.program_sha512,digest);
    assert.equal(report.fri_queries,320);
    assert.equal(report.hiding_fri,true);
    assert.ok(Number.isFinite(report.rbr_bits));
    assert.equal(report.rbr_report_is_for_actual_compiled_wired_air,true);
    const breakdown=report.rbr_breakdown?.udr?.terms;
    assert.ok(Array.isArray(breakdown));
    for(const label of ['air-composition','deep-ali','low-degree-test',
      'logup-fingerprint','commitment-collision'])
      assert.ok(breakdown.some(t=>t.label===label),'missing RBR term '+label);
    if(process.env.AEGIS_V4_RBR_OUTPUT)
      writeFileSync(process.env.AEGIS_V4_RBR_OUTPUT,JSON.stringify(report,null,2));
    assert.ok(report.num_lookups>=1);
    assert.equal(report.qrom_fiat_shamir_reduction_proved,false);
    assert.equal(report.pq128_demonstrated,false);
    run('prove-wired',programFile,privateFile,proofFile);
    const proof=JSON.parse(readFileSync(proofFile,'utf8'));
    assert.equal(proof.scheme,'AEGIS_V4_PLONKY3_WIRED_LOGUP_COMPACT_V2');
    assert.equal(proof.program_sha512,digest);
    assert.equal(Object.hasOwn(proof,'wire_values'),false);
    const ok=JSON.parse(run('verify-wired',programFile,proofFile,digest));
    assert.equal(ok.valid,true);
    assert.equal(ok.boolean_gate_relations_proved,true);
    assert.equal(ok.cross_row_wire_consistency_proved,true);
    assert.equal(ok.financial_relation_proved,false);
    assert.equal(ok.aegis_target_met,false);
    assert.equal(ok.production_ready,false);
    // Exercise the JavaScript geometry checker against the actual verifier
    // transcript and PCS opening inventory from this same native proof.
    const audit=JSON.parse(run('audit-verify-wired',programFile,proofFile,digest));
    const proofDigest=createHash('sha512').update(Buffer.from(proof.proof,'base64')).digest('hex');
    assert.equal(audit.proof_sha512,proofDigest);
    const audited=validateNativeWiredVerifierAudit(audit,report,{expectedProgramSha512:digest});
    assert.equal(audited.structural_consistency_checked,true);
    assert.equal(audited.query_count,report.fri_queries);
    assert.equal(audited.conditional_fixed_oracle_gamma_root_numerator,
      String(report.num_batched_functions-1));
    assert.equal(audited.multiproof_batches,18);
    assert.equal(audited.private_multiproof_batches,17);
    assert.equal(audited.authenticated_row_slots,5760);
    assert.equal(audited.actual_quantum_cpb_invocations,null);
    assert.equal(audited.quantum_extraction_oracle_calls,null);
    assert.equal(audited.quantum_state_restoration_oracle_calls,null);
    assert.ok(audited.modeled_clean_checkio_oracle_calls>2*audited.distinct_projected_rows);
    assert.equal(audited.modeled_clean_checkio_oracle_calls%2,0);
    assert.equal(audited.pq128_demonstrated,false);
    if(process.env.AEGIS_V4_VERIFIER_AUDIT_OUTPUT){
      const evidence={
        fixture:'three-gate-public-boolean-program',
        program_sha512:digest,
        proof_sha512:proofDigest,
        packed_lookup_columns:audit.typed_replay.ali_ood_audit.actual_lookup_columns,
        num_batched_functions:report.num_batched_functions,
        validation:audited,
      };
      writeFileSync(process.env.AEGIS_V4_VERIFIER_AUDIT_OUTPUT,JSON.stringify(evidence,null,2));
      console.log('AEGIS_WIRED_MODELED_CHECKIO_CALLS='+audited.modeled_clean_checkio_oracle_calls);
    }
    assert.equal(JSON.parse(run('verify-wired',programFile,proofFile,'aa'.repeat(64))).valid,false);
    const tampered=structuredClone(proof);
    const bytes=Buffer.from(tampered.proof,'base64');bytes[bytes.length>>1]^=1;
    tampered.proof=bytes.toString('base64');
    const badFile=join(dir,'tampered.json');
    writeFileSync(badFile,JSON.stringify(tampered));
    assert.equal(JSON.parse(run('verify-wired',programFile,badFile,digest)).valid,false);
    const badProgram=Buffer.from(prog);badProgram[magic.length+8]=2;
    const otherFile=join(dir,'other.bin');writeFileSync(otherFile,badProgram);
    assert.equal(JSON.parse(run('verify-wired',otherFile,proofFile,digest)).valid,false);
    const wrongWitness=join(dir,'wrong-private.bin');
    writeFileSync(wrongWitness,Buffer.from([0,1,1,0,1,1]));
    // A release prover need not detect unsatisfied constraints locally;
    // if it emits bytes anyway, the independent verifier MUST reject them.
    const wrongProof=join(dir,'wrong-proof.json');
    try{
      run('prove-wired',programFile,wrongWitness,wrongProof);
      assert.equal(JSON.parse(run('verify-wired',programFile,wrongProof,digest)).valid,false);
    }catch(error){
      if(error?.code==='ERR_ASSERTION')throw error;
      if(!error?.status)throw error;
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
