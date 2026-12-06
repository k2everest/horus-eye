# Nonadaptive OutputIO and native LogUp knowledge-state bridge

Research only; HOLD_NO_GO. Prior PrunedMerklePaths PartialEq compile
failure fixed by comparing rows, salts and sibling_hashes explicitly.

## OutputIO (ePrint 2025/2166 revision 2026-04-28, Theorem 8.4 condition 1)

Augment the compact native proof with a vector of expected digest outputs
in the fixed canonical bottom-up frontier order (including redundant
final cap entries). Native commitments and original proof encoding
are unchanged; this is an experimental augmented relation, not a
production protocol change. Given the public cap, dimensions, queries,
rows, salts, compact siblings and auxiliary digests, native_output_io
generates every tagged input and expected output without any oracle,
database or concrete hash. Inputs depend only on supplied proof fields;
exact consumption, projection consistency and cap linkage are checked
before CheckIO. Missing/extra values are rejected. CheckIO compares
all pairs against the finite database or concrete SHA512. The same
frontier walk with a hash/table callback is the original adaptive
relation. ExtractedRow now retains only selected path records, and
Open augmented reconstructs the witness using those trapdoor records
alone, not the external database. Synthetic base and extension
regressions compare original native Open, Check, Check^D and OutputIO,
test missing/extra/altered intermediate digests.

Formal equivalence for supported power-of-two geometry: fix any
deterministic function f (or partial D, where missing entries reject).
If compact Check^f accepts, the actual sequence of outputs is the
unique auxiliary vector making OutputIO/CheckIO^f accept. Conversely,
induction on the canonical traversal shows any accepted augmented
witness supplies exactly f at each queried node and the same frontier,
so erasing the auxiliary vector gives an accepted compact proof.
For a collision-free D containing all dependencies, the inverse
walk recovers the same rows, salts and full paths, so Open augmented
reproduces the same canonical proof and digest sequence. This is a
functional equivalence of the bounded reference relations; native
tests are not an exhaustive arbitrary-encoding equivalence theorem.
For original proofs, producing the auxiliary vector requires queries
(or pre-existing extracted trapdoor). Therefore this does NOT make
the original compact Check nonadaptive, or instantiate Theorem 8.4
for the unchanged protocol. Need an augmented protocol or a reduction
that lifts an adversarial original opening to this witness and
accounts for its oracle queries/quantum state. Need admissibility,
offline/online database partition bounds and all extracted-domain
correctness on colliding D (not inferred from honest fixtures).
Native oracle index sharing remains unresolved.

## Exact LogUp implication, with all poles accounted for

Pinned p3-lookup 0.8.0 logup.rs eval_fraction, eval_accumulator and
verify_terminal_sum; bus.rs lookup_key/table_entry. WiredAir has one
additive bus with four interactions, positive 3 gate reads and negative
table count. Each key has the form (i,b), 0<=i<W, b in {0,1}; this
includes inactive and zero-weight interactions, including padding
(0,0). For a full original execution trace T satisfying Local(T),
define d_rj=alpha-beta*i_rj-b_rj and m_rj the signed multiplicity.
Native identities: U_r f_r=V_r, U_r=product_j d_rj,
V_r=sum_j m_rj product_{k!=j}d_rk, acc_0=0,
acc_(r+1)=acc_r+f_r for all nonlast r, terminal=acc_last+f_last,
and terminal=0 (one AIR). When every d_rj is nonzero, division
gives f_r=sum_j m_rj/d_rj. Telescoping yields
0=sum_r f_r=sum_{i,b} Delta_T(i,b)/(alpha-beta*i-b).
Thus native full-domain permutation and terminal constraints plus
Local imply KState_1 outside the pole event. The bridge checks the
exact cleared-denominator identities on all rows; the regression
constructs a permutation with upstream LogUpGadget::generate_permutation
and checks honest, corrupted fraction, last accumulator, terminal,
pole, and invalid-wire cases. It is not a statement that a native
proof can already recover those complete domain polynomials.

## Improved challenge transition bound

Let W be wire_count, W>=2, W<p, and s the number of nonzero
discrepancy keys. There are <=2W distinct keys even counting
zero-weight denominators. For any fixed beta, at most 2W alpha
values hit poles. For distinct keys (i,b),(j,c):
if i=j then b!=c gives no beta collision. If i!=j then
beta=(c-b)/(i-j). Since b,c are bits and 0<=i,j<W, the only
possible beta values causing any key collision lie in
{0} union {+1/k,-1/k : 1<=k<W}, a set of size <=2W-1.
This improves the previous binomial(s,2) union bound. Outside
this beta set, if W(T) invalid then the nonzero discrepancy
numerator has degree <=s-1 in alpha and is nonzero by residues
at distinct poles. Nonzero integer discrepancies do not vanish
mod p since 3*gates<p. For independent uniform alpha,beta in E,
the probability that a fixed locally valid inconsistent trace
passes the native full-domain LogUp constraints is bounded by
min(1,(2W-1+2W+s-1)/|E|) <= min(1,(6W-2)/|E|).
This is a safe union bound, including all zero-weight poles.
A tighter bound can use the actual sets of key differences.
It is a conditional false-to-true transition for the subrelation
with a fixed complete trace before challenges, arbitrary successor
permutation and terminal. No claim for biased/native transcript
challenges without a distribution argument; no proof yet that
masked LDE commitments fix/recover this full trace. Exact RRBR
full IOP, ALI rho, quotient/zeta, batching gamma, FRI knowledge,
adaptive extraction, QROM concrete SHA512 and privacy remain open.
No production parameters or release gate changed.
