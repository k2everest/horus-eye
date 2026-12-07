# Persistent terminal covering and relaxed DEEP degree
Research only. HOLD_NO_GO. No PQ128 certification.
Source: pinned Plonky3 0.8.0 fri/src/verifier.rs fold_query, open_inputs;
DEEP-FRI (ITCS 2020); prior RRBR_FRI_BACKWARD_KNOWLEDGE.md.
The weighted covering lemma below is a derivation for the restricted
fixed-oracle IOP, not a claim that a published theorem covers this
native commitment system.

## Model and exact terminal coverage
Let N0 be the largest LDE size, N_i=N0/2^i, pi_i(j)=j>>i.
At the end of DEEP batching all reduced input words B_h are fixed.
Each prover-supplied full FRI word w_i is fixed before beta_i.
Normalize domains as in the native fold (PCS coset coordinate
x=GENERATOR*s); all evaluation points distinct. We assume fixed
complete oracle words. Missing entries may be completed arbitrarily
BEFORE the relevant challenges and paths touching missing
authenticated rows flagged; a native partial-extraction theorem
is not established here. All openings consistent with those words
are assumed; adaptive inconsistent openings require separate
multi-extractability loss.

Start with v_0=B_H. Maintain B, a set of failed indices in the
INITIAL domain (not a list of per-round error counters).
At prover commitment w_i, add all j for which
v_i(pi_i(j)) != w_i(pi_i(j)).
Also mark missing input/row authentication where applicable.
The native fold uses both values of w_i in the pair, yielding
v_(i+1)=A+beta B_odd+beta^2 C when the next-height DEEP input C
exists, else omit C. At the end add all j for which
v_R(pi_R(j)) differs from final polynomial evaluation, obtaining
B_final. With complete fixed consistent oracles, every query passes
iff its initial index lies outside B_final: induct through the
actual reconstructed two-value row (the sibling belongs to the
same fixed word), then compare to final constant. With partial
oracles, only if the stated consistency and missing-row conditions
are satisfied. No assumption of independent checks across levels.
For independent uniform queries with replacement, conditional on
the whole pre-query transcript, the probability that every path
passes is (1-|B_final|/N0)^q. This is exact in the ideal IOP
model, not a quantum Fiat-Shamir statement.

## State function with shared coverage
Fix integer K<N0. The state on an incoming or committed current
word and ALL still-pending lower-height input words is good iff
there exist respective polynomials of native RS degrees (<N_i/8)
such that B union all lifted discrepancy sets has size <=K.
Each discrepancy at level i is lifted to its entire pi_i fiber.
This potential charges each initial path once, irrespective
of how many obligations fail there. B only increases.
An invalid incoming state cannot be revived by a prover committing
w_i: agreement of v_i and w_i outside the newly added failure
set implies any successor tuple is also a valid predecessor tuple.
Same reasoning for the prover's final polynomial choice.
The state is a function of the prefix and full fixed oracle words,
not of later sampled indices.

## Weighted fold transition
Fix prefix B, w_i and pending inputs before beta. Let r=2 or 3.
The folded word is G_b=A+b B_odd [+b^2 C] on N=N_(i+1)
points. Suppose g challenges have a successor tuple with coverage
<=K. Choose r distinct good challenges if possible. For every
unchanged pending input, its successor polynomial is the same
across all good branches: two candidate polynomials agree at
all positions with at least one initial path outside the union
of their failed sets, hence at >=(1-2K/N0)N_h positions.
This exceeds degree bound minus one in the regime below.
Interpolate the r folded-polynomial witnesses coefficientwise
in b. Obtain P_0,...,P_(r-1) in RS_(N/8). For any other good
challenge the interpolated folded polynomial and its witness
agree wherever a projected coordinate has some initial path
outside the r+1 failed sets. At least N-(r+1)K*N/N0 positions
agree. If (r+1)K*N/N0 < d_min=N-N/8+1, the polynomials
are identical. This proves the shared curve for all good b.

Let B' be B union the lifted disagreements of all unchanged
pending witnesses, common across good branches. Let weights
w_x count initial paths outside B' in each parent fiber.
Let S be the weighted sum over parent coordinates where some
component (A,B_odd,C) differs from its recovered polynomial.
At each such coordinate a nonzero degree <=r-1 polynomial
in b vanishes for at most r-1 challenges. Every good branch
has at most K-|B'| remaining failing initial paths. Therefore
S*(g-r+1)<=g*(K-|B'|).
Recovered predecessor polynomial is P_0(X^2)+X P_1(X^2)
of correct degree; recovered injection is P_2 if present.
Every predecessor discrepancy outside B' projects to a
component discrepancy in a parent fiber, so its total
coverage <= |B'|+S. If predecessor is bad then S>=K-|B'|+1.
Hence g<=(r-1)(K-|B'|+1)<=(r-1)(K+1).
If g<r the same upper bound is automatic. If |B'|>K no good
challenge exists. This is a quantified existence result over
all successor tuples, not a count of honest choices.

Take K=floor(7*N0/32), rate 1/8, r<=3. Then
(r+1)K*N/N0<=7N/8<d_min, uniformly for every round.
The fold escape bound is (r-1)(K+1)/|E|.
No radius inflation by the number of folds. For the exact
case K=0 this recovers the prior root bound. For the final
bad state, |B_final|>=K+1, so the query escape bound is
(1-(K+1)/N0)^q. Union bound over all verifier rounds gives
epsilon_FRI <= (K+1)*sum_i(r_i-1)/|E|
             + (1-(K+1)/N0)^q.
All comparisons for the budget can use exact rationals.
This is a conditional full-word interactive covering bound;
does not use conjectural proximity gaps or a Johnson-regime claim.
For partial words the prefix-completion/erasure consistency is
a separate obligation, and the quantum reduction must establish
the required extractability.

## Knowledge witness and algorithmic scope
With K/N0<=7/32, any good tuple's individual word disagrees
with its polynomial at <=(K/N0)N_h points (each mismatching
coordinate lifts to a whole fiber). This is inside unique
decoding radius at rate 1/8. Thus each component can be
recovered uniquely by deterministic polynomial-time RS unique
decoding on full explicit words, then check the joint coverage.
The same uniqueness applies to the predecessor. In the abstract
full-word model this defines a predecessor witness extractor
independent of the successor witness; the bad-to-good challenge
count above handles all possible successors. The JS laboratory
enumerates small-field codewords rather than implementing a
scalable decoder. Native MMCS partial oracle completion, relation
to the initial financial witness and the full relaxed RBR definition
remain open. The model does NOT guarantee every committed position
is correct; up to K initial paths can remain uncovered.

## Resolve one-degree slack at the ALI/OOD level
At height with strict native quotient degree <d, inverse DEEP
p=(X-z)q+a has degree <=d. For original execution domain n
and hiding doubled degree d=2n, admit degree <=2n for private
decoded columns, while keep trusted public preprocessing fixed.
If recovered extension-valued p matches base-field committed
values at >d distinct base-field points, coefficientwise Frobenius
fixes p: p^Frob-p has degree <=d and vanishes at those points.
Hence it is base-field valued as a polynomial. Multiple openings
of the same word recover the same p if they agree at >d common
nonpole base points. These statements also hold under adequate
common agreement; that agreement is not assumed from independent
per-column distances.

For actual symbolic maximum degree multiple m_D, including
transition selector degree, and c quotient chunks:
 D_F_relaxed=2n*m_D,
 deg Qhat<= (c-1)n+2n=(c+1)n,
 D_id_relaxed=max(2n*m_D,(c+2)n).
Old strict cap was max((2n-1)*m_D,(c+2)n-1).
ALI rho bound (m-1)/|E| and LogUp bound (6W-2)/|E| unchanged,
because they concern fixed residuals on H. OOD bound becomes
D_id_relaxed/|E|. On H, the relaxed polynomial degree does not
change the actual gate/LogUp equations, so a complete consistent
execution-domain trace still gives a valid wire witness. The
new degree caps are exported by the native audit, without
changing the verifier/prover or SHA512.
For fixed degree<=d input polynomials the DEEP residue lemma
also holds: polynomial part degree<=d-1, so clearing k distinct
poles against a candidate of degree<d gives discrepancy degree
<=d-1+k. The same gamma bound holds. No end-to-end claim:
general reverse batching proximity for arbitrary partial/multiple
input words is still needed to establish fixed decoded inputs
before zeta/gamma. Honest masking/privacy not established for
the relaxed witness relation; no modification of production masks.

## Tests and concrete regime
The independent finite field reference checks weighted coverage,
all F5 full length-four words, binary folds with persistent masks,
quadratic injected folds in the exact regime, prover monotonicity
and terminal query counting. Full rate-1/8 large-domain budget
is a conservative arithmetic scenario with N0=2^26, 23 binary
rounds, all treated as injected (r=3) for the fold error.
Native CI pending for this update; existing CI status must be
checked separately. At q=320 the terminal term alone is weaker
than 2^-128; at q=512 it passes the bare interactive 128-bit
screen but does not survive arbitrary QROM losses automatically.
Neither is a certification or production parameter change.
