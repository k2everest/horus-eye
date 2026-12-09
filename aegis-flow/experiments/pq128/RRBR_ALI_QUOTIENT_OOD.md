# Conditional ALI / quotient / OOD knowledge-state transitions
Research only; HOLD_NO_GO. Pinned Plonky3 0.8.0. No complete RRBR,
QROM or PQ128 claim.

## Corrected native lookup bridge
The preceding CI compiled and passed native MultiExtract/Open/OutputIO,
but the LogUp test failed because raw Lookups::from_air emits four
interactions, not one column. CommonData may pack them; the verifier
also offsets alpha by beta^2 for the sole width-two global bus.
The bridge now uses actual CommonData, actual effective denominator
base, all fraction columns, the actual native constraint folder, and
exact (unnormalized) first/last/transition selector evaluations at H.
The old rational state accepts effective alpha as parameter. Translation
alpha -> alpha+beta^2 is bijective for each beta, so the preceding
(6W-2)/|E| bound remains valid for independent uniform raw challenges.
All native poles including zero-weight keys are checked.
The deterministic full-domain bridge tests the folded expression at
m distinct rho for each row, which is equivalent to all m residuals
vanishing, since degree in rho <m. This is reference verification of
a supplied complete original trace/permutation, not extraction.

## Native ALI and exact round order
In batch-stark transcript the main/preprocessing commitments precede
LogUp pair; permutation and terminal are fixed before rho. Quotient
chunks and randomization are fixed before zeta; OOD claims before
PCS gamma. Native verifier folder emits WiredAir then LogUp constraints
in actual packed layout, and Horner-folds both base and extension
residuals by the SAME challenge. The audit replays this exact folder
at zeta using the actual returned lookup challenge vector, reconstructs
extension permutation openings, uses native unnormalized selectors and
native recomposition helper, and compares against the accepted proof.
It exports real m, full symbolic degree multiple and conservative
identity-degree cap. A point audit does not recover full polynomials.

Fix complete decoded polynomial columns P before rho. H is original
execution subgroup of n points, Z=X^n-1. Let C_j(X) be the actual
ordered selector-multiplied polynomial residuals including public
pins, Boolean rows, lookup fractions and accumulator boundaries.
Define S_pre(P) iff all C_j mod Z=0 and terminal=0, with fixed trusted
preprocessing and shape. Define S_rho(P,rho) iff
F_rho=sum_{j=0}^{m-1}rho^(m-1-j) C_j is divisible by Z, and terminal=0.
If S_pre is false solely because some residual does not vanish on H,
there exists h in H and nonzero polynomial in rho of degree <=m-1.
Thus Pr_rho[S_rho]=< (m-1)/|E| (read =< as <=). If terminal or shape
invalid, both reject deterministically. No factor n is needed:
choose a fixed failing row before rho. Conversely all residuals zero
on H implies S_rho. With the previous LogUp pole exclusion this
gives the native first algebraic bridge to the wire witness.

## Quotient and zeta
After rho, prover supplies chunks q_i with individual degree <2n
(including masking) and fixed coset domains H_i=s_i H. The exact
native recomposition is
Qhat(X)=sum_i q_i(X)*prod_{j!=i} Z_j(X)/Z_j(s_i),
Z_j(X)=(X/s_j)^n-1.
Here q_i denotes the extension polynomial obtained by recomposing
the base coordinate polynomials. For disjoint cosets, weights
are well-defined and polynomial. For c chunks, arbitrary individually
degree-bounded masks give deg Qhat <= (c+1)n-1; do NOT assume honest
correlated masks for a malicious prover. The usual <cn degree bound
only holds for honest cancellation.

S_quot iff F_rho - Z Qhat is identically zero plus shape/terminal
constraints. If S_rho false, no successor choice of quotient can
make S_quot true, since an identity implies divisibility. This prover
transition has zero escape probability. For fixed chunks before zeta,
S_zeta iff Z(zeta)!=0 and F_rho(zeta)=Z(zeta)Qhat(zeta), assuming
the evaluations are the actual fixed polynomial evaluations.
Let D_F be a safe degree bound for the native residual fold.
Every input column degree <2n; the first/last selector degrees n-1,
transition degree one. A conservative D_F=(2n-1)*max symbolic
degree_multiple_with_transition(1) accounts for these. The native
audit exports the actual value; periodic columns absent in WiredAir.
Then D_id=max(D_F,(c+2)n-1), and for a false fixed identity
Pr_zeta[S_zeta]<=min(1,D_id/|E|). Z(zeta)=0 rejects in native verifier,
so no extra bad-domain acceptance term. Uniform field challenges
assumed; no Fiat-Shamir or adversarial adaptive opening theorem.

The reference module rrbr_ali_polynomial.rs implements exact
coefficient states over native E8 for supplied residuals, independent
coset recomposition, quotient identity, OOD and malicious cancellation
examples, including maximal independent mask degree. This is small
coefficient-level validation; not full symbolic conversion of
WiredAir polynomials. The native accepted-proof audit evaluates the
actual folder separately. KState of the complete IOP still needs
backward extraction of full polynomials from partial MMCS oracle
vectors and agreement of OOD claims with those polynomials. In
particular, S_zeta is not yet the native terminal IOP state: prover
can supply false claimed values after zeta, and the PCS/FRI steps
must enforce consistency. Do not claim relaxed knowledge soundness
without quantified successor witnesses and extraction relation.
No operational SHA512 or security parameters changed.
