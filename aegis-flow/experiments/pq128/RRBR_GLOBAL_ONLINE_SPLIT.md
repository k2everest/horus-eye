# Global online indistinguishability for shared-oracle MMCS Split
Research only; HOLD_NO_GO. This is a direct shared-database adaptation
of the Record game, not a complete instantiation of BCS Theorem 11.3.

Source: Chiesa, Di, Hu, Zheng, ePrint 2025/2166, PDF at
https://opencryptology.org/2025/2166/versions/20260428T172000Z.pdf
(cover dated March 2, 2026), Definition 7.2, Definition 9.9,
Lemmas 9.7, 9.10--9.14, Lemma 5.7. PDF pages indexed 48--49,
64--69. Their metric is squared difference of square roots of
event probabilities. Their general local bound uses 80 times
partition instability. The following improved local norm and
shared-oracle bookkeeping are our derivation.

## Shared-database model and exact identities
Assume ideal XOR random function on injectively encoded tagged inputs,
one compressed D, initially empty, and finite verifier-owned MMCS
shapes. Use deterministic bounded native MultiExtract from the previous
commit, including its complete canonical output/trapdoor label and
undefined rows. No oracle-dependent advice. Extend the extractor
totally on supported input keys, with fixed failure label on malformed
keys. Keys include index, geometry and tuple of caps, or the allowed
prefix of them. The mathematical oracle U_M copies its deterministic
label into a target by XOR. No assertion of scalable native quantum
circuit or full admissible extractor implementation.

For each Record key c, introduce the plain hidden register R_c and
one equal-sized hidden register R_(c,l) for each possible extractor
label l. Define S(D)=product_c SWAP(R_c,R_(c,M(c,D))).
Swaps for distinct c are disjoint; S^2=I, including on superpositions
of D. All record registers initially empty, so S fixes initial state.
For arbitrary unitary U on accessible Y and one selected record,
S Record(U) S = Record(M,U), exactly. S commutes with U_M because
both are controlled by unchanged D and U_M acts on accessible target
registers, not records. S commutes with operations on adversary-only
registers and any final accessible effect. Thus the two Record games
differ after global conjugation only at standard compressed-oracle
queries; no hybrid cost per Record key or per Extract operation.

The active-key projector is diagonal in the hidden Record basis,
with c active if at least one register in its group is nonempty.
S and standard oracle Q preserve the exact active set, even on
superpositions. A Record call can activate at most one new group;
U_M cannot activate any. At slot j (zero-indexed) every basis record
has at most j active keys and D at most j entries. Conjugation uses
the same support. Each active key may itself contain multiple caps.
We must bound TOTAL roots across active keys in a basis block,
NOT merely the 28 caps of one classical transcript.

## Exact local Split geometry and improved norm
Fix x, other database entries D', active key set A and Fourier
response character chi. These are orthogonal control blocks of
the local commutator; active sets are preserved. Let R_A count cap
roots in all active keys. By prior insertion lemma, whenever y
is outside S_A=roots(A) union all native node halves of D', the
label tuple equals that for bottom. Hence S_y=S_bottom on that
block outside an exceptional set E of m<=min(N,R_A+2|D'|)
nonbottom coordinates, N=2^512. The same holds on colliding
databases; no collision-free assumption. Invalid keys with fixed
failure label add no instability. For each y, S_bottom S_y is a
product of disjoint cycles of order 3 or identity: each factor
is the product of two transpositions sharing the plain register.
Thus (S_bottom S_y)^3=I, and because it is unitary,
||S_y-S_bottom||<=sqrt(3). This holds for arbitrary contents
of the hidden registers, not just single excitation.

Use previous exact compressed local Q=F V_chi F, with trivial
character giving identity. Let P project onto E and Pbar onto
its complement (including bottom). The relative conjugation
W=S_bottom S is identity outside E, and on E
||W-I||<=sqrt(3). Since S_bottom is independent of the local
database value, it commutes with Q, so
||SQS-Q||=||W^dagger Q W-Q||.
The off-diagonal difference has norm <=sqrt(3)||P Q Pbar||
because it is a self-adjoint off-diagonal matrix and W=I on Pbar.
Previous local block computation gives ||P Q Pbar||<=sqrt(6m/N):
on nonbottom E, Q_EE=D_chi+H, entries
H_yz=(1-chi(y)-chi(z))/N, and
I-Q_EE^2=diag(2J_plus,6J_minus)/N-H^2.
The diagonal part D_chi commutes with W. The remaining E-E
difference has norm <=2||H||<=6m/N, by the row-sum norm bound
for real symmetric H with absolute entries <=3/N. The complement
block cancels exactly. Therefore

 eta(m) = sqrt(18m/N)+6m/N
 ||SQS-Q|| <= min(2,eta(m)).

All inequalities are on full Hilbert space, including nonphysical
projected states. Do not reuse physical zero-sum 8/9 bound.
The same upper bound holds after projecting onto truncated
database/record sizes on input and output. Q may change D size,
but in a local block D' size is bounded on the supported input.
No dependence on number of Split factors apart from union of
roots. In comparison using general Theorem 5.4 gives sqrt(80m/N).
Our bound improves the leading squared local factor 80 to 18.
It does not imply unit leading cubic constant.

## Global hybrid, fixed schedule and general superposition
Let psi0 and psi1 be pure joint final states in the two games,
with all discarded registers retained. Compare S psi0 with psi1.
By exact conjugation above, ordinary gates, Record and Extract
contribute zero. For a fixed schedule of q hash queries and
uniform bound R on total active roots at every query, triangle
inequality over actual intermediates yields
 ||S psi0-psi1|| <= sum_(j=0)^(q-1) eta(R+2j).
A final accessible event projector (or square root of POVM
effect) commutes with S; reverse triangle inequality for its
applied states gives
 |sqrt(p0)-sqrt(p1)|^2 <= min(1,(sum eta)^2).
With S1=q(R+q-1),
 sum eta <= min(sqrt(18q S1/N),
                 sqrt(2(R+2q)^3/N)) +6S1/N
for q>=1; q=0 gives zero. The second estimate integrates the
monotone square root term, dropping the nonnegative R^(3/2).
At q>>R, q/N negligible, leading cubic factor <=16.
This is a conditional fixed-hash-schedule / bounded active-root
case, not the unrestricted game in Lemma 9.7.

General adversary may coherently choose which query interface
to use at each of t slots. Let p_j be the squared norm in the
standard hash branch of the compared reference state, with
sum p_j<=w (total hash mass). Difference norm at slot j is
<=eta(m_j)*sqrt(p_j), since the other controlled branches
conjugate exactly. If each key carries at most a roots, at
slot j, m_j<=(a+2)j. Orthogonal active-key blocks justify the
max, not a measurement of the active set. By Cauchy-Schwarz,
 sum eta(m_j)*sqrt(p_j)
 <= sqrt(18w S1/N)+6 sqrt(w S2)/N,
 S1=(a+2)t(t-1)/2,
 S2=(a+2)^2 t(t-1)(2t-1)/6.
Square and cap by one for the online metric. This proof uses
the SAME D for every tag, including transcript queries; no
independent-index assumption. Hash queries not used for MMCS
still count because they may change the global database.
For t>>1, w=t and t/N negligible, leading cubic coefficient
9(a+2). For a=224 this is 2034, not 16. Root envelope 224
is only a geometry scenario of 28 caps with 8 roots each;
actual admissible-key space and BCS query schedule not audited.
Even if a transcript has 28 caps, many distinct keys can be
active under superposition Record. It is invalid to use the
fixed R=224 result for that unrestricted game.

## Numerical and operational consequences
At q=2^128, N=2^512, R=224 the fixed-schedule online squared
root error is <= about 2^-124 (leading 16). With t=w=2^128,
a=224, unrestricted bound is about 2^-117.0. These upper
bounds fail strict 2^-128 screen; not an attack or lower bound.
For rare event with ideal probability p1, p0 <=
(sqrt(p1)+sqrt(kappa_online))^2; cannot directly add kappa
to an ordinary distinguishing advantage. For arbitrary events
absolute probability difference <=min(1,2 sqrt(kappa_online)).
The full reduction has other online/root losses and resources.
The 8/9 CPB bound is a DIFFERENT experiment; do not combine
it as if it proved this online metric. Prior snapshot mismatch
bound is also not this game.

## Remaining formal gaps
The shared-oracle online Record component is established under
the stated ideal compressed model and deterministic extraction
function. This is NOT an equivalence between a real native
Fiat-Shamir execution and a protocol with actual snapshots
measured at commitment time. Need embed the full BCS recording
and state-restoration interfaces in the shared oracle, prove
admissibility for all supported keys and prefix compatibility,
and close oracle commutativity/offline extraction/CheckIO
lifting. In particular original compact Check is adaptive;
the auxiliary-digest construction only shows functional
equivalence on accepted classical openings. It needs an
explicit coherent lifting reduction with query counts, malformed
acceptance and preservation of proof/transcript semantics.
No proof of concrete SHA512, full RRBR composition, privacy,
or actual PQ128. No native operational parameter changed.

Tests: exact finite permutation checks of global Split,
relative cube identity, Record conjugation for basis-controlled
CNOT, and commutator support using integer scaled FVF entries.
These validate finite instances and the algebraic structure;
the operator norm inequality above is analytic, not inferred
from basis tests. BigInt budgets use upward rounded square
roots; logs only for presentation. Full BCS resources pending.
