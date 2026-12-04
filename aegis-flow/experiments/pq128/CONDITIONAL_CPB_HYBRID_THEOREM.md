# Conditional collapse-position binding via coherent native path extraction

Status: theorem for a restricted accepted-opening relation under explicit
hash assumptions. HOLD_NO_GO. Not a concrete SHA-512 security claim.

## 1. Relation, quantifiers, and assumptions

Fix the verifier-owned binary MMCS geometry (power-of-two matrix heights,
matrix order and widths, cap height), a classical cap C, target matrix
coordinate j and a fixed query count. The input register Z contains the
padded canonical Postcard opening bytes, logical length and ordered global
queries. Query indices and the number of compact siblings may be in
superposition. The auxiliary register E can be arbitrary and entangled
with Z. The adversary may choose C and j classically. The relevant
accepted subspace consists of basis strings on which the byte-cap oracle
accepts and the target coordinate is queried. Reject/absent branches abort
identically in both experiments. There is no renormalized postselection in
the reduction. An adversary producing the accepted subspace with
probability one is the promised special case.

A1. The implemented reversible extractor on this restricted relation is
a clean, exact XOR oracle for the raw salted target group and all ordered
node preimages on its fixed dependency path. In particular, no query
representative, cursor, or parser scratch is left entangled. This is
a correctness premise to be justified for all accepted strings, not
merely for honest test vectors. The current bounded implementation uses
canonical Postcard, fixed query count, binary power-of-two dimensions;
full upstream acceptance equivalence, scalable circuit size and
ExtensionMmcs are separate obligations.

A2. For every actual fixed-length domain-separated SHA-512 function
h_i, the following collapsing experiment has advantage at most eps_i(T_i)
for two-stage quantum adversaries of circuit size at most T_i with
arbitrary auxiliary quantum information. The first stage supplies a
register X and auxiliary state. The challenger computes h_i(X) in Y and
measures Y. It either measures X in the computational basis (and discards
the outcome) or leaves X unmeasured. The second stage receives X,Y and
auxiliary state and distinguishes the two cases. If using a formulation
requiring a classical digest as a first-stage output, provide the
already fixed digest, perform the corresponding validity check, and
abort on failure in both cases. Here all h_i are public deterministic
functions. This is a computational collapsing assumption, not
collision resistance, not statistical indistinguishability, and not
a proved property of concrete SHA-512. The domain and message length
are fixed for each call: NODE tag + two 64-byte digests or LEAF tag +
the full fixed-height group of raw Montgomery u32 values packed in
little-endian u64 words (zero high half-word if odd).

A3. The reductions can execute the extractor and its inverse, the
acceptance test, prior dephasings and adversary's final distinguisher
within the declared resource bounds. For each fixed geometry the
current circuit is finite; for asymptotic claims a uniform polynomial
construction and explicit bounds must be provided. No QROM advantage
or query cost is inferred from the gate counts.

## 2. Fixed dependency labels

Let d be the number of hash invocations on the path from the selected
cap digest to the fixed target raw group. Order labels P_1,...,P_d
top-down. Node labels are ordered left/right digest pairs, including
mixed-height injection pairs. A merge follows the public child bit;
an injection above the target follows child 0, while the target's
own injection follows child 1. The final leaf label is the exact
fixed-length salted group serialization, which determines the
target row A(Z). This remains true when other queries and their
representatives vary. The cap slot is fixed by the public coordinate.
For every accepted Z:

  h_1(P_1(Z)) = C[capIndex]
  h_i(P_i(Z)) = child_i(P_{i-1}(Z)), i>1.

The child selection is public and deterministic. Each previous label
therefore determines the next hash output. The fixed leaf encoding
is injective on the allowed group elements and salt layout. If the
target is at the cap with no compression on its path, the leaf hash
is the single label. The plan compiler enumerates these labels in
reverse of the extractor's ascending path order; the raw group
label is appended last.

## 3. Experiments and adjacent hybrid reduction

For a classical function f of Z define D_f as nonselective
computational-basis measurement of its value, implemented by clean
compute, measurement of the output only, and inverse computation
(discard measurement record). On basis matrix elements
|z><z'| tensor E it multiplies by [f(z)=f(z')]. This definition
preserves arbitrary entanglement with E except the specified
dephasing. It never measures Z, query indices, or the selected slot.

Define H_0=rho, H_i=D_{P_i}...D_{P_1}(rho). Also define
J_0=D_A(rho), J_i=D_{P_i}...D_{P_1}D_A(rho).
All experiments first perform the identical acceptance/target-present
check, and compare probabilities including abort, not conditional
on a potentially rare branch.

Fix an adjacent pair H_{i-1},H_i (or J_{i-1},J_i).
Construct the two-stage hash collapsing adversary:
* Prepare the original state, run the common acceptance check and
  apply the preceding dephasings. In the J chain, also apply D_A.
  Previous measured label values may be retained as classical
  records, and unused records are discarded at the end.
* Coherently compute P_i(Z) into fresh X using the exact extractor
  (compute all outputs, copy only the required label, uncompute
  everything else). On the live branch the value h_i(X) is
  already determined by the classical cap or the previous measured
  label. Thus measuring Y=h_i(X) does not cause additional dephasing
  within that branch. Importantly, no need to condition the entire
  experiment on a particular digest or sample a rare branch.
* Give X to the collapsing challenger, retaining Z,E and the prior
  records as auxiliary information. The no-measure branch followed
  by inverse label computation returns H_{i-1} (respectively
  J_{i-1}); the measure branch returns H_i (respectively J_i).
  The returned Y and previous classical records are discarded
  before the original distinguisher runs. Identical abort branches
  can be simulated with dummy hash inputs and their outcomes ignored.
  No copying of an unknown quantum state is required: CNOT copies
  only computational-basis labels coherently.

This construction shows each adjacent difference in output
probability is bounded by eps_i(T_i), provided A1-A3 hold.
The same reduction works when A is already dephased: its register
is just additional auxiliary information. The reduction never
requires the entire classical query set to be measured.

## 4. Closure and conditional theorem

The combined path label P=(P_1,...,P_d) determines A. All label
dephasings commute and D_P D_A=D_P, by equality of labels on matrix
elements. Hence H_d=J_d exactly, including auxiliary systems.
The triangle inequality gives, for every efficient distinguisher,

  Adv_CPB <= min(1, sum_i eps_i(T_i) + sum_i eps_i(T'_i)).

With a common size bound for the two reductions per label this is

  Adv_CPB <= min(1, 2 sum_i eps_i(T_i)).

This is a conditional computational indistinguishability theorem
for the specified accepted-opening relation. It is not an
unconditional statement that measuring preimages has no observable
effect. A malicious pair of distinct valid preimages could exhibit
coherence whose detection is computationally hard under A2.

The implementation checks the public path ordering, resource-loss
bookkeeping and exact dephasing partition identity. Finite classical
tests validate these algebraic identities, not the computational
assumptions. No claim of proof of the hash collapsing property.

## 5. Native and PQ128 gaps

The paper's Definition 4.1 fixes query-set size and quantifies over
auxiliary quantum states. Our bounded relation is a candidate
instantiation, but its ordered/padded encoding and duplicate policy
must be related to the actual VC definition and full native
acceptance. Variable sibling count is covered by the fixed gate
schedule, not arbitrary matrix shape or query count. The concrete
hash resource assumption is open, as are scalable extraction,
extension-MMCS, actual full PCS use, and accepted-encoding coverage.
No RBR knowledge extractor for the complete WiredAir+LogUp+FRI,
noninteractive Fiat-Shamir QROM reduction, global privacy bound,
or full financial six-SHA512 proving claim follows from this lemma.
No production changes or parameter weakening.

Reference: Chiesa, Dall'Agnol, Di, Guan, Spooner, Quantum Rewinding
for IOP-Based Succinct Arguments, TCC 2025, Definition 4.1.
https://eprint.iacr.org/2025/947
