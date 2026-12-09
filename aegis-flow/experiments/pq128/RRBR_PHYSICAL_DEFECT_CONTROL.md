# Physical defect control and plain-Record local improvement
Research only; HOLD_NO_GO. Shared ideal XOR random oracle. No
concrete SHA512, full BCS, privacy or PQ128 claim.
This is our derivation extending RRBR_AMPLITUDE_WEIGHTED_ONLINE.md.
Reference framework: Chiesa, Di, Hu, Zheng, ePrint 2025/2166,
Definition 9.9 and Lemma 9.7.

## 1. Global physical defect, including Extract

On the finite address universe of a bounded oracle experiment let
P_x=I-|e_x><e_x|, where e_x is the normalized uniform ordinary
output state at coordinate x, orthogonal to bottom. Define
P=product_x P_x. The ordinary compressed oracle preserves P;
all accessible operations and plain Record commute with P.
P_x preserves bottom versus ordinary occupancy, hence P commutes
with database size and its support truncation. No projection is
inserted into the actual experiment.

At an Extract call let U be the reversible XOR copy of the
deterministic MMCS extraction label into an arbitrary target.
Fix the selected key and all database entries D' other than x.
By the earlier native insertion stability lemma, U_y=U_bottom
unless y belongs to an exceptional ordinary set E_x of size
m_x<=a+2|D'|, where a bounds the roots in the selected key.
This includes the entire output and trapdoor. U_bottom is
independent of x's local value (but controlled by the rest),
and commutes with P_x. For a vector v satisfying P_x v=v,
subtract U_bottom inside the projection onto e_x. Then

 ||(I-P_x) U v||^2 <=
 4 m_x/N * ||Pi_E_x v||^2

by Cauchy-Schwarz over E_x and ||U_y-U_bottom||<=2.
The statement holds with arbitrary entangled auxiliary target
and coherent control key, by orthogonal block decomposition.
No assumption of a fresh zero target is made.

For v globally physical and supported on |D|<=h, sum over x.
The projections P_x commute and I-P<=sum_x(I-P_x).
Every E_x is ordinary-only, so sum_x ||Pi_E_x v||^2
<= <v|Count_D|v> <= h||v||^2. This argument does not
enumerate all addresses and does not assume independent local
defects. Thus

 ||(I-P) U P v|| <= 2 sqrt(h(a+2h)/N) ||P v||.

For a general state psi decompose it into P psi and (I-P)psi.
The latter contributes at most its existing norm by unitarity.
At slot j, if e_j is the mass of the Extract interface,
h_j a deterministic upper bound on database size on support,
and delta_j=||(I-P)psi_j||, then

 delta_(j+1) <= delta_j
     + 2 sqrt(h_j(a+2h_j)/N) sqrt(e_j).

The other interface branches preserve P, and P commutes with
interface controls. Triangle inequality suffices even when the
branches interfere in later accessible operations. With at most
h hash calls on support and e Extract slots, this yields
 delta_final^2 <= min(1,4 e^2 h(a+2h)/N).
For coherent choices over t slots with total Extract mass E,
replace e by sqrt(t E), not E itself. This is a bound in the
plain Record reference game, not after conjugation by Split.
If initial oracle is empty physical delta_0=0; otherwise add
its initial amplitude. For h=2^128, a=224, e=2^20,
the defect squared upper bound is about 2^-213; for unrestricted
e=2^128 it is trivial. Small e requires a proved schedule,
not a guess from one transcript. No claim that the bound is
tight or that a global small defect proves online security.

## 2. Exceptional mass obstruction in an actually reachable state

The hoped-for general small z/p claim is false. Make one
ordinary hash query at x with clean response and obtain y
(classically or retain y coherently). The conditional compressed
database state at x is F|y>=|y>-|e>/sqrt(N)+|bottom>/sqrt(N).
It is exactly physical. Activate a plain Record key whose
depth-zero cap is y, and next query the same address x.
For a canonical leaf input, insertion y defines the previously
missing leaf at bottom, hence y is in the exceptional set.
Consequently z/p >= (1-1/N)^2. One can keep the classical y
as an orthogonal control without measuring the database.
This is an allowed instance of the supported bounded MMCS
geometry and shared oracle, not a full financial attack.
It also refutes a universal bound on weighted Z/M1 that tends
to zero just because N is large. For larger depths, a similar
obstruction uses known descendant records; the depth-zero
example suffices for the general key space. Restricting to
actual BCS keys would need a separate admissibility argument.

## 3. Unconditional improvement on the plain Record reference

There IS a valid uniform gain without assuming small z or
physical defect. In the plain reference game only the plain
hidden register R_c of each group can be occupied; all
label-indexed registers remain zero. Hash, Extract and
accessible operations preserve this subspace. Ordinary Record
only touches the selected plain register. This remains true
with superpositions and arbitrary entanglement.

Use the same telescoping orientation as the prior amplitude
lemma, comparing S psi_plain with the extracted reference.
The local error norm equals ||[W,Q]v|| with W=S_bottom S
and v the un-conjugated plain reference block vector. Indeed
S_bottom commutes with Q, so [S,Q]=S_bottom[W,Q].
For fixed active set and database coordinate y, W_y either
preserves all occupied plain slots (same labels), or moves at
least one occupied plain slot to an indexed slot. In the latter
case its image of the fixed-active-set plain subspace is
orthogonal to that subspace. Hence ||(W_y-I)v||<=sqrt(2)||v||
on the plain subspace, not the full-space sqrt(3). The bound
holds for entangled register contents, since active group means
orthogonal to the designated empty basis state, and disjoint
slot patterns are orthogonal. Do NOT claim sqrt(2) on arbitrary
conjugated/extracted reference states.

Let E be the local exceptional set and V=W-I (zero outside E).
Off-diagonal blocks of [W,Q] on a plain input are
 V_E Q_E,Ebar v_Ebar and -Q_Ebar,E V_E v_E.
Q acts on database only and preserves plain slots. Each has
norm <= sqrt(12m/N) times its input norm, by the previous
||Q_E,Ebar||<=sqrt(6m/N). Outputs occupy orthogonal sectors.
For the diagonal E-E block use W^dagger Q W-Q instead
(equivalent norm and same support), the phase diagonal
commutes and the remainder contributes <=6m/N times input norm.
Thus on the plain reference:
 ||[W,Q]v|| <= (sqrt(12m/N)+6m/N)||v||.
All other prior amplitude-moment arguments remain valid.
Replace 18 by 12 in BOTH budget alternatives, keep the
same exact dual and second moment. This gives a rigorous
gain log2(18/12) in leading squared constant, without the
unproved small-defect/mass assumption. It is still a
component bound for the ideal Record games.

The state-dependent refinement likewise improves:
 e_v,c_v,b_v as in the prior document,
 ell=||e_v-c_v||^2+||b_v-e_v||^2, z=||Pi_E v||^2.
 ||[W,Q]v||^2 <=
 (sqrt(4m ell/N)+3sqrt(2)m sqrt(z)/N)^2+12m z/N.
Proof: V on plain inputs has norm <=sqrt(2); in the
inside-E first term Q-D_chi maps plain to plain, and its
two ordinary columns have entries 1/sqrt(N). The second
inside-E term is bounded by ||Q_EE-D_chi|| ||Vv||,
and the outside term by the previous cross-sector bound.
For physical v, ell<=p. For arbitrary v, with d_v=||e_v||^2,
 ell <= (sqrt(p)+sqrt(2d_v))^2.
Define weighted D=sum_b m_b d_b, Z=sum_b m_b z_b, and
M1=sum_b m_b p_b. Then one slot has error norm at most
 sqrt( [4(sqrt(M1)+sqrt(2D))^2+12Z]/N )
     +3sqrt(2)/N sqrt(sum_b m_b^2 z_b).
Take min with the unconditional plain bound and 2 sqrt(hash mass).
D<=m_max delta_j^2: the query address is a control block and
local uniform projector annihilates the global physical subspace.
The defect theorem controls D, but Z can be large as shown
above. Small physical defect alone does not justify leading
constant 4 or 6. No improvement beyond 12 is included in
the conservative reported budget.

## 4. Tests and numerical implications

Exact BigInt defect budgets and updated amplitude moments.
Numerical real-vector tests on plain slots (including physical
and concentrated vectors), plus local leakage inequality checks.
These are finite examples; the operator argument is analytic.
For t=2^128, a=224, general plain-reference bound is
118.417119441 bits of the squared-root metric.
This replaces 117.832156941, not Snapshot or CPB numbers.
A further general gain needs a different argument controlling
the relevant weighted commutator rather than assuming the
exceptional set has negligible mass. The known-output example
suggests separating query branches that revisit already defined
preimages from genuinely new entries, while tracking coherence.
Need also audit actual BCS Record/Extract schedule, offline
extraction, and composition. Previous five workflows passed.
New CI pending. No production changes and SHA512 preserved.
