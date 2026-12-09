# Joint polynomial extraction for fixed partial oracle messages
Research only; HOLD_NO_GO. No native quantum MultiExtract theorem.
This is an independent symbolic Berlekamp-Welch derivation. Related
literature: All Polynomial Generators Preserve Distance with Mutual
Correlated Agreement, CCC 2026, DOI 10.4230/LIPIcs.CCC.2026.24.
We do not use its asymptotic constants or claim its theorem proves
this native protocol. See RRBR_TERMINAL_COVERING_RELAXED_DEGREE.md.

## Fixed prefix model
All partial oracle messages (including missing positions) are fixed
when issued. Query consistency is assumed: a missing or inconsistent
opening cannot turn into a valid path without being charged to the
persistent failure set. This is an abstract partial-message IOP
assumption, not established for an evolving compressed oracle database.
Let top length N0, K=floor(7N0/32), and B be persistent bad initial
paths. For every height, mark all fibers containing any missing
input coordinate or any pole z=x for any term. This mask is fixed
before gamma. If |B|>K both states reject. For height N, stride
s=N0/N. Remove positions whose entire fiber lies in B, e such
positions; on the remaining m=N-e points, every successful aggregate
witness has <=t=floor(K/s)-e disagreements. This follows since each
aggregate discrepancy charges its entire fiber, disjoint from the e
erased fibers. Partially covered fibers do not invalidate this upper
bound. All terms are defined on the retained positions. The native
strict aggregate degree is d=N/8, and m>=d+1+2t at this rate/radius
(including d=1). For native constant-height inputs the zero condition
must be retained separately: use zero code and count the nonzero
aggregate coordinates in B, or use RS_1 as a conservative relaxation
and still check the native zero predicate at terminal queries. This
proof uses the latter relaxation. The lab genericCurve d=0 is only
the exact t=0 special case; no special zero-code proximity claim.

Let u_j(x)=(f_j(x)-a_j)/(x-z_j) at each retained point (one term per
opening and column, including hiding codewords). U(T,x)=sum_j T^j u_j(x),
L=M-1. All values, including declared a and points z, are fixed before
gamma. The successor state requires aggregate polynomials of degree
<d at all heights with joint lifted coverage <=K.

## Generic Berlekamp-Welch dichotomy for one height
Work over F(T). Seek Q(X) degree <d+t and monic E(X) degree t
with Q(x)=E(x) U(T,x) on m distinct retained points. This is a
linear system A(T)v=b(T) with d+2t unknowns and entries degree <=L.
For any specialization with a successor polynomial P of degree <d
and <=t discrepancies, choose a monic locator of degree exactly t
(pad with arbitrary factors), Q=EP. Conversely any specialized
solution must satisfy Q=EP whenever such P exists: their difference
degree <d+t and vanishes at >=m-t>=d+t points. This holds for
every solution including degenerate locator choices.

Let r=rank A over F(T). Choose a nonzero pivot minor Delta of
order r (Delta=1 for r=0), set nonpivot variables zero, use
Cramer to solve pivot equations. All numerator polynomials and
Delta degree <=rL. If generic system inconsistent, at least one
residual A_i v_num-b_i Delta nonzero, degree <=(r+1)L; any good
specialization is a root of Delta times that residual (outside
Delta=0 rank and pivot solvability suffice for the residual to
vanish: all larger minors of A identically zero). Degree <=(2r+1)L.

If consistent, write Q_num=Delta Q, E_num=Delta E, leading
coefficient of E_num is Delta. Pseudo-divide Q_num by E_num in X:
at most d steps, multiply by Delta and subtract the top coefficient
times a shifted E_num each step. Each step increases T-degree
by at most rL. If remainder nonzero, choose one nonzero coefficient.
For any good specialization outside Delta=0 it must vanish by
the exact specialized divisibility argument above. Delta times
that coefficient has degree <=(d+2)rL.
Thus in either bad case there is an explicit nonzero certificate
with degree <= C_h=(d+2)(d+2t+1)L. This safe envelope also covers
r=0 and L=0 (nonzero constant certificate has no roots).

Otherwise Q/E is a polynomial in X of degree <d over F(T).
E has at most t roots among fixed points over F(T), so this
polynomial agrees with U on >=m-t fixed coordinates. Interpolate
from d of those fixed coordinates: coefficients in X are actually
polynomials in T of degree <=L. Consequently P(T,X)=sum_j T^j
q_j(X), each deg q_j<d, and all q_j agree with their u_j on
the SAME >=m-t positions, by equality of polynomial coefficients.
For every specialization the aggregate P(gamma,X) agrees with
U_gamma on those fixed positions; any other degree<d candidate
within t is identical since m-2t>=d. No gamma-dependent choice
of polynomial remains. This proof works for any finite field;
the rational indeterminate is not a sampled oracle value.
The small-field implementation constructs the actual certificates
via pivot minors/Cramer and pseudo-division, with exact arithmetic.

## Preserve the joint coverage across ALL heights
If any height has a nonzero certificate, choose one such height
before gamma. Any globally good challenge is a root, so at most
max_h C_h challenges. Otherwise all heights have fixed curves
as above. Let S be the union of lifted disagreement fibers of
all individual quotient components, excluding B. For each initial
path in S, select one offending height/coordinate before gamma.
Its aggregate discrepancy is a nonzero polynomial in gamma of
degree <=Lmax. Thus among g globally good challenges that path
must fail at least g-Lmax times. Each good challenge can fail
on at most K-|B| such paths. Hence
 |S|(g-Lmax)<=g(K-|B|).
If |B|+|S|>K, then g<=Lmax(K-|B|+1)<=Lmax(K+1).
Otherwise the recovered individual quotient tuple has the SAME
persistent coverage <=K, without multiplying by M or height count.
A bad-to-good gamma transition in this fixed model therefore has
probability <=min(1,max(max_h C_h,Lmax(K+1))/|F|).
No need to sum the per-height certificates: one impossible height
suffices. No use of a conjectural proximity gap.

## Inverse DEEP and fixed predecessor polynomials
Recover p_j(X)=(X-z_j)q_j(X)+a_j, degree <=d. On all shared
uncovered paths it matches the original partial column. Multiple
openings of a column agree as polynomials: they match on >=
N-floor(K/s)>d distinct points. Base-field columns are recovered
over the base field by the same common-point Frobenius argument.
Public preprocessing must match the trusted full polynomial,
not a prover choice. Each recovered raw column is the unique
degree <=d polynomial within the permitted errors/erasures,
since N-e-2t>=d+1. Thus the predecessor extractor can run ordinary
deterministic polynomial-time Berlekamp-Welch on raw partial columns
using the SAME fixed mask, validate all declared evaluations and
joint coverage. It is independent of the successor witnesses
and gamma. Alternatively decode quotient components directly
and invert as in the reference, then check raw equality.
For earlier zeta/ALI/LogUp rounds, uniqueness is also true for
the raw pre-challenge words alone at radius K: any two decoded
polynomials satisfying coverage K agree at >d points, even
if the later mask is larger. Therefore choosing the witness at
the earlier prefix is well-defined whenever a later good state
exists, PROVIDED partial messages are fixed at their issue round.
The state must include joint coverage of all relevant raw
columns and previous algebraic predicates. If a fixed partial
word cannot decode then no good successor after this gamma
transition exists except the bounded event. Adding new partial
commitments cannot repair an earlier failure of coverage or
its decoded polynomial predicate.

With full decoded polynomials and immutable earlier messages,
the previous rho, zeta, lookup and quotient lemmas apply:
evaluate the two-column main trace on original H, check actual
native AIR and LogUp constraints and recover wire bits, then
verify actual Boolean financial circuit relation. This is a
conditional algebraic bridge, NOT a proof that the six SHA512
financial circuit has been executed or that all previous states
already satisfy every formal RRBR quantifier. In particular the
earlier prefix mask must not depend on future zeta/gamma.
The fixed-mask pre-gamma analysis may charge newly discovered
poles after zeta; this cannot revive a bad predecessor. Actual
native transcript sampling, partial MMCS extraction, and
knowledge-function complexity must be instantiated separately.

## Implementation and limits
rrbr-joint-polynomial.mjs: finite-field polynomial arithmetic,
generic BW rank minors, Cramer solution, nonzero obstruction,
curve construction, ordinary BW unique decoder, partial joint
inverse DEEP, exact integer budget. Generic implementation
restricted to <=32 positions and <=24 terms; reference decoder
dense, not production-scale. Test all F17 challenges in five
fixtures, plus partial repeated-column extraction, false claim,
erasure budget. Arithmetic budgets for N0=2^26, M=512 are
illustrative envelope, not actual native ladder inventory.
Previous terminal covering budget remains 113.966 bits at
320 queries or 182.346 bits at 512, before quantum losses.
No change to native protocol, SHA512 or operational parameters.
The missing key theorem is a commitment-phase partial-message
snapshot and consistency property for MultiExtract in QROM,
not more algebra on already-fixed words. It must account for
later database growth and admissibility, offline/online
extraction errors and quantum state restoration. Full RRBR,
privacy, QROM BCS, financial proof and PQ128 remain open.
