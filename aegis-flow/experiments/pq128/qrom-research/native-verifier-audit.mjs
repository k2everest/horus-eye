// Read-only structural validator for the real Rust audit-verify-wired
// transcript JSON. A report is NOT a trusted binary attestation, a quantum
// extractor, or a PQ128 certificate, even if all checks pass.
import {inventoryFromGeometry,terminalCheckIoUpperBound} from './cpb-rbr-composition.mjs';
import {deriveWiredScheduleFromNativeReport} from './native-wired-schedule.mjs';
const assert=(test,reason)=>{if(!test)throw new Error('NATIVE_AUDIT_'+reason);};
const exactInt=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const hex=s=>typeof s==='string'&&/^[0-9a-f]{128}$/.test(s);
const freeze=Object.freeze;
// Pinned BabyBear v0.8.0 base-field generator. Its two-adic generators are
// 31^((p-1)/2^h); this reproduces the upstream canonical constants, not a
// query point asserted by the supplied report.
const PRIME=2013265921n,GENERATOR=31n;
const EXTENSION_DEGREE=8, HIDING_COLUMNS=8;
const MAIN_COLUMNS=2, PUBLIC_COLUMNS=10;
function powBase(x,n){
  let result=1n;
  for(;n;n>>=1n,x=x*x%PRIME)if(n&1n)result=result*x%PRIME;
  return result;
}
const twoAdicRoot=h=>powBase(GENERATOR,(PRIME-1n)>>BigInt(h));
const canonicalBasis=a=>Array.isArray(a)&&a.length===EXTENSION_DEGREE&&
  Array.from({length:EXTENSION_DEGREE},(_,i)=>Object.hasOwn(a,i)&&
    exactInt(a[i],0,Number(PRIME)-1)).every(Boolean);
const equalBasis=(actual,expected)=>canonicalBasis(actual)&&
  actual.every((value,i)=>value===expected[i]);
export function validateNativeWiredVerifierAudit(audit,geometryReport,{
  expectedProgramSha512,
}={}){
  assert(audit?.schema==='AEGIS_NATIVE_WIRED_VERIFY_BATCH_OBSERVATION_V1',
    'SCHEMA');
  assert(hex(expectedProgramSha512)&&audit.program_sha512===expectedProgramSha512&&
    hex(audit.proof_sha512),'PROGRAM_OR_PROOF_DIGEST');
  assert(audit.verified_by_original_config===true&&
    audit.verified_by_instrumented_config===true,'VERIFIER_ATTESTATION_FIELD');
  const m=deriveWiredScheduleFromNativeReport(geometryReport,{
    expectedProgramSha512,
  });
  const f=audit.fri;
  assert(f?.query_samples_source==='actual verifier challenger sample_bits'&&
    f.projection_extracted_inside_upstream_verifier===false,'SOURCE_DECLARATIONS');
  assert(f.fold_count===m.fri_round_count&&
    f.initial_lde_rows===m.declared_initial_lde_rows&&
    f.final_domain_rows===m.matched_geometry.fri.final_evaluation_rows&&
    f.query_index_bits===Math.log2(f.initial_lde_rows)&&
    Array.isArray(f.log_arities)&&f.log_arities.length===f.fold_count&&
    f.log_arities.every(n=>n===1),'FRI_SHAPE');
  const events=audit.transcript_events;
  assert(Array.isArray(events)&&events.length<150000&&events.length>0&&
    events.every((e,i)=>e&&e.seq===i&&
      ['observe','sample_base','sample_extension','sample_bits','grind'].includes(e.operation)),
      'MALFORMED_EVENTS');
  // ExtensionFieldCodec samples eight BabyBear coefficients for every
  // named verifier challenge. No challenge may be fabricated after queries.
  const labels=['lookup_alpha','lookup_beta','constraint_challenge',
    'zeta','pcs_batch_alpha',
    ...Array.from({length:f.fold_count},(_,i)=>'fri_fold_challenge_'+i)];
  const base=events.filter(e=>e.operation==='sample_base');
  assert(base.length===labels.length*8&&
    events.every(e=>e.operation!=='sample_extension')&&
    typeof audit.named_verifier_challenges==='object'&&
    audit.named_verifier_challenges!==null&&
    Object.keys(audit.named_verifier_challenges).length===labels.length,
    'CHALLENGE_COUNT');
  for(let i=0;i<labels.length;i++){
    const challenge=audit.named_verifier_challenges[labels[i]];
    assert(challenge?.basis_dimension===8&&
      Array.isArray(challenge.babybear_coefficients)&&
      challenge.babybear_coefficients.length===8,'CHALLENGE_BASIS_SHAPE');
    for(let j=0;j<8;j++){
      const observed=base[i*8+j].value,claimed=challenge.babybear_coefficients[j];
      assert(typeof observed==='string'&&/^\d+$/.test(observed)&&
        exactInt(claimed,0,2013265920)&&observed===String(claimed),
        'CHALLENGE_BASIS_MISMATCH');
    }
  }
  const firstQuery=events.findIndex(e=>e.operation==='sample_bits');
  const lastChallenge=events.findLastIndex(e=>e.operation==='sample_base');
  assert(lastChallenge<firstQuery&&firstQuery>=0,'CHALLENGE_QUERY_ORDER');
  const sampled=events.filter(e=>e.operation==='sample_bits');
  const bits=sampled.map(e=>{
    assert(e.bits===f.query_index_bits&&
      typeof e.value==='string'&&/^\d+$/.test(e.value),
      'SAMPLE_BITS_WIDTH');
    const n=Number(e.value);
    assert(exactInt(n,0,f.initial_lde_rows-1),'SAMPLE_BITS_RANGE');
    return n;
  });
  assert(bits.length===geometryReport.fri_queries&&
    bits.length===f.queries?.length&&
    bits.every((n,i)=>n===f.queries[i]),'SAMPLED_QUERIES_DIFFER');
  const expectedPath=bits.map(index=>{
    const out=[];
    for(let i=0;i<f.fold_count;i++){
      index>>=1;
      out.push(index);
    }
    return out;
  });
  assert(Array.isArray(f.fold_query_indices_after_each_round)&&
    f.fold_query_indices_after_each_round.length===bits.length&&
    expectedPath.every((path,i)=>{
      const observed=f.fold_query_indices_after_each_round[i];
      return Array.isArray(observed)&&observed.length===path.length&&
        path.every((v,j)=>observed[j]===v);
    }),'FRI_QUERY_PROJECTION');
  const typed=audit.typed_replay;
  assert(typed?.schema==='AEGIS_VERIFIER_TYPED_TRANSCRIPT_REPLAY_V1'&&
    typed.native_transcript_bytes_and_samples_consistent===true,
    'TYPED_REPLAY_MISSING');
  assert(typed.fri_query_indices?.length===bits.length&&
    Array.isArray(typed.fri_query_indices)&&
    bits.every((n,i)=>n===typed.fri_query_indices[i])&&
    Array.isArray(typed.fri_derived_log_arities)&&
    typed.fri_derived_log_arities.length===f.fold_count&&
    typed.fri_derived_log_arities.every(n=>n===1)&&
    typed.fri_index_bits===f.query_index_bits,
    'TYPED_FRI_SHAPE');
  const challengePairs=[
    ['constraint_challenge','rho_basis'],
    ['zeta','zeta_basis'],
    ['pcs_batch_alpha','pcs_batch_gamma_basis'],
  ];
  for(const [named,key] of challengePairs){
    assert(equalBasis(typed[key],audit.named_verifier_challenges[named].babybear_coefficients),
      'TYPED_CHALLENGE_MISMATCH');
  }
  assert(Array.isArray(typed.fri_fold_beta_bases)&&
    typed.fri_fold_beta_bases.length===f.fold_count&&
    f.log_arities.every((_,i)=>equalBasis(typed.fri_fold_beta_bases[i],
      audit.named_verifier_challenges['fri_fold_challenge_'+i].babybear_coefficients)),
    'TYPED_FOLD_CHALLENGE_MISMATCH');

  // p3-batch-stark 0.8.0 commitments_with_opening_points for this
  // single-instance WiredAir: random, main, quotient chunks, public
  // preprocessing, then LogUp. Only the LogUp matrix opens a next row.
  // HidingFriPcs appends codewords to every private opening.
  const geometry=m.matched_geometry.committed_degree_geometry;
  const h=f.query_index_bits;
  const zeta=typed.zeta_basis;
  const traceRoot=twoAdicRoot(Math.log2(geometry.trace_rows));
  const zetaNext=zeta.map(v=>Number(BigInt(v)*traceRoot%PRIME));
  const terms=typed.batch_polynomial_terms;
  const expectedTerms=[];
  const addTerm=(commitment,matrix,opening,columns,hiding,point=zeta)=>{
    expectedTerms.push({commitment,matrix,opening,columns:columns+hiding,hiding,point});
  };
  addTerm(0,0,0,EXTENSION_DEGREE,HIDING_COLUMNS);
  addTerm(1,0,0,MAIN_COLUMNS,HIDING_COLUMNS);
  for(let i=0;i<geometry.quotient_chunks;i++){
    addTerm(2,i,0,EXTENSION_DEGREE,HIDING_COLUMNS);
  }
  addTerm(3,0,0,PUBLIC_COLUMNS,0);
  // One fraction per lookup and one shared accumulator, flattened into
  // base-field coordinates.
  const ali=typed.ali_ood_audit;
  assert(ali?.actual_lookup_columns===geometryReport.num_lookups&&
    ali.constraint_count===geometryReport.constraints&&
    ali.trace_rows===geometry.trace_rows&&ali.quotient_chunks===geometry.quotient_chunks,
    'NATIVE_PACKED_AIR_LAYOUT');
  const lookupColumns=(geometryReport.num_lookups+1)*EXTENSION_DEGREE;
  addTerm(4,0,0,lookupColumns,HIDING_COLUMNS);
  addTerm(4,0,1,lookupColumns,HIDING_COLUMNS,zetaNext);
  assert(Array.isArray(terms)&&terms.length===expectedTerms.length&&
    typed.preprocessed_commitment_index===3&&
    Array.isArray(typed.fri_input_log_heights)&&
    typed.fri_input_log_heights.length===1&&typed.fri_input_log_heights[0]===h,
    'TYPED_BATCHING_TERMS');
  let ladderLength=0;
  for(const [i,want] of expectedTerms.entries()){
    const term=terms[i];
    assert(term?.commitment_index===want.commitment&&term.matrix_index===want.matrix&&
      term.opening_index===want.opening&&term.input_log_height===h&&
      term.domain_rows===geometry.committed_trace_rows&&
      term.polynomial_count===want.columns&&term.hiding_random_codewords===want.hiding&&
      equalBasis(term.point_basis,want.point),'TYPED_BATCHING_TERMS');
    assert(term.alpha_ladder_offset===ladderLength,'PCS_GAMMA_LADDER_GAP');
    ladderLength+=want.columns;
  }
  assert(ladderLength===geometryReport.num_batched_functions,'PCS_BATCHED_FUNCTION_COUNT');
  const recorded=typed.batch_ladder_lengths_by_height;
  assert(recorded!==null&&typeof recorded==='object'&&!Array.isArray(recorded)&&
    Object.keys(recorded).length===1&&Object.hasOwn(recorded,String(h))&&
    recorded[String(h)]===ladderLength,'PCS_GAMMA_LADDER_REPORT');

  // The root bound applies only to a nonzero discrepancy polynomial
  // fixed before gamma. The one supported LDE height uses every power.
  const conditionalRoots=ladderLength-1;

  // Match the pinned verifier's open_inputs coset. All input domains of
  // this profile have the same height, so the sampled index is unreduced.
  const prime=Number(PRIME),denoms=typed.actual_pcs_query_denominator_evaluations;
  assert(typed.denominator_evaluations_exported===true&&
    typed.denominator_evaluations_came_from_upstream_verifier_hook===false&&
    Array.isArray(denoms)&&denoms.length===bits.length*terms.length&&
    denoms.length<=200000,'DENOMINATOR_COUNT');
  const root=twoAdicRoot(h);
  let d=0;
  for(const [qi,index] of bits.entries()){
    let rev=0;
    for(let v=index,j=0;j<h;j++,v>>=1)rev=(rev<<1)|(v&1);
    const queryX=Number(GENERATOR*powBase(root,BigInt(rev))%PRIME);
    for(const term of terms){
      const rec=denoms[d++];
      assert(rec?.query===qi&&rec.query_index===index&&
        rec.commitment_index===term.commitment_index&&
        rec.matrix_index===term.matrix_index&&
        rec.opening_index===term.opening_index&&
        rec.log_height===h&&rec.reduced_index===index&&
        rec.bit_reversed_index===rev,'DENOMINATOR_ORDER_AND_PROJECTION');
      assert(rec.query_x_canonical===queryX&&equalBasis(rec.z_basis,term.point_basis),
        'DENOMINATOR_DOMAIN_POINT_BINDING');
      const expected=term.point_basis.map((v,i)=>i===0?(v-queryX+prime)%prime:v);
      assert(equalBasis(rec.denominator_basis,expected)&&expected.some(v=>v!==0),
        'DENOMINATOR_FIELD_ARITHMETIC');
    }
  }
  // Reconstruct the classical opening inventory from observed indices,
  // including repeated queries and collisions after folding.
  const matrixCounts=[1,1,geometry.quotient_chunks,1,1];
  const inventory=inventoryFromGeometry({
    inputHeights:matrixCounts.map(()=>h),
    publicIndex:3,foldArities:f.log_arities,globalHeight:h,indices:bits,
  });
  const nativeInventory=typed.mmcs_cpb_inventory;
  assert(nativeInventory?.schema==='AEGIS_NATIVE_MMCS_CPB_INVENTORY_V2'&&
    nativeInventory.input_commitments===matrixCounts.length&&
    nativeInventory.fri_commitments===f.fold_count&&
    nativeInventory.multiproof_batches===inventory.multiproofBatches&&
    nativeInventory.authenticated_row_slots===inventory.authenticatedRowSlots&&
    nativeInventory.distinct_projected_rows===inventory.distinctProjectedRows&&
    nativeInventory.actual_quantum_cpb_invocations===null&&
    nativeInventory.rbr_knowledge_soundness_proved===false&&
    nativeInventory.pq128_demonstrated===false&&
    Array.isArray(nativeInventory.commitments)&&
    nativeInventory.commitments.length===inventory.commits.length,
    'MMCS_INVENTORY');
  let cleanCheckIoCalls=0;
  for(const [i,expected] of inventory.commits.entries()){
    const entry=nativeInventory.commitments[i];
    const matrices=expected.kind==='pcs_input'?matrixCounts[expected.index]:1;
    assert(entry?.kind===expected.kind&&entry.commitment_index===expected.index&&
      entry.public_preprocessed===expected.publicPreprocessed&&
      entry.matrix_count===matrices&&entry.log_rows===expected.logRows&&
      entry.rows===expected.rows&&entry.query_slots===expected.querySlots&&
      entry.distinct_projected_rows===expected.distinctProjectedRows,
      'MMCS_COMMITMENT_GEOMETRY');
    // All matrices in each supported batch share a height. The pinned
    // binary MMCS caps at eight roots and prunes duplicate parent paths.
    const capLog=Math.min(3,expected.logRows);
    const project=globalShift=>new Set(bits.map(index=>index>>globalShift)).size;
    let children=expected.distinctProjectedRows;
    let nodes=0;
    let boundary=0;
    for(let log=expected.logRows-1;log>=capLog;log--){
      const parents=project(h-log);
      nodes+=parents;
      boundary+=2*parents-children;
      children=parents;
    }
    const cost=entry.opening_cost;
    const calls=2*(expected.distinctProjectedRows+nodes);
    assert(cost?.cap_roots===2**capLog&&cost.leaf_hashes===expected.distinctProjectedRows&&
      cost.node_hashes===nodes&&cost.boundary_hashes===boundary&&
      cost.clean_checkio_oracle_calls===calls,'MMCS_OPENING_COST');
    cleanCheckIoCalls+=calls;

  }
  const checkIoBound=terminalCheckIoUpperBound({
    inputHeights:matrixCounts.map(()=>h), publicIndex:3,
    foldArities:f.log_arities,globalHeight:h,querySlots:bits.length,
  });
  assert(cleanCheckIoCalls<=checkIoBound.maxModeledCleanCheckIoCalls,'MMCS_CHECKIO_BOUND');
  assert(audit.batching?.exact_batch_denominator_polynomials_exported===false&&
    audit.whole_verifier_byte_transcript_equivalence_proved===false&&
    audit.quantum_vector_commitment_extraction_proved===false&&
    audit.cms_round_by_round_knowledge_proved===false&&
    audit.pq128_demonstrated===false&&audit.production_ready===false,'FALSE_CLAIM');
  return freeze({schema:'AEGIS_NATIVE_WIRED_VERIFIER_AUDIT_VALIDATION_V3',
    structural_consistency_checked:true,
    query_count:bits.length,
    source_observed_query_width:f.query_index_bits,
    fold_count:f.fold_count,
    runtime_report_matches_research_geometry:true,
    transcript_drift_detected:false,
    multiproof_batches:inventory.multiproofBatches,
    private_multiproof_batches:inventory.privateBatches,
    authenticated_row_slots:inventory.authenticatedRowSlots,
    distinct_projected_rows:inventory.distinctProjectedRows,
    modeled_clean_checkio_oracle_calls:cleanCheckIoCalls,
    max_modeled_clean_checkio_oracle_calls:checkIoBound.maxModeledCleanCheckIoCalls,
    quantum_extraction_oracle_calls:null,
    quantum_state_restoration_oracle_calls:null,
    actual_quantum_cpb_invocations:null,
    conditional_fixed_oracle_gamma_root_numerator:String(conditionalRoots),
    conditional_fixed_oracle_gamma_root_denominator:
      String(PRIME**BigInt(EXTENSION_DEGREE)),
    // Domain-wide union handles any later query index that depends on
    // gamma through Fiat-Shamir. Still requires fixed pre-gamma errors.
    conditional_gamma_adaptive_query_union_numerator:
      String(BigInt(conditionalRoots)*BigInt(f.initial_lde_rows)),
    conditional_gamma_adaptive_query_union_denominator:
      String(PRIME**BigInt(EXTENSION_DEGREE)),
    fixed_pre_gamma_discrepancy_hypothesis_proved:false,
    trusted_executable_attested:false,
    exact_batching_polynomials_verified:false,
    all_challenges_semantically_labeled:false,
    actual_upstream_fri_query_map_instrumented:false,
    quantum_extraction_proved:false,
    pq128_demonstrated:false,production_ready:false});
}
