# Variable-query collapse-position binding: conditional native geometry

Research only; HOLD_NO_GO. No production changes or PQ128 claim.

For a fixed matrix of height 2^h in a binary MMCS of tallest height 2^H,
with cap height c <= h <= H, fix a verifier-owned coordinate j.
Any global query q opening j satisfies floor(q/2^(H-h))=j.
All such q have the same cap index floor(j/2^(h-c)) and same binary
suffix of child selections between layer h and cap c. Proof: each
ancestor at layer k <= h is floor(j/2^(h-k)), by composition of floors
under integer division. The mixed-height injection into that layer and
other injections above it must additionally be represented as hash
invocations. This geometry does NOT prove the native hash dependency
path or its coherent implementation. Heights below cap, non-power-of-two
heights, extension-MMCS and multiproof structure remain outside this model.

## Quantum hybrid obligations
For query sets containing j, choose a deterministic representative as
reversible workspace, coherently parse a valid opening, and compute
only the fixed-position dependency data. Never measure the representative,
query set, or unrelated metadata. Uncompute auxiliary workspace.
Whether such a coherent parser handles all accepted native multiproofs
without measuring query-dependent registers remains open.

For computational-basis dephasings D_path and D_answer, if path data
determines the answer, then D_path D_answer = D_answer D_path = D_path.
Indeed the matrix element between basis states survives dephasing iff
their classical labels coincide. Equality of path labels implies equality
of answer labels, giving the identity elementwise. This is exact and
allows two-sided hybrids through the fully dephased path experiment,
provided the conditional collapse reductions are valid with quantum
auxiliary input, fixed output and bounded circuit resources. The
identity alone says nothing about indistinguishability of dephasing.
Measuring query labels can distinguish states with identical answers.

The JS tests exhaust all pairs in a 64-row synthetic tree at heights
3..6 and verify the dephasing identity and counterexample. These are
classical label/geometry checks, not quantum adversary experiments.
They are picked up by the existing QROM workflow test glob.
No concrete SHA-512 collapsing proof, online extractor, RBR knowledge
theorem or Fiat-Shamir reduction is established.

Reference: https://eprint.iacr.org/2025/947
