# Native CPB inventory and fixed-tuple composition toward RBR knowledge
Research only; HOLD_NO_GO. No full RBR knowledge or Fiat-Shamir proof.

## Native source audit
Pinned Plonky3 v0.8.0 batch-stark/src/verifier/mod.rs
commitments_with_opening_points emits random (ZK), main, quotient,
public preprocessed, permutation (LogUp) in this order for WiredAir.
HidingFriPcs appends random-codeword openings to the same claims,
not additional commitments. fri/src/verifier.rs open_inputs verifies
one multi-opening per input cap; verify_fri verifies one multi-opening
per fold cap. Binary fold indices shift by one. Several matrices and
OOD points in a batch do not multiply cap count. The trusted public
preprocessing cap is separately reproduced; do not charge it as a
malicious oracle round without a reason.

The Rust accepted-proof typed replay now exports every actual input
height and fold height, sampled row slots, distinct projected rows,
public flag and native batch count. This is an audit diagnostic,
not an adversarial extraction trace. Native CI must verify the new
code. For H=26 and final log domain 3, there are 23 binary folds,
5 input caps, 28 multiproofs, 27 nonpublic caps, and 8960 row slots
at 320 queries (14336 for the unintegrated 512-query candidate).
These are public geometry examples, not an executed financial proof.

The native audit also counts the distinct leaf hashes and internal
hashes needed to check each batch, using the actual cap size and
sampled positions. At a level containing k occupied children and p
occupied parents, the pruned opening supplies exactly 2p - k boundary
digests. The audit compares their total with the deserialized proof.
A matrix-height injection adds one leaf hash and one compression per
affected parent. The same-height WiredAir profile has no such
injections. Its JavaScript audit independently computes the counts
from the observed indices. Each operation contributes two modeled
oracle calls in a clean CheckIO lift, one forward and one in reverse.

The counts aggregate over all input and FRI batches in the accepted
receipt under audit. They provide the cost of the terminal CheckIO
schedule in that reference model. They do not establish its quantum
equivalence or count adaptive extraction or restoration calls. The
audit reports those costs as unknown.

For a same-height batch with log height h, effective log cap
height c, and q query slots, at most min(q, 2^ell) nodes are
occupied at level ell. The leaf level is included. A single
terminal lift therefore uses at most
`2 * sum_{ell=c}^h min(q, 2^ell)` oracle calls in this model.
Summing the batches gives **57,536** calls for the E8 smoke
geometry and **179,616** for the proposed 26-bit E8 financial
geometry, both with 320 query slots. The bound holds for any
indices, including repeats and adaptively chosen positions.
The tests attain both ceilings with evenly distributed indices.
The financial count is a geometry projection while its proof
remains pending.

A QROM reduction using the lift still has to prove quantum
equivalence and justify its invocation count M before it can
charge M times this bound to the receipt budget. Calls used
inside restoration must be counted once in the accounting.
The terminal bound alone provides neither M nor a bound on
extraction or restoration errors.

## Do not identify cap count with CPB calls
Chiesa et al., Quantum Rewinding for IOP-Based Succinct Arguments,
ePrint 2025/947, Lemma 5.1 and Sec. 6.2: the interactive compiler
knowledge loss includes sum_i L_i(q_i+5) eps_CPB_i plus rewinding
tradeoff and underlying IOP knowledge error. Reduction circuit size
also grows. This is a theorem for IBCS, not native Fiat-Shamir.
The diagnostic computes the weight for a hypothetical per-cap
mapping with q_i<=min(querySlots,L_i); it is not an instantiation
of the theorem. Grouping commitments sent in the same prover phase,
vector alphabet and query semantics require explicit mapping.
The actual number of quantum CPB invocations is deliberately null.

## New conditional fixed-tuple CPB lemma
Fix a finite classical tuple of caps, public geometries and target
coordinates, immutable throughout one experiment. Assume all target
positions are queried on the common live branch, and a clean joint
extractor U returns actual raw answers and ordered preimages for all
targets in one compute/uncompute. All hash calls use the same ideal
random function, as in the previous proof. Let D be a public upper
bound on total path hash labels, counting repeated labels if needed;
C the actual oracle queries of U, D<=C, q=Q+2C+4.

Define G as the intersection of the unique-complete-path predicates
for every fixed target. Partition G by the tuple of raw answers.
For a local block with coordinate x removed, if every target is
complete, adding x can only cause ambiguity on one of the already
encountered digests, at most D values. All good assignments have the
same answer tuple. If one target is missing, at most its first
missing digest can restore it; if one is ambiguous, no assignment
can repair it. Thus no direct transitions between distinct good
tuple sectors. Both leakage directions are <=sqrt(6D/N) by the
earlier local FVF norm lemma. The initial global physical collision
recurrence is unchanged: beta <=(2sqrt(2)/3) q0^(3/2)/sqrt(N).
On live consistent support, absence of global collision guarantees
every decoded answer agrees with the corresponding actual answer.
The ordinary-to-compressed consistency union bound is <=2D/N,
even with repeated entries; retain residual 4 sqrt(2D/N).
Apply the same projected evolution proof and coefficient inequality
with d replaced by D. For q>=64D the candidate bound is

 Adv_joint <= min(1,(8/9) q^3/N +4 sqrt(2D/N)).

There is no multiplier equal to the tuple length in the leading
cubic term. This is one fixed-tuple answer measurement, not an
arbitrary number of sequential measurements. It requires a joint
extractor, exact accepted relation and immutable controls, and
inherits the need for independent review. The current native
extractor is for one bounded target, not the whole tuple. Tests
exercise the exact local block combinatorics on two paths. Scenario
C and D are illustrative conservative declared budgets, not actual
full-size extractor costs; no approval is based on them.

## Adaptive composition is the real blocker
The IBCS reductor chooses positions and commitments in successive
rounds with rewinding, repairs quantum states, and uses records
to drive later steps. Measuring all fixed final openings cannot
simulate those earlier adaptive measurements. A global G defined
using a changing transcript need not commute with intermediate
adversary/repair operations; initial collision amplitude cannot
simply be charged once without a new dynamical argument. Need
a joint adaptive extraction theorem with persistent records,
resource accounting and correctness on changing targets.
Alternatively, Chiesa, Di, Hu, Zheng ePrint 2025/2166 (revised
March 2 2026, Theorems 8.3, 8.4, 11.3) proves multi-extractability
for Merkle commitments and a direct QROM BCS route from relaxed
RBR knowledge via quantum state-restoration. Its separate offline,
online, extraction and commutator errors must be instantiated,
not replaced by the 8/9 CPB coefficient. Native salted MMCS caps,
mixed heights, pruned encodings and extension fields need a
MultiExtract/Check equivalence proof. It is a stronger and more
direct candidate route than treating IBCS as Fiat-Shamir.

## Algebraic RBR gap
Construct state function and actual witness extractor for the
polynomial IOP with immutable trace/preprocessed oracle, then
LogUp permutation and terminal, quotient identity, OOD opening,
gamma batching, FRI folds/final polynomial and authenticated
queries. For each verifier challenge show false-to-true
transition implies extraction or a bounded failure. At prover
rounds prove bad state cannot become good without extraction.
For knowledge, extractor must output the financial witness
satisfying the relation, not just a consistent Merkle row or
an accepting proof. Current E8 field and E16 candidate need
separate algebraic concrete errors; full knowledge, privacy,
concrete SHA512 instantiation and actual financial proving remain
open. No production parameters, hash length or release gates changed.
