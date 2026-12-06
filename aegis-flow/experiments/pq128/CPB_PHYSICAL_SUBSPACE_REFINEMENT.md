# Physical-subspace refinement of the global CPB collision recurrence
Research theorem refinement candidate; HOLD_NO_GO. Independent review of
the whole sector argument remains necessary. No concrete SHA512 theorem.

## 1. Physical constraint, before any database projection
Use the same ideal compressed standard oracle and all assumptions as
CPB_PATH_SECTOR_REFINEMENT.md and GLOBAL_CPB_QUADRATIC_INTERFERENCE.md.
References: Zhandry, How to Record Quantum Queries (CRYPTO 2019);
Don, Fehr, Majenz, Schaffner, arXiv:2103.03085v2, Sec. 2.2.
The following refinement is our derivation, not a theorem attributed
to those works.

At each oracle coordinate, the ordinary purified table lives in
span{|y>: y in Y}; an extra |bottom> is added for compression.
F exchanges |bottom> and |u>=N^(-1/2) sum_y |y>, fixing their
orthogonal complement. Thus F(span Y)=|u>^perp. The compressed
state lies in the tensor product of these physical subspaces at ALL
coordinates. Oracle-independent adversarial gates on accessible
registers, and measurements there (including adaptive classical
choices), preserve that constraint. Each compressed query F V F
also preserves it. No measurement/projection on hidden database
is applied during the initial collision recurrence.

Condition on query address x, the other database basis coordinates,
and response Fourier character k. The conditional amplitudes v_bottom,
v_y may be vectors in arbitrary auxiliary space; they obey sum_y v_y=0.
This follows by contraction against |u> at x, not by assuming
independence. The actual state is a direct sum over these blocks.

## 2. Improved initial collision increment
For nonzero Fourier k let chi(y)=(-1)^(k dot y). Its sum is zero.
The standard compressed query has Q_y,bottom=chi(y)/sqrt(N) and
Q_yz=chi(y) delta_yz+(1-chi(y)-chi(z))/N for y,z in Y.
On the PHYSICAL unprojected state, exactly

 (Qv)_y=chi(y) v_y + chi(y) v_bottom/sqrt(N)
                       - (sum_z chi(z)v_z)/N.

Let S be the set of existing outputs in the other database entries.
If those entries are collision-free, the local collision sector is
precisely y in S (bottom excluded), |S|=m<=j after j queries.
Define w=N^(-1/2) sum_z chi(z)v_z. The linear map
v -> (v_bottom,w) is a contraction since these are orthogonal
unit vectors in local coordinate space. The remainder restricted
to S, after subtracting chi(y)v_y, is
   r_y=(chi(y) v_bottom - w)/sqrt(N).
Its squared norm is <=(2m/N)(||v_bottom||^2+||w||^2)
<= (2m/N)||v||^2. In fact the 2-column Gram matrix has
largest eigenvalue (m+|sum_S chi|)/N, at most 2m/N.
A monochromatic S attains the latter on the physical subspace
using v proportional to chi and the corresponding bottom amplitude.
This is not a claim that a saturating global state is reachable
with a given query count.

If the other entries already contain a collision, the entire
local block is bad; retain Qv exactly as the old-bad contribution.
For k=0 the query is identity, so take remainder zero.
Across orthogonal blocks, the old-bad contribution has norm exactly
||P_col psi|| (diagonal chi on S, full unitary in already-bad blocks).
The sum of squared remainder norms is <=2j/N for a normalized
state, by orthogonality and total block weight <=1. Triangle
inequality gives
 ||P_col psi_(j+1)|| <= ||P_col psi_j|| + sqrt(2j/N).
IMPORTANT: we do NOT apply the zero-sum constraint to P_good psi
or to projected trajectories; projections generally violate it.
The decomposition is a comparison on the actual unprojected state.

Starting with empty database, beta <= sqrt(2/N) sum_(j<q0) sqrt(j)
<= (2sqrt(2)/3) q0^(3/2)/sqrt(N).
This is a global initial collision bound, allowing adaptive cap choice.
Classical live checks are included in the actual physical evolution;
the consistency projection K is applied only after the bound,
and commutes with the collision projector. No oracle-dependent advice.

## 3. Compose with prior path-specific sector lemma
Keep prior continuation leakage eta<=sqrt(6d/N) since projected
states need not be physical. Also retain K consistency residual
4 sqrt(2d/N) and the sector probability argument. For q=q0+q1,
a=q0/q, delta=sqrt(d/q), s=sqrt(q^3/N), we have
 beta <= (2sqrt(2)/3) a^(3/2)s, t=q1 eta <= sqrt(6)delta(1-a)s.
The normalized bound beta^2+6 beta t+3t^2 is
 (8/9)a^3 + 8sqrt(3)delta a^(3/2)(1-a)
          +18delta^2(1-a)^2.
For 0<=a<=1,
 3a^(3/2)<=1+a+a^2 (AM-GM first bounds 3a),
 (1-a)^2<=1-a^3, and 8sqrt(3)<14.
For q>=64d, delta<=1/8 and
 14delta/3+18delta^2 <= 7/12+9/32 = 83/96 < 8/9.
Thus the normalized bound is <=8/9.
Retain the earlier 144/25 fallback for q<64d.
Under inherited correctness/sector assumptions the candidate is
 Adv <= min(1,(8/9)q^3/N +4 sqrt(2d/N)), q>=64d.
No uniform elimination of the consistency term is claimed.

## 4. Absorb residual and exact security interpretation
If q^3>=36 sqrt(2dN), equivalently q^6>=2592 dN, then
4 sqrt(2d/N) <= (1/9)q^3/N, yielding Adv <= q^3/N.
Implementation rounds the residual numerator upward and checks
q^3>=9*4*ceil(sqrt(2dN)).
For the strict screen Q=2^128 is ADVERSARY queries, not total q.
The budget uses q=Q+2C_U+4 (including extractor and padding);
the unit-coefficient absorbed bound alone cannot pass this screen
when q>Q. Use the sharper 8/9 plus residual directly, via exact
integer arithmetic. The extrapolated H=27 envelope with d=49
passes the single-invocation ideal numerical screen, with limited
margin. Two invocations via union bound do not pass at that budget.
The envelope is not a full-size implementation/benchmark.
The reported log is display only; all pass decisions use BigInt.
No full PCS multiplicity or outer reduction budget established.

## 5. Validation and remaining obligations
Exact small-dimensional integer tests check the physical FVF identity,
zero-sum preservation, leakage inequality and saturation examples,
and explicitly show that coordinate projections can break zero-sum.
These validate algebra, not quantum adversarial reachability or the
full CPB theorem. The argument remains conditional on the earlier
sector proof, coherent extractor correctness on the accepted
relation, appropriate oracle replacement, immutable cap/target,
and final measurement assumptions. Complete native acceptance
equivalence (including extension-MMCS), scaling, independent proof
review, concrete SHA512 collapsing, full PCS extraction multiplicity,
RBR knowledge, Fiat-Shamir QROM and the full financial proof remain
open. No digest length, production parameter, or release gate changed.
