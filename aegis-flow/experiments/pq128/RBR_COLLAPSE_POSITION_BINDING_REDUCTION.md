# Conditional RBR knowledge and MMCS collapse-position binding obligations

Research only; HOLD_NO_GO. No change to verifier or parameters.

## Correct theorem boundary
CMS 2019/834 Definition 8.5 requires a polynomial-time extractor E(x,tr) for every pre-verifier transcript with state 0 whose probability of transition to state 1 exceeds k. Merely bounding transitions for false statements is soundness, not knowledge. Define state 0 initially and require rejection at every terminal state 0. A candidate state must cover arbitrary malicious oracle messages, not only honest traces.
https://eprint.iacr.org/2019/834

Chiesa et al. 2025/947 Definition 1 uses a classical commitment and index, and a superposition of valid answer/opening pairs over potentially different query sets containing that index. The experiment measures only the answer at that index. Fixed-query-set collapsing is not sufficient for this definition. Their interactive BCS theorem requires public-coin semi-adaptive IOPs and does not directly establish the noninteractive native Fiat-Shamir protocol or state-preserving extraction.
https://eprint.iacr.org/2025/947

## Conditional fixed-path lemma
Fix public matrix dimensions, cap, coordinate and canonical encoding. Assume each accepted opening determines a unique ordered dependency path from the coordinate's injected row to a fixed cap entry, and each parent digest is computed from an injectively encoded tuple of child digests and any injected rows. Assume collapsing for every invoked hash/compression domain, with auxiliary quantum registers and the actual input lengths. Starting at the fixed cap entry, hybridize measurements of each parent preimage down the selected path. Each measured tuple fixes the next child digest (and any injected row at that level). At the terminal injection, the measured tuple fixes the requested row. For a fixed path of d invocations, triangle inequality bounds the hybrid difference by the sum of the d applicable collapsing advantages, at the reduction's actual resources. Measuring additional path data is not identical to measuring only the requested row: to obtain the latter, apply the same hybrids to the experiment with the row already measured, using commutation of computational-basis measurements and the fact that the full measured path determines the row. This yields a conservative twice-sum bound, conditional on coherent extraction/uncomputation of path data and admissibility of the reductions. This is a proof sketch for the abstract fixed-path construction, not a native MMCS theorem.

Native obligations: verify actual leaf serialization, padding, mixed-height injections, cap routing, compression domains, salts, canonical field encoding, and coherent extraction of a selected path across superposed query sets. Check whether each native hash invocation is actually SHA-512 or a different compression construction. Do not infer concrete SHA-512 collapsing from classical collision tests. Do not use this lemma as a global oracle extractor.

## RBR work items
For each actual typed transcript boundary record: prior oracle messages, challenge distribution, candidate state predicate, bad-to-good event, extractor input/output, error bound and unresolved assumptions.
- LogUp alpha/beta: fixed trace and lookup discrepancies; denominator poles and multiplicities; extract consistent lookup witness.
- AIR rho: fixed constraint discrepancies; root bound conditional on prior fixation.
- OOD zeta: fixed polynomial identities, domain exclusion and quotient consistency.
- PCS gamma: fixed pre-gamma discrepancies; existing whole-domain union bound; no inference of fixation from transcript replay.
- FRI folds: degree/proximity state invariant for arbitrary oracle words; extract consistent low-degree polynomials.
- Terminal queries: covering bound conditional on previous state and actual query law; recover financial witness from extracted polynomials and check all six SHA-512 constraints.
No row is certified by this document. A successful native verifier run is not an extractor.

## Release gate
RBR knowledge, native collapse position binding, concrete hash assumption, noninteractive QROM reduction, exact losses and financial witness extraction remain OPEN. No PQ128 claim.
