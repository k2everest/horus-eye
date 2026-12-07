# Amplitude-weighted online Split reduction
Research only; HOLD_NO_GO. Shared ideal XOR random oracle, not concrete
SHA512 security. See RRBR_GLOBAL_ONLINE_SPLIT.md and
RRBR_ACTIVE_RECORD_COMPRESSION_CHECK_LIFT.md. Source framework:
Chiesa, Di, Hu, Zheng, ePrint 2025/2166, Definition 9.9 and Lemma 9.7.
The state-dependent estimates and resource dual below are our derivation.

## 1. Weight actual orthogonal blocks, not marginal probabilities

Use the plain Record reference game, before conjugation, in the telescoping
hybrid (the preceding reference states can be propagated by the actual
plain oracle gates). Split fixes the initial state, conjugates Record
exactly and commutes with Extract, ordinary gates and final accessible
effects. At slot j let psi_j be that normalized reference state.
Decompose the hash branch into orthogonal invariant blocks indexed by
query address x, D' (other database coordinates), active group set A,
and Fourier response character. For block b let p_b be its squared norm,
m_b its exceptional-set size (exact or upper bound). If A empty, m_b=0
because Split is identity. Otherwise
 m_b <= min(N, |UniqueRoots(A)|+2|D'|).
With the preceding local estimate eta(m)=sqrt(18m/N)+6m/N,
the difference at that slot satisfies
 ||delta_j||^2 <= sum_b p_b eta(m_b)^2.
Define M1_j=sum_b p_b*m_b, M2_j=sum_b p_b*m_b^2.
By Minkowski,
 ||delta_j|| <= sqrt(18 M1_j/N)+6 sqrt(M2_j)/N.
This is an amplitude-weighted bound, not a measurement of A or D'.
The quantity needed is JOINT with the current hash branch: in general
E[1_hash |A|] != Pr(hash)*E[|A|]. All statements use the reference
state before the current oracle. The same argument may use the other
reference orientation if its marginal resource guarantees are proved.

## 2. Expected support resource bounds

Let h_j and r_j be the masses of the mutually orthogonal hash and
Record branches; h_j+r_j<=1 (Extract and idle are other branches).
Let H_j=sum_{i<j}h_i, R_j=sum_{i<j}r_i.
Number operators |A| and |D| are diagonal in the basis, unchanged by
ordinary accessible operations. Record can increase |A| by at most
one on each basis transition and preserves |D|. Hash can increase
|D| by at most one, preserves |A|. These support statements imply
the corresponding operator inequalities U^dagger Count U <= Count+I
on the changed branch: for Record, fix addressed key and all other
groups, count differs by at most one, so conjugation is bounded between
that fixed count and fixed count+1; for hash, fix queried address and
other coordinates, similarly. Controls are unchanged by oracle.
Extract preserves both count operators (database-controlled copy).
Thus E|A|<=R_j and E|D|<=H_j, without dephasing.
Also |A|+|D'|<=j on support by the previous lemma.
With a>=2 roots per active key, x_j=E[1_hash |A|] obeys
 0<=x_j<=min(R_j,j*h_j).
Then
 M1_j<=2 j h_j+(a-2)x_j,
 M1_j<=(a+2j)x_j (using zero cost when A empty).
All bounds are valid even if the adversary is maximally correlated
with the current interface. No multiplication of marginal masses.
The second moment satisfies M2_j<=a*(t-1)*M1_j for t total slots.
This conservative relation can be replaced with actual second moments.

## 3. Exact dual with no trajectory measurement

For any public lambda_j in [0,1],
 x_j <= lambda_j R_j+(1-lambda_j) j h_j.
Summing the first inequality and exchanging finite sums gives
 sum M1_j <= sum_j (A_j h_j+B_j r_j)
 A_j=(a-(a-2)lambda_j)j,
 B_j=(a-2)sum_{k>j}lambda_k.
Using h_j+r_j<=1,
 sum M1_j <= sum_j max(A_j,B_j).
This dual is valid for arbitrary coherent interface choices; it does
not condition on a classical trajectory or assume disjoint roots.
Use 64 rational piecewise-constant weights near max(0,1+ln(j/t)).
This heuristic merely selects a feasible dual; the inequality holds
for ANY weights in [0,1]. The implementation sums the max of two
affine functions over each bin by exact BigInt arithmetic, including
the discrete crossover, without iterating through t slots.
If total hash mass <=H and Record mass <=R are established, further
bound sum j h_j by H(2t-H-1)/2 for integer H, sum R_j by
sum_{j<R}j+R(t-R), and sum (a+2j)x_j by
sum (a+2j)min(j,R). Take the minimum of all these bounds.
In particular zero Record mass gives exactly zero online difference.
A smaller R must be a proved budget of the reduction, not inferred
from a classical transcript length. Record-first histories with
distinct roots have linear active count and non-negligible weight;
there is no universal sublinear expectation bound merely from
reversibility or physical oracle constraints.

Let B1 bound sum M1_j, B2=a(t-1)B1 bound sum M2_j. Telescoping and
Cauchy-Schwarz give
 sqrt(kappa_online)<=sqrt(18 t B1/N)+6 sqrt(t B2)/N.
Keep the preceding hash-mass bound as an alternative and use the
smaller. The metric is |sqrt(p0)-sqrt(p1)|^2, not trace distance.
A fixed known schedule with h hash calls and r Record calls also
permits m<=ar+2j on the j-th hash call (and zero if r=0), the
previous integral/Cauchy bounds then use h rather than all slots.
Neither budget is automatically a theorem about the actual BCS
reduction's number of calls. Exact pass decisions use BigInt.

## 4. Physical-subspace refinement on the actual block

For nontrivial XOR Fourier chi let |e> be uniform on ordinary
outputs, |c> the normalized chi vector, |b> the bottom state.
They are orthonormal. Let D_chi be diagonal phase on ordinary
outputs and zero at bottom. The exact compressed query is
 Q-D_chi=|e><e|-|e><c|-|c><e|+|c><b|+|b><c|.
Let W=S_bottom S, V=W-I, supported on E (m ordinary values),
||V||<=sqrt(3). Since W commutes with D_chi, the commutator is
 V(Q-D_chi)-(Q-D_chi)V.
For block vector v, write e_v=<e|v>, c_v=<c|v>, b_v=<b|v>
as auxiliary vectors, p=||v||^2, z=||P_E v||^2, and
 ell=||e_v-c_v||^2+||b_v-e_v||^2.
Inside E the first term is bounded by sqrt(6m ell/N):
the two ordinary columns are e and c with entries magnitude
1/sqrt(N), and ||V||<=sqrt(3). The E-E term is bounded by
3 sqrt(3) m sqrt(z)/N, since ||P_E(Q-D_chi)P_E||<=3m/N.
Outside E only -Pbar QP_E Vv remains, bounded by
sqrt(18m z/N). The two outputs are orthogonal. Thus
 ||[W,Q]v||^2 <=
 (sqrt(6m ell/N)+3sqrt(3)m sqrt(z)/N)^2 +18m z/N.
Take min with eta(m)^2*p and 4p. This is valid for all v,
including nonphysical states, and retains the actual exceptional
mass and physical defect. On physical v, e_v=0, ell<=p; then
leading squared bound is (6p+18z)m/N (plus lower-order terms).
When z/p<2/3 this improves the worst leading factor 18,
approaching 6 if exceptional mass is negligible.
The ordinary compressed oracle and oracle-independent operations
preserve the physical zero-sum constraint; plain Record is
oracle-independent. BUT database-controlled Extract need not.
Example v=(|0>-|1>)/sqrt(2) with auxiliary bit initially 0:
copy a label bit that distinguishes 0 and 1. The new projection
onto |e> has squared norm 1/N, nonzero (N=4 gives 1/4).
Thus do not apply the physical-only estimate after extraction
without bounding the actual defect. Even physical vectors may
concentrate in E, so no universal improvement is claimed here.
An arbitrary-v bound with ell measured mathematically (not by
the adversary) is available above; a separate theorem on weighted
ell and z over the actual BCS reference states remains open.

## 5. Validation and scenario

Exact small-schedule dual verification, including fractional masses
with maximally correlated x_j=min(R_j,j*h_j). Numerical local
commutator tests on normalized real vectors, half constrained to
physical subspace, arbitrary three-cycle register permutations;
these validate examples, not a proof for all quantum states.
The analytic operator estimates above establish the inequalities.
The state-specific physical refinement is NOT used in the reported
conservative global budget.

For t=2^128 all slots, a=224, the new general squared-root metric
screen is 117.832156941 bits, compared to 117.0227200765.
For the hypothetical proven R<=2^20 (and H<=t), 123.830074999
bits. For fixed h=t-2^20, r=2^20 it is 124.000000000 bits.
These are upper bounds on error, not attack costs or security
certificates. The single-cap-key example a=8 is hypothetical, not
a valid reduction of the actual BCS Record key space yet.
No choice of weights resolves the strict target automatically.
Need instantiate the actual interface schedule, bound the
weighted defect/exceptional mass under Extract, and complete
offline multi-extraction and BCS composition. Previous
Check-lift CI must be assessed separately. SHA512 and production
parameters unchanged; PQ128 remains unproved.
