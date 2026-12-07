import test from 'node:test';
import assert from 'node:assert/strict';
import {conditionalGlobalQromBudget} from './qrom-global-budget.mjs';

test('ideal 512-bit oracle has no 128-bit residual slack at Q=2^128',()=>{
  const result=conditionalGlobalQromBudget({
    log2Queries:128,log2RbrFailure:425});
  assert.equal(result.hash_term_residual_bits,128);
  assert.equal(result.hash_term_consumes_or_exceeds_budget,true);
  assert.equal(result.conditional_numeric_inequality_passes,false);
  assert.ok(result.combined_residual_bits<128);
  assert.equal(result.real_RBR_proved,false);
  assert.equal(result.pq128_demonstrated,false);
});

test('smaller Q can pass conditional arithmetic but cannot certify soundness',()=>{
  const result=conditionalGlobalQromBudget({
    log2Queries:64,log2RbrFailure:425,
    log2RbrConstant:80,log2HashConstant:80});
  assert.equal(result.rbr_term_residual_bits,217);
  assert.equal(result.hash_term_residual_bits,240);
  assert.equal(result.conditional_numeric_inequality_passes,true);
  assert.equal(result.concrete_quantum_constants_proved,false);
  assert.equal(result.round_by_round_knowledge_proved,false);
});

test('fractional exponents cannot round an over-budget sum down to the target',()=>{
  const result=conditionalGlobalQromBudget({
    log2Queries:0,log2RbrFailure:128.00000000000003,hashOutputBits:173.25,
  });
  assert.equal(result.combined_residual_bits,128);
  assert.equal(result.combined_residual_bits_is_approximate,true);
  assert.equal(result.budget_comparison.rbr_bound_bits,'128');
  assert.equal(result.budget_comparison.hash_bound_bits,'173');
  assert.equal(result.conditional_numeric_inequality_passes,false);

  const equality=conditionalGlobalQromBudget({
    log2Queries:0,log2RbrFailure:129,hashOutputBits:129,
  });
  assert.equal(equality.conditional_numeric_inequality_passes,true);
});

test('margins and query budget affect terms independently',()=>{
  assert.throws(()=>conditionalGlobalQromBudget({log2Queries:129,log2RbrFailure:425}));
  assert.throws(()=>conditionalGlobalQromBudget({log2Queries:-1,log2RbrFailure:425}));
  const r=conditionalGlobalQromBudget({
    log2Queries:128,log2RbrFailure:500,log2HashConstant:80});
  assert.equal(r.hash_term_residual_bits,48);
  assert.equal(r.hash_term_consumes_or_exceeds_budget,true);
  assert.equal(r.pq128_demonstrated,false);
});

test('native extension-8 estimator capped at 170 bits cannot pass Q=2^64 QROM loss',()=>{
  const result=conditionalGlobalQromBudget({
    log2Queries:64,log2RbrFailure:170,
    log2RbrConstant:0,log2HashConstant:0});
  assert.equal(result.rbr_term_residual_bits,42);
  assert.equal(result.conditional_numeric_inequality_passes,false);
  assert.equal(result.pq128_demonstrated,false);
});
