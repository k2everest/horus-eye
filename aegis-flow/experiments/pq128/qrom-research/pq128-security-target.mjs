import {pathToFileURL} from 'node:url';
import {ceilSqrt} from './rrbr-global-online-split.mjs';
import {foldBudget} from './rrbr-terminal-covering.mjs';

const target = (id, queryBits, gateBits, failureBits) => Object.freeze({
  id,
  max_oracle_queries: (1n << BigInt(queryBits)).toString(),
  max_elementary_quantum_gates: (1n << BigInt(gateBits)).toString(),
  maximum_failure_bits: failureBits,
  maximum_failure: Object.freeze({
    numerator: '1', denominator: (1n << BigInt(failureBits)).toString(),
  }),
});

export const pq128SecurityTarget = Object.freeze({
  schema: 'AEGIS_PQ128_SECURITY_TARGET_V1',
  scope: 'versioned-financial-receipts',
  lifetime_adaptive_receipt_attempts: (1n << 32n).toString(),
  work_factor: target('work-factor', 128, 128, 1),
  residual: target('residual-q64', 64, 128, 128),
  games: Object.freeze({
    soundness: 'At least one accepted receipt for a false canonical financial statement.',
    knowledge: 'At least one acceptance without recovery by the specified extractor of a valid witness for that same statement. Quantify extractor efficiency and knowledge error.',
    privacy: 'Absolute difference in distinguisher success between real and simulated public views, given the same declared leakage.',
  }),
  oracle_model: 'One shared ideal quantum-accessible hash oracle with domain-separated encodings.',
  concrete_hash_reduction_proved: false,
  extractor_resources_proved: false,
  pq128_demonstrated: false,
});

const probabilityTerms = [
  'ideal_knowledge_failure', 'offline_extraction', 'snapshot_mismatch',
  'fiat_shamir_compilation', 'concrete_hash_instantiation',
];
const squaredAdjacentTerms = ['online_indistinguishability', 'state_restoration'];
const boundLabels = [...probabilityTerms, ...squaredAdjacentTerms];
const queryPhases = ['adversary', 'honest_protocol', 'extraction', 'state_restoration', 'other_reduction'];

const maxCount = 1n << 256n;
const maxDenominator = 1n << 131072n;
const scale = 1n << 512n;
const scaleSquared = scale ** 2n;

function checkedCount(value) {
  if (typeof value !== 'bigint' || value < 0n || value > maxCount)
    throw new TypeError('BOUND_COUNT_REQUIRED');
  return value;
}

function checkedBound(term) {
  const {numerator, denominator, multiplicity} = term;
  if (typeof numerator !== 'bigint' || typeof denominator !== 'bigint' ||
      denominator < 1n || denominator > maxDenominator || numerator < 0n || numerator > denominator)
    throw new TypeError('BOUND_PROBABILITY_FRACTION_REQUIRED');
  return {numerator, denominator, multiplicity: checkedCount(multiplicity)};
}

const roundUp = (numerator, denominator) => (numerator + denominator - 1n) / denominator;
const cap = (value, upper) => value > upper ? upper : value;

// Conditional accounting for the knowledge game. Probability terms must
// bound failure in the base experiment or be additive hybrid errors.
// Squared adjacent terms must bound |sqrt(p_next) - sqrt(p_prev)|^2.
// A probability bound can also be moved outside the square as an adjacent
// change in p only if its placement in the actual hybrid chain is proved.
// We conservatively put all additive terms inside the base square root.
// All terms must cover the same scope. A per-attempt bound must hold for
// every reachable prior history and residual adversary state. Whole-lifetime
// terms must already bound the event for the full declared set of attempts.
export function assessConditionalReceiptBudget({
  targetId, game = 'knowledge', boundScope = null, receiptAttempts = null,
  queryCounts = {}, elementaryQuantumGates = null, bounds = {},
} = {}) {
  const profile = [pq128SecurityTarget.work_factor, pq128SecurityTarget.residual]
    .find(candidate => candidate.id === targetId);
  if (!profile) throw new TypeError('UNKNOWN_PQ128_TARGET');
  if (game !== 'knowledge') throw new TypeError('UNSUPPORTED_RECEIPT_BUDGET_GAME');
  if (boundScope !== null && !['per_attempt', 'whole_lifetime'].includes(boundScope))
    throw new TypeError('UNKNOWN_RECEIPT_BOUND_SCOPE');

  if (Object.keys(queryCounts).some(label => !queryPhases.includes(label)) ||
      Object.keys(bounds).some(label => !boundLabels.includes(label)))
    throw new TypeError('UNKNOWN_RECEIPT_BUDGET_TERM');

  const missing = [];
  let globalQueries = 0n;
  for (const phase of queryPhases) {
    const value = queryCounts[phase];
    if (value == null) missing.push('queries.' + phase);
    else globalQueries += checkedCount(value);
  }
  let base = 0n;
  let rootChanges = 0n;
  for (const label of boundLabels) {
    const term = bounds[label];
    if (term == null) {
      missing.push('bounds.' + label);
      continue;
    }
    const {numerator, denominator, multiplicity} = checkedBound(term);
    const scaled = roundUp(numerator * scaleSquared, denominator);
    if (probabilityTerms.includes(label)) base += multiplicity * scaled;
    else rootChanges += multiplicity * ceilSqrt(scaled);
  }
  if (receiptAttempts === null) missing.push('receipt_attempts');
  else checkedCount(receiptAttempts);
  if (boundScope === null) missing.push('bound_scope');
  if (elementaryQuantumGates === null) missing.push('elementary_quantum_gates');
  else checkedCount(elementaryQuantumGates);

  const allTermsPresent = !missing.some(label => label.startsWith('bounds.'));
  const singleScopeBound = allTermsPresent
    ? cap((ceilSqrt(cap(base, scaleSquared)) + rootChanges) ** 2n, scaleSquared)
    : null;
  let totalBound = null;
  if (singleScopeBound !== null && boundScope !== null && receiptAttempts !== null) {
    // Apply the union bound after composing the complete per-attempt hybrid.
    // This remains valid for adaptive attempts under the uniform premise.
    const repetitions = boundScope === 'per_attempt' ? receiptAttempts : 1n;
    totalBound = cap(singleScopeBound * repetitions, scaleSquared);
  }
  const withinResourceBudget = missing.length === 0 &&
    globalQueries <= BigInt(profile.max_oracle_queries) &&
    receiptAttempts <= BigInt(pq128SecurityTarget.lifetime_adaptive_receipt_attempts) &&
    elementaryQuantumGates <= BigInt(profile.max_elementary_quantum_gates);
  return {
    schema: 'AEGIS_CONDITIONAL_RECEIPT_BUDGET_V2',
    target: profile,
    game,
    bound_scope: boundScope,
    receipt_attempts: receiptAttempts === null ? null : receiptAttempts.toString(),
    missing,
    total_oracle_queries: missing.some(label => label.startsWith('queries.')) ? null : globalQueries.toString(),
    conditional_failure_upper_bound: totalBound === null ? null : {
      numerator: totalBound.toString(), denominator: scaleSquared.toString(),
    },
    conditional_numeric_pass: withinResourceBudget && totalBound !== null &&
      (totalBound << BigInt(profile.maximum_failure_bits)) <= scaleSquared,
    bound_scope_applicability_proved: false,
    adaptive_hybrid_applicability_proved: false,
    extractor_multiplicity_verified: false,
    pq128_demonstrated: false,
  };
}

// Geometry used in the existing fixed-word terminal-covering report.
// The requested exponent sizes this one bound, which is only one input
// to a knowledge theorem. Find the minimum with exact comparisons.
export function terminalQueryScreen({extensionDegree, targetBits = 336} = {}) {
  if (![8, 12, 16].includes(extensionDegree) ||
      !Number.isInteger(targetBits) || targetBits < 1 || targetBits > 1024)
    throw new TypeError('UNSUPPORTED_TERMINAL_QUERY_SCREEN');
  const top = 1n << 26n;
  const shape = {top, K: 7n * top / 32n, arities: Array(23).fill(3),
    fieldSize: 2013265921n ** BigInt(extensionDegree)};
  const passes = queries => {
    const {numerator, denominator} = foldBudget({...shape, queries});
    return (numerator << BigInt(targetBits)) <= denominator;
  };
  let minimum = null;
  if (passes(4096)) {
    let lo = 0;
    let hi = 4096;
    while (hi - lo > 1) {
      const mid = Math.floor((hi + lo) / 2);
      if (passes(mid)) hi = mid;
      else lo = mid;
    }
    minimum = hi;
  }
  return {
    extension_degree: extensionDegree,
    fixed_word_target_bits: targetBits,
    q512_combined_bits_approx: foldBudget({...shape, queries: 512}).combinedBits,
    minimum_queries_within_4096: minimum,
    applies_to_full_native_knowledge_game: false,
    pq128_demonstrated: false,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const reports = {
    target: pq128SecurityTarget,
    current_evidence: assessConditionalReceiptBudget({targetId: 'residual-q64'}),
    fixed_word_query_screens: [8, 12, 16].map(extensionDegree => terminalQueryScreen({extensionDegree})),
  };
  console.log(JSON.stringify(reports, null, 2));
}
