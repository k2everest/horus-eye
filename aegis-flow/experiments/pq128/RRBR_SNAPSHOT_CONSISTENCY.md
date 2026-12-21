# Snapshot consistency for the native salted mixed-height MMCS
Research only; HOLD_NO_GO. Not full post-quantum multi-extractability.

## Source and scope
Chiesa, Di, Hu, Zheng, How to Prove Post-Quantum Security for
Succinct Non-Interactive Reductions, ePrint 2025/2166, revision
2026-04-28, Theorem 5.4, Corollary 5.6, Lemmas 8.6--8.8, 9.7,
9.14 (PDF pp.31,55--56,69--70).
https://opencryptology.org/2025/2166/versions/20260428T172000Z.pdf
We adapt the classical instability argument to one shared tagged
oracle, native caps and mixed-height injections. The direct
snapshot mismatch bound below is our derivation, not a theorem
quoted from the paper. In particular it is NOT the paper's online
indistinguishability error, which concerns square-root differences
of outcome probabilities in a different pair of games.

Assume an ideal XOR random oracle with N=2^512 outputs and an
injective encoding of tag, input length and words (the native
fixed tags and fixed-width words meet this encoding requirement
for the studied shapes). Include all queries to the shared ideal
function, including setup and transcript, in the global budget q;
no oracle-dependent advice. Geometry is public, bounded and
verifier-owned. Base and extension MMCS use the same flattened
native leaf format. The deterministic native reference returns
each fully recoverable row, its salts, siblings and selected
records, and bottom otherwise. Selection is lexicographic by input
in each tag/length class. Treat finite tables as functions, not
lists with conflicting duplicate input keys. Coherent copy of
this classical function is mathematically defined; efficient
production-scale reversible implementation remains open.

## 1. Exact insertion stability, even on colliding databases
For a fixed tuple of earlier caps C and their shapes define
S_C(D)=roots(C) union HP_node(D), where HP_node contains both
512-bit halves of every recorded native node input (16 u64).
For x absent and arbitrary y, if y not in S_C(D), then
    MultiExtract(C,D+[x->y]) = MultiExtract(C,D).
Proof: for every requested path, at each inverse lookup the
wanted digest is either a cap entry or a half of a node input
ALREADY selected from D. This also applies to the extra injection
node, its subtree digest and its salted leaf digest. If y is
not among those possible wanted digests, the set of eligible
preimages at every visited lookup is unchanged. The deterministic
choice, malformed-leaf rejection, missing-leaf decisions, salts,
siblings and recorded trapdoor therefore coincide by induction.
The proof includes partial paths, collisions, multiple caps,
overlapping geometries and records in unrelated domains.
No requirement y already be in range(D); a new preimage of a
previously missing digest can change a bottom row WITHOUT collision.
Thus a collision-only snapshot claim would be false.

For R cap roots counted with multiplicity (or their distinct
count), |S_C(D)|<=R+2|D|. Consequently for size <t:
 I_online <= min(1,(R+2(t-1))/N).
Apply Theorem 5.4 / Corollary 5.6 to this partition: the squared
commutator of a coherent snapshot copy with a truncated query
is <=80 I_online. This is a component bound, not Theorem 8.4
instantiated for the complete native relation.

## 2. Direct quantum bound in a snapshot-record experiment
At each classical commitment checkpoint, compute the current
partial message/trapdoor label into a fresh immutable record
(coherent copy, optionally dephase record). Include the measured
classical cap and public geometry in the immutable record.
Future choices of new caps may depend adaptively on accessible
history. The adversary does not alter earlier records. Let G_j
be the projector on all earlier labels agreeing exactly with
re-extraction from the CURRENT database; B_j=1-G_j. Empty initial
history is good. Appending a new correctly copied snapshot maps
good to good and bad to bad: old labels are untouched. Ordinary
oracle-independent operations on other registers commute with
this predicate, including adaptive operations controlled by
immutable classical history. A measurement on those registers,
with its outcomes retained, can be represented by an isometry.
No projection of G during ordinary evolution is assumed.

For a quantum query, condition on input x, all other database
entries D', immutable records, and response Fourier character.
At x, the local coordinate is bottom or y in Y. Insertion
stability implies that outside S_C(D') ALL assignments have
the same extractor label as bottom. Thus the local good/bad
partition is either trivial or one sector is a subset of
m<=R+2j non-bottom values, where j is previous global queries.
This holds on the entire Hilbert space (not only physical
unmeasured states); snapshot copying need not preserve the
physical zero-sum condition used in earlier CPB analysis.

For nontrivial XOR Fourier character chi(y) in {+1,-1}, the
compressed standard query Q=F V F is Hermitian unitary; for
non-bottom y,z, Q_yz=chi(y)delta_yz+(1-chi(y)-chi(z))/N.
On a non-bottom subset S of m values, Q_SS=D_chi+E, with
plus-plus block E=-J/N, minus-minus E=3J/N, cross E=J/N.
Unitarity gives cross-block squared norm
 ||Q_SSc||^2 = ||I-Q_SS^2|| <=6m/N
because I-Q_SS^2=diag(2J_plus,6J_minus)/N-E^2.
Trivial character is identity. Orthogonality of control blocks
therefore gives ||B_j Q G_j||<=sqrt(6(R+2j)/N).
(The same local norm was derived in CPB_PATH_SECTOR_REFINEMENT.)
Since Q is unitary, the mismatch amplitude obeys
 ||B_j psi_(j+1)|| <= ||B_j psi_j||+sqrt(6(R+2j)/N).
Use a fixed upper bound R on the TOTAL number of cap roots
recorded across the experiment; no multiplier by snapshots.
Coherent appends and oracle-independent isometries do not
increase the mismatch amplitude. At the final checkpoint,
measuring D and comparing all records simultaneously gives
 epsilon_snap <= min(1, 6/N (sum_{j=0}^{q-1} sqrt(R+2j))^2).
Cauchy-Schwarz gives 6q^2(R+q-1)/N for q>=1.
Monotonicity and integration give
 6/N * (( (R+2q)^(3/2)-R^(3/2) )/3)^2
 <= 2(R+2q)^3/(3N).
Take min of these two envelopes, zero for q=0. At q>>R,
leading constant <=16/3. Exact integer arithmetic uses a
common denominator 3N. This is a single bound on simultaneous
final mismatch of all earlier records, no union over roots
or checkpoints. The shared oracle may have unrelated domains
since only native node input halves can affect this extraction.

### Commitment epochs

An epoch of L consecutive queries starts after a global prefix of a
queries. All histories in that epoch must have at most R live cap
roots. Recording another commitment starts a new epoch. The
Cauchy-Schwarz inequality bounds the added mismatch amplitude in
that epoch by

    L * sqrt(6 * (R + 2a + L - 1) / N).

Indeed the average of R + 2j for j = a through a + L - 1 is
R + 2a + L - 1. The triangle inequality adds the epoch amplitudes
before squaring. If R is zero the consistency predicate is trivial
and the added amplitude is zero. Those queries still advance a.
They can populate the compressed database before the first cap.
An append without subsequent queries introduces no additional
mismatch when the new record is copied correctly.

`snapshotEpochBudget` verifies the numeric schedule and rounds each
epoch amplitude upward in integer arithmetic. It takes the minimum
with the original fixed-root envelope and one. A protocol must
separately justify the epoch lengths and root ceilings uniformly
over adaptive histories. Operations that modify the compressed
database during extraction or restoration still require a reduction
and resource accounting. This calculation bounds final mismatch
inside the immutable-record experiment.

Optional MONITORED experiment: at prescribed checkpoints,
append a sticky failure flag, equal to previous flag OR
current mismatch, without deleting prior flags (reversible
copy/isometry). Extend B to flag-ever-set OR current mismatch.
Adding a flag changes neither good/bad membership nor norm;
for flagged branches B is identity, so the same recurrence
holds. This gives a bound on any detected mismatch in that
specified monitored experiment. Monitoring may disturb the
state; no classical trajectory or unobserved 'ever' event is
assumed. The bound also holds at any one chosen stopping
checkpoint within the query budget in the record experiment.

## 3. Connecting to fixed partial-message IOP
If final re-extraction equals all commitment-time records,
AND the terminal augmented CheckIO opening agrees with
final MultiExtract (offline extraction property), each
accepted opening lies in the original partial domain and
matches the original value. In particular bottom cannot
later be filled without one of these failures. The fixed
partial-message algebraic lemmas can then apply to the
recorded snapshot, not to a polynomial reconstructed after
rho/zeta/gamma/beta. This is a conditional bridge only.
The bound above does not prove accepted concrete Check
implies table CheckIO, offline collision/extraction error,
or correctness of opening on every colliding database.

The real proof verifier does not insert these snapshot
measurements. To transfer this statement to the original
QROM adversary requires the online indistinguishability
game/reduction, including superposition transcript Record
queries and state restoration. Paper Lemma 9.7 bounds squared
differences of square roots of event probabilities using
Split and a generalized partition; that term is not
interchangeable with a final mismatch probability. The
native protocol has a shared oracle and compact adaptive
Check rather than independent-index oracle and augmented
nonadaptive Check. Need prove the requisite embedding/lift,
admissibility, and complete QROM theorem accounting.
Do not add this bound to the previous CPB number and call
the result full PQ128. The measured snapshot state also
cannot simply reuse the physical-subspace 8/9 recurrence.

## 4. Validation and concrete limits
JS reference enumerates tagged function tables, including
missing/malformed leaves, collisions and mixed-height injection,
checking every absent-key insertion and the exact root/half
set. Native Rust regression uses six existing genuine salted
base and extension caps, deletes all duplicate records of
one input then restores it, checks change is allowed by the
set, and checks a fresh unrelated arbitrary function assignment
leaves all labels unchanged.
The temporal native fixture captures each cap's extracted rows
immediately after that cap is committed. Once all five base caps
and the extension cap exist, it obtains concrete openings from
Plonky3 and checks every batch with the normal MMCS verifier. The
terminal bridge recomputes the hash outputs and checks the final
database. It then compares ordered rows, salts, pruned siblings
and the full intermediate digest list with the original snapshot.
The fixture also checks that a terminal opening accepted by
Plonky3 cannot fill a row missing from the earlier snapshot.

Over the 23 batches in this fixture, including repeated indices
and empty batches, the classical clean lift performs 436 oracle
evaluations for its forward and reverse computations. This count
covers the concrete test schedule. It does not quantify quantum
extraction, state restoration, or the schedule for a financial
receipt.

Example R=224 is a conservative cap-root envelope (28 caps
times 8 entries), not an executed full financial relation.
At q=2^128 the conservative snapshot bound is about 125.585
bits, not the strict 2^-128 screen. At q=2^127 it passes the
bare mismatch screen, not the full theorem. This is an upper
bound, not an attack or a lower bound on optimal constants.
No production parameter, SHA512, release gate, privacy
or full PQ128 claim changed.

## Adaptive use of recorded openings

[Adaptive history](RRBR_ADAPTIVE_HISTORY.md) extends the recorded experiment
to interleaved typed lifts and database reads. It gives a joint probability
bound for retained openings and a separate final-event comparison for
coherent reads followed by erasure. Both keep the original issuance records.
