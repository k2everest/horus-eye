// Exact-exponent NECESSARY SCREEN only, not a BCS/QROM theorem.
// Model is explicitly conditional:
//  C_RBR * Q^2 * epsilon_RBR + C_hash * Q^3 / 2^lambda.
// In particular, a zero-slack hash term at the desired security threshold
// cannot be made safe by raising the number of FRI queries.
export function conditionalGlobalQromBudget({
  log2Queries,log2RbrFailure,hashOutputBits=512,
  log2RbrConstant=0,log2HashConstant=0,targetResidualBits=128
}={}){
  for(const x of [log2Queries,log2RbrFailure,hashOutputBits,
    log2RbrConstant,log2HashConstant,targetResidualBits])
    if(!Number.isFinite(x)||x<0)throw new TypeError('CANONICAL_NONNEGATIVE_EXPONENTS_REQUIRED');
  if(log2Queries>128||hashOutputBits>4096||targetResidualBits>512)
    throw new RangeError('OUT_OF_RESEARCH_QUERY_BUDGET');
  const rbrBits=log2RbrFailure-2*log2Queries-log2RbrConstant;
  const hashBits=hashOutputBits-3*log2Queries-log2HashConstant;
  const min=Math.min(rbrBits,hashBits);
  // logsumexp in base 2, no underflow and no mistaken min-of-terms.
  const combinedBits=min-Math.log2(1+2**(-Math.abs(rbrBits-hashBits)));
  const hashTermCannotMeetTargetAlone=hashBits<=targetResidualBits;
  const result=Object.freeze({
    schema:'AEGIS_CONDITIONAL_QROM_GLOBAL_TWO_TERM_BUDGET_V1',
    query_log2:log2Queries,rbr_error_exponent:log2RbrFailure,
    rbr_constant_exponent:log2RbrConstant,
    hash_constant_exponent:log2HashConstant,
    hash_output_bits:hashOutputBits,
    target_residual_bits:targetResidualBits,
    rbr_term_residual_bits:rbrBits,
    hash_term_residual_bits:hashBits,
    combined_residual_bits:combinedBits,
    hash_term_consumes_or_exceeds_budget:hashTermCannotMeetTargetAlone,
    // Each contribution is strictly positive. If ANY term already
    // reaches the target, the sum cannot be below that target; do not
    // allow floating-point underflow to turn this into a false pass.
    conditional_numeric_inequality_passes:
      rbrBits>targetResidualBits&&hashBits>targetResidualBits&&
      combinedBits>=targetResidualBits,
    real_RBR_proved:false,concrete_quantum_constants_proved:false,
    SHA512_is_ideal_oracle_proved:false,
    quantum_commitment_binding_proved:false,
    round_by_round_knowledge_proved:false,
    zero_knowledge_proved:false,
    pq128_demonstrated:false,production_ready:false
  });
  return result;
}
if(process.argv[1]?.endsWith('/qrom-global-budget.mjs')){
  const screened=[
    conditionalGlobalQromBudget({
      log2Queries:64,log2RbrFailure:425,
      log2RbrConstant:80,log2HashConstant:80
    }),
    conditionalGlobalQromBudget({
      log2Queries:128,log2RbrFailure:425,
      log2RbrConstant:0,log2HashConstant:0
    }),
  ];
  process.stdout.write(JSON.stringify(screened,null,2)+'\n');
}
