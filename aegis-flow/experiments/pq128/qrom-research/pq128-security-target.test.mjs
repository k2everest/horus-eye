import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assessConditionalReceiptBudget, pq128SecurityTarget, terminalQueryScreen,
} from './pq128-security-target.mjs';

const bound = (numerator = 0n, denominator = 1n, multiplicity = 1n) =>
  ({numerator, denominator, multiplicity});

function scenario() {
  return {
    targetId: 'residual-q64',
    receiptAttempts: 1n << 32n,
    elementaryQuantumGates: 1n << 128n,
    queryCounts: {adversary: (1n << 64n) - 3n, honest_protocol: 1n,
      extraction: 1n, state_restoration: 1n, other_reduction: 0n},
    bounds: {
      ideal_knowledge_failure: bound(),
      offline_extraction: bound(),
      snapshot_mismatch: bound(),
      fiat_shamir_compilation: bound(),
      concrete_hash_instantiation: bound(),
      online_indistinguishability: bound(),
      state_restoration: bound(),
    },
  };
}

test('the work factor and residual profiles have distinct global query and failure budgets', () => {
  assert.equal(pq128SecurityTarget.work_factor.max_oracle_queries, (1n << 128n).toString());
  assert.equal(pq128SecurityTarget.work_factor.maximum_failure.denominator, '2');
  assert.equal(pq128SecurityTarget.residual.max_oracle_queries, (1n << 64n).toString());
  assert.equal(pq128SecurityTarget.residual.maximum_failure.denominator, (1n << 128n).toString());
});

test('missing reductions stay unknown and charged extraction queries cannot exceed the global cap', () => {
  const s = scenario();
  assert.equal(assessConditionalReceiptBudget(s).conditional_numeric_pass, true);
  ++s.queryCounts.extraction;
  assert.equal(assessConditionalReceiptBudget(s).conditional_numeric_pass, false);
  delete s.bounds.state_restoration;
  const r = assessConditionalReceiptBudget(s);
  assert.ok(r.missing.includes('bounds.state_restoration'));
  assert.equal(r.conditional_failure_upper_bound, null);
  assert.equal(r.conditional_numeric_pass, false);
  assert.equal(r.pq128_demonstrated, false);
});

test('repeated squared root differences compose before squaring, with exact threshold', () => {
  const s = scenario();
  s.bounds.online_indistinguishability = bound(1n, 1n << 130n, 2n);
  assert.equal(assessConditionalReceiptBudget(s).conditional_numeric_pass, true);
  s.bounds.snapshot_mismatch = bound(1n, 1n << 240n);
  assert.equal(assessConditionalReceiptBudget(s).conditional_numeric_pass, false);
  s.bounds.snapshot_mismatch = bound();
  s.bounds.state_restoration = bound(1n, 1n << 130n);
  assert.equal(assessConditionalReceiptBudget(s).conditional_numeric_pass, false);
});

test('the fixed-word covering bound requires 944 queries in E16 and cannot reach 336 in E8', () => {
  const e16 = terminalQueryScreen({extensionDegree: 16});
  assert.equal(e16.minimum_queries_within_4096, 944);
  assert.ok(e16.q512_combined_bits_approx > 182 && e16.q512_combined_bits_approx < 183);
  assert.equal(e16.applies_to_full_native_knowledge_game, false);
  assert.equal(terminalQueryScreen({extensionDegree: 8}).minimum_queries_within_4096, null);
});
