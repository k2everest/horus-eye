// Compare the sum of two positive dyadic error bounds. Callers validate the
// model inputs before calling. Round the individual inputs outwards before
// subtraction so cancellation cannot accidentally improve the bound.
export function compareTwoTermQromBudget({
  queryBits,
  knowledgeBits,
  digestBits,
  rbrConstantBits,
  hashConstantBits,
  targetBits,
}) {
  const queries = BigInt(Math.ceil(queryBits));
  const rbrBoundBits = BigInt(Math.floor(knowledgeBits)) - 2n * queries -
    BigInt(Math.ceil(rbrConstantBits));
  const hashBoundBits = BigInt(Math.floor(digestBits)) - 3n * queries -
    BigInt(Math.ceil(hashConstantBits));
  const requiredBits = BigInt(Math.ceil(targetBits));

  // If either term uses the entire budget, the other positive term
  // exceeds it. Otherwise each integer exponent puts its term at most
  // at half the budget. No large powers or floating-point sum is needed.
  return Object.freeze({
    method: 'exact-dyadic-with-outward-rounded-input-exponents',
    rbr_bound_bits: rbrBoundBits.toString(),
    hash_bound_bits: hashBoundBits.toString(),
    required_bits: requiredBits.toString(),
    hash_bound_consumes_or_exceeds_target: hashBoundBits <= requiredBits,
    passes: rbrBoundBits > requiredBits && hashBoundBits > requiredBits,
  });
}
