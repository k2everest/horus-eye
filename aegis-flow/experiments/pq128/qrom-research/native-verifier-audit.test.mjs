import test from 'node:test';
import assert from 'node:assert/strict';
import {deriveHidingDegreeProfile} from './hiding-degree-profile.mjs';
import {validateNativeWiredVerifierAudit} from './native-verifier-audit.mjs';
const digest='ab'.repeat(64);
// Independent reference: pinned upstream h=16 root and an iterative table,
// rather than the validator's generator/exponent algorithm.
const prime=2013265921,queryPointByExponent=[];
let referencePoint=31n;
for(let i=0;i<65536;i++){
  queryPointByExponent.push(Number(referencePoint));
  referencePoint=referencePoint*0x54c131f4n%2013265921n;
}
const report=()=>{
  const p=deriveHidingDegreeProfile({traceRows:4096,
    symbolicConstraintDegree:3,constraintFullSelectorDegree:4,
    airConstraintComponents:20});
  return {
    schema:'AEGIS_V4_WIRED_LOGUP_FRI_RBR_PROVEN_IOP_ONLY_V2',
    program_sha512:digest,trace_rows:4096,constraint_degree:3,
    constraint_full_selector_degree:4,constraints:20,
    hiding_fri:true,fri_blowup:8,fri_queries:320,num_lookup_interactions:4,num_lookups:3,
    num_batched_functions:244,logup_field_bits_floor:247,
    plonky3_field16_implemented:false,pq128_demonstrated:false,
    production_ready:false,num_quotient_chunks:8,
    committed_degree_geometry:{...p.committed_degree_geometry,
      committed_log_degree:13,
      initial_fri_lde_height:65536,terminal_evaluation_vector_height:8,
      terminal_polynomial_degree_strict_bound:1,
      fri_rounds:p.fri.rounds.map(r=>({
        round:r.index,commit_before_fold:true,
        evaluation_vector_height:r.input_evaluation_rows,
        committed_matrix_height:r.merkle_leaf_rows,
        matrix_width_extension_values:2,
        verifier_degree_strict_bound:r.fri_advertised_degree_exclusive,
        honest_opening_quotient_degree_strict_bound:r.honest_reduced_degree_exclusive,
        fold_arity:2,
      }))},
  };
};
const audit=()=>{
  const indices=Array.from({length:320},(_,i)=>(Math.min(i,318)*197+31)%65536);
  const path=indices.map(index=>Array.from({length:13},()=>{
    index>>=1;return index;
  }));
  const rowInventory=(kind,commitment_index,log_rows,matrix_count,public_preprocessed,projected)=>{
    const leaves=new Set(projected);
    let frontier=leaves;
    let node_hashes=0,boundary_hashes=0;
    for(let level=log_rows;level>3;level--){
      for(const row of frontier)if(!frontier.has(row^1))boundary_hashes++;
      frontier=new Set([...frontier].map(row=>row>>1));
      node_hashes+=frontier.size;
    }
    return {kind,commitment_index,log_rows,matrix_count,public_preprocessed,
      rows:2**log_rows,query_slots:320,distinct_projected_rows:leaves.size,
      opening_cost:{cap_roots:8,leaf_hashes:leaves.size,node_hashes,boundary_hashes,
        clean_checkio_oracle_calls:2*(leaves.size+node_hashes)}};
  };
  const commitments=[
    ...[1,1,8,1,1].map((matrices,i)=>rowInventory('pcs_input',i,16,matrices,i===3,indices)),
    ...Array.from({length:13},(_,i)=>rowInventory('fri_fold',i,15-i,1,false,path.map(row=>row[i]))),
  ];
  const labels=['lookup_alpha','lookup_beta','constraint_challenge',
    'zeta','pcs_batch_alpha',
    ...Array.from({length:13},(_,i)=>'fri_fold_challenge_'+i)];
  const named=Object.fromEntries(labels.map((name,i)=>[name,{
    basis_dimension:8,
    babybear_coefficients:Array.from({length:8},(_,j)=>i*8+j+1)
  }]));
  const base=labels.flatMap((_,i)=>Array.from({length:8},(_,j)=>({
    operation:'sample_base',type_name:'BabyBear',
    value:String(i*8+j+1),bits:null,
  })));
  const zeta=named.zeta.babybear_coefficients;
  const zetaNext=zeta.map(value=>Number(BigInt(value)*0x4c734715n%2013265921n));
  // Concrete inventory: 16 random, 10 main, 8*16 quotient, 10 public,
  // and 40 powers at each of the two permutation openings.
  let offset=0;
  const terms=[
    [0,0,0,16,8,zeta],
    [1,0,0,10,8,zeta],
    ...Array.from({length:8},(_,i)=>[2,i,0,16,8,zeta]),
    [3,0,0,10,0,zeta],
    [4,0,0,40,8,zeta],
    [4,0,1,40,8,zetaNext],
  ].map(([commitment_index,matrix_index,opening_index,polynomial_count,hiding_random_codewords,point])=>{
    const alpha_ladder_offset=offset;
    offset+=polynomial_count;
    return {commitment_index,matrix_index,opening_index,polynomial_count,hiding_random_codewords,
      point_basis:point.slice(),input_log_height:16,domain_rows:8192,alpha_ladder_offset};
  });
  return {
    schema:'AEGIS_NATIVE_WIRED_VERIFY_BATCH_OBSERVATION_V1',
    program_sha512:digest,proof_sha512:'ef'.repeat(64),
    verified_by_original_config:true,verified_by_instrumented_config:true,
    transcript_events:[...base,...indices.map(i=>({operation:'sample_bits',
      type_name:'usize',value:String(i),bits:16}))].map((e,seq)=>({...e,seq})),
    named_verifier_challenges:named,
    typed_replay:{
      mmcs_cpb_inventory:{
        schema:'AEGIS_NATIVE_MMCS_CPB_INVENTORY_V2',input_commitments:5,fri_commitments:13,
        multiproof_batches:18,authenticated_row_slots:5760,
        distinct_projected_rows:commitments.reduce((sum,entry)=>sum+entry.distinct_projected_rows,0),
        commitments,actual_quantum_cpb_invocations:null,
        rbr_knowledge_soundness_proved:false,pq128_demonstrated:false,
      },
      ali_ood_audit:{actual_lookup_columns:3,constraint_count:20,trace_rows:4096,quotient_chunks:8},
      schema:'AEGIS_VERIFIER_TYPED_TRANSCRIPT_REPLAY_V1',
      native_transcript_bytes_and_samples_consistent:true,
      fri_query_indices:indices,
      fri_derived_log_arities:Array(13).fill(1),
      fri_index_bits:16,
      rho_basis:named.constraint_challenge.babybear_coefficients,
      zeta_basis:named.zeta.babybear_coefficients,
      pcs_batch_gamma_basis:named.pcs_batch_alpha.babybear_coefficients,
      fri_fold_beta_bases:Array.from({length:13},(_,i)=>
        named['fri_fold_challenge_'+i].babybear_coefficients),
      fri_input_log_heights:[16],
      preprocessed_commitment_index:3,
      batch_polynomial_terms:terms,
      batch_ladder_lengths_by_height:{'16':offset},
      denominator_evaluations_exported:true,
      denominator_evaluations_came_from_upstream_verifier_hook:false,
      actual_pcs_query_denominator_evaluations:indices.flatMap((index,query)=>{
        const reversed=parseInt(index.toString(2).padStart(16,'0').split('').reverse().join(''),2);
        const queryX=queryPointByExponent[reversed];
        return terms.map(term=>{
          const {commitment_index,matrix_index,opening_index,point_basis}=term;
          return {query,query_index:index,commitment_index,matrix_index,opening_index,
            log_height:16,reduced_index:index,bit_reversed_index:reversed,
            query_x_canonical:queryX,z_basis:point_basis.slice(),
            denominator_basis:point_basis.map((v,i)=>i===0?(v-queryX+prime)%prime:v)};
        });
      }),
    },
    fri:{
      query_samples_source:'actual verifier challenger sample_bits',
      projection_extracted_inside_upstream_verifier:false,
      query_index_bits:16,queries:indices,
      fold_query_indices_after_each_round:path,
      fold_count:13,log_arities:Array(13).fill(1),
      initial_lde_rows:65536,final_domain_rows:8,
    },
    batching:{exact_batch_denominator_polynomials_exported:false},
    whole_verifier_byte_transcript_equivalence_proved:false,
    quantum_vector_commitment_extraction_proved:false,
    cms_round_by_round_knowledge_proved:false,
    pq128_demonstrated:false,production_ready:false,
  };
};
test('real-verifier JSON schema has fail-closed query/geometry validation',()=>{
  const r=validateNativeWiredVerifierAudit(audit(),report(),
    {expectedProgramSha512:digest});
  assert.equal(r.query_count,320);
  assert.equal(r.fold_count,13);
  assert.equal(r.multiproof_batches,18);
  assert.equal(r.private_multiproof_batches,17);
  assert.equal(r.authenticated_row_slots,5760);
  assert.ok(r.distinct_projected_rows<5760);
  assert.equal(r.actual_quantum_cpb_invocations,null);
  assert.equal(r.max_modeled_clean_checkio_oracle_calls,57536);
  assert.equal(r.quantum_extraction_oracle_calls,null);
  assert.equal(r.quantum_state_restoration_oracle_calls,null);
  assert.equal(r.modeled_clean_checkio_oracle_calls, audit().typed_replay.mmcs_cpb_inventory
    .commitments.reduce((sum,entry)=>sum+entry.opening_cost.clean_checkio_oracle_calls,0));
  assert.equal(r.structural_consistency_checked,true);
  assert.equal(r.trusted_executable_attested,false);
  assert.equal(r.quantum_extraction_proved,false);
  assert.equal(r.conditional_fixed_oracle_gamma_root_numerator,'243');
  assert.equal(r.conditional_fixed_oracle_gamma_root_denominator,
    String(2013265921n**8n));
  assert.equal(r.fixed_pre_gamma_discrepancy_hypothesis_proved,false);
  assert.equal(r.conditional_gamma_adaptive_query_union_numerator,
    String(243n*65536n));
  assert.equal(r.conditional_gamma_adaptive_query_union_denominator,
    String(2013265921n**8n));
});
test('sampled indices must match observed sample_bits, not a reported substitute',()=>{
  const forged=audit();forged.fri.queries[15]^=1;
  assert.throws(()=>validateNativeWiredVerifierAudit(forged,report(),
    {expectedProgramSha512:digest}),/SAMPLED_QUERIES_DIFFER/);
  const out=audit();out.transcript_events.pop();
  assert.throws(()=>validateNativeWiredVerifierAudit(out,report(),
    {expectedProgramSha512:digest}),/SAMPLED_QUERIES_DIFFER/);
  const wide=audit();wide.transcript_events.find(e=>e.operation==='sample_bits').bits=15;
  assert.throws(()=>validateNativeWiredVerifierAudit(wide,report(),
    {expectedProgramSha512:digest}),/SAMPLE_BITS_WIDTH/);
});
test('FRI parent positions derive from actual draw, not attacker-supplied projection',()=>{
  const a=audit();a.fri.fold_query_indices_after_each_round[0][3]++;
  assert.throws(()=>validateNativeWiredVerifierAudit(a,report(),
    {expectedProgramSha512:digest}),/FRI_QUERY_PROJECTION/);
});
test('coherent changes of domain point or opening point cannot forge denominator agreement',()=>{
  const changedQuery=audit(),q=changedQuery.typed_replay.actual_pcs_query_denominator_evaluations[0];
  q.query_x_canonical=(q.query_x_canonical+1)%prime;
  q.denominator_basis[0]=(q.z_basis[0]-q.query_x_canonical+prime)%prime;
  assert.throws(()=>validateNativeWiredVerifierAudit(changedQuery,report(),
    {expectedProgramSha512:digest}),/DENOMINATOR_DOMAIN_POINT_BINDING/);
  const changedOpening=audit(),z=changedOpening.typed_replay.actual_pcs_query_denominator_evaluations[0];
  z.z_basis[0]=12;
  z.denominator_basis[0]=(12-z.query_x_canonical+prime)%prime;
  assert.throws(()=>validateNativeWiredVerifierAudit(changedOpening,report(),
    {expectedProgramSha512:digest}),/DENOMINATOR_DOMAIN_POINT_BINDING/);
});
test('the opening inventory and points are fixed by the AIR, geometry and transcript',()=>{
  for(const mutate of [
    t=>{t.batch_polynomial_terms[0].polynomial_count=1;t.batch_ladder_lengths_by_height['16']=197;},
    t=>{t.batch_polynomial_terms[0].polynomial_count--;t.batch_polynomial_terms[1].polynomial_count++;},
    t=>{t.batch_polynomial_terms.at(-1).point_basis[0]++;},
    t=>{t.batch_polynomial_terms[0].input_log_height=17;},
    t=>{t.batch_polynomial_terms[0].input_log_height=15;},
    t=>{t.batch_polynomial_terms[0].domain_rows=4096;},
    t=>{delete t.batch_polynomial_terms[0].point_basis[7];},
  ]){
    const sample=audit();mutate(sample.typed_replay);
    assert.throws(()=>validateNativeWiredVerifierAudit(sample,report(),
      {expectedProgramSha512:digest}),/TYPED_BATCHING_TERMS/);
  }
  const changedGeometry=report();changedGeometry.num_batched_functions--;
  assert.throws(()=>validateNativeWiredVerifierAudit(audit(),changedGeometry,
    {expectedProgramSha512:digest}),/UNSUPPORTED_NATIVE_DEGREE_REPORT/);
  const sparseOpening=audit();
  delete sparseOpening.typed_replay.actual_pcs_query_denominator_evaluations[0].z_basis[7];
  assert.throws(()=>validateNativeWiredVerifierAudit(sparseOpening,report(),
    {expectedProgramSha512:digest}),/DENOMINATOR_DOMAIN_POINT_BINDING/);
});
test('reject false attestations and adversarial changes in geometry',()=>{
  for(const change of [
    a=>a.pq128_demonstrated=true,
    a=>a.batching.exact_batch_denominator_polynomials_exported=true,
    a=>a.fri.fold_count=12,
    a=>a.proof_sha512='GG',
    a=>a.transcript_events[0].seq=5,
    a=>a.fri.final_domain_rows=16,
    a=>a.named_verifier_challenges.lookup_alpha.babybear_coefficients[0]++,
    a=>a.typed_replay.pcs_batch_gamma_basis[0]++,
    a=>a.typed_replay.fri_query_indices[0]++,
    a=>a.typed_replay.ali_ood_audit.actual_lookup_columns++,
    a=>a.typed_replay.ali_ood_audit.constraint_count++,
    a=>a.typed_replay.batch_polynomial_terms[0].hiding_random_codewords=7,
    a=>a.typed_replay.batch_polynomial_terms[0].alpha_ladder_offset=1,
    a=>a.typed_replay.batch_ladder_lengths_by_height["16"]=10,
    a=>a.typed_replay.actual_pcs_query_denominator_evaluations[0]
      .denominator_basis[0]++,
    a=>a.typed_replay.actual_pcs_query_denominator_evaluations[2]
      .bit_reversed_index++,
  ]){
    const a=audit();change(a);
    assert.throws(()=>validateNativeWiredVerifierAudit(a,report(),
      {expectedProgramSha512:digest}));
  }
  const bad=report();bad.committed_degree_geometry.fri_rounds[0].fold_arity=4;
  assert.throws(()=>validateNativeWiredVerifierAudit(audit(),bad,
    {expectedProgramSha512:digest}));
});

test('MMCS inventory must account for every matrix, projection and repeated query',()=>{
  const changes=[
    inventory=>{inventory.commitments[2].matrix_count=1;},
    inventory=>{inventory.commitments[0].distinct_projected_rows=320;},
    inventory=>{inventory.commitments[3].public_preprocessed=false;},
    inventory=>{inventory.commitments[17].rows=16;},
    inventory=>{inventory.authenticated_row_slots--;},
    inventory=>{inventory.commitments[1].opening_cost.cap_roots=4;},
    inventory=>{inventory.commitments[1].opening_cost.boundary_hashes++;},
    inventory=>{inventory.commitments[1].opening_cost.clean_checkio_oracle_calls++;},
    inventory=>{inventory.actual_quantum_cpb_invocations=inventory.multiproof_batches;},
  ];
  for(const change of changes){
    const record=audit();
    change(record.typed_replay.mmcs_cpb_inventory);
    assert.throws(()=>validateNativeWiredVerifierAudit(record,report(),
      {expectedProgramSha512:digest}),/MMCS_/);
  }
});
