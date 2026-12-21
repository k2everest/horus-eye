# Consistency of adaptive MMCS openings with commitment-time partial oracles

Research only. These are conditional bounds for two **immutable-snapshot**
experiments with a shared ideal XOR oracle. They do not assert that the
native Fiat–Shamir extractor implements either experiment.

* If accepted opening records are retained, Theorem 1 bounds the probability
  that **any** accepted opening fails to reproduce from the original partial
  oracle. There is one final database comparison for the entire history.
* If the extractor instead reads the lifted opening coherently and erases it,
  Theorem 2 bounds the change in any final event when those reads use the
  original partial oracle on acceptance. No permanent list of openings is
  needed in either circuit in that comparison.

In both cases the next cap, address, proof and choice of operation can
depend on earlier accessible results. Repeated rows, overlaps after folding
and changes to the database between checks are allowed. A missing original
row counts as disagreement if opened successfully later. The conclusions
concern the joint experiment, without conditioning on acceptance.

## Common model

Use the finite bounded experiment, encoding, tagged addresses, salted
mixed-height shapes, deterministic inverse traversal and insertion lemma of
[Snapshot consistency](RRBR_SNAPSHOT_CONSISTENCY.md). Write N for the
output alphabet size (2^512 in the illustrative budget). Start with an
empty compressed table D and no oracle-dependent advice. The local change
of basis F swaps bottom and the uniform vector e over ordinary outputs.
In ordinary coordinates the XOR oracle reads the table without changing
it, extended by zero at bottom. The physical compressed projector at x is
P_x = I − |e⟩⟨e|. All hash calls use this one oracle.

At issuance **before the relevant challenge**, append a fresh immutable
record of the cap, its public geometry, issuance identity and deterministic
MultiExtract(D) label, including trapdoors and missing positions. The
record may be coherent. It can control later work but cannot be overwritten,
mixed with other records, or uncomputed. The commitment for each check is
selected by recorded identity and must already have been issued on that
branch. Counting roots alone cannot validate this condition. Accessible
gates cannot act on D directly.
Measurements and stopping rules are purified with a public padded schedule.

Allow extra database-controlled reads. Each read is block diagonal in D,
preserves earlier records and its key controls, and acts on work registers
through the extraction label of a selected key with at most a roots. This
includes XOR into an arbitrary target, its inverse, and a fresh snapshot
copy. In a block with x removed, its action U_z at assignment z equals
U_bottom except on at most a + 2|D'| ordinary values (roots and node input
halves). Reading an already saved record without consulting D costs no
such operation. A sequence of reads must charge each operation, including
any used for repair. A hash slot and an extraction slot are distinct.

Use the [typed clean lift](RRBR_ACTIVE_RECORD_COMPRESSION_CHECK_LIFT.md)
on fresh outputs, with a public forward bound L. It computes acceptance
and the ordered address/output pairs from the **actual** oracle, retaining
the compact input. It uses 2L hash calls including padding. No database
reads other than ordinary oracle queries occur inside the lift. Deterministic
address reconstruction from the proof and digest tape suffices. For a
fixed ordinary table every accepted list is correct for that table.
Duplicated addresses are permitted. These auxiliary values never enter
the Fiat–Shamir transcript.

Write Q for **all** hash slots (including setup, transcript and inverses),
h for their count before a given read, R for the cumulative ceiling on
recorded roots. Each slot has uniform bounds over all branches, including
ones that stop early. Slots may be controlled or idle. An extra oracle
operation in a restoration routine needs an explicit slot. Expected counts
or counts seen in one successful run do not suffice.

### Deterministic implication at one database

Suppose D is collision-free, each original label agrees with re-extraction
from D, and D contains every accepted pair under consideration. From a
selected cap root the required typed preimage exists and is unique.
Descending the path determines each child, both inputs to an injection
and the canonical salted leaf. Induction over the ordered frontier gives
the supplied rows, salts, pruned siblings and digest tape under the same
geometry, as in the [terminal bridge](RRBR_TERMINAL_OFFLINE_FINANCIAL_BRIDGE.md).
This proves simultaneous agreement with the original labels, including
overlaps. No assumption that D grew monotonically is involved.

## 1. Retained accepted histories

Keep the lifted accepted lists, their compact inputs, selected record
indices and acceptance bits in fresh immutable registers. They may control
later work. For a history H let J be its distinct accepted addresses, with
r = |J| at most the sum of earlier forward bounds. Define the orthogonal
projector P_H, controlled by that history, as follows.

* Conflicting assignments give the zero projector.
* For x in J with recorded output y, use the rank-one projector onto F|y⟩.
* At every other coordinate use P_x. Take the tensor product.

This is a mathematical decomposition. The experiment never measures P_H.
In ordinary coordinates it means a physical table satisfying the whole
accepted history. Ordinary queries, their inverses and accessible operations
preserve it. A fresh lift maps the old good subspace into the new one
because each branch of each ordinary table appends only true assignments.
Thus the norm outside this subspace cannot grow during those operations.
It is initially zero.

### Cost of an interleaved database read

Use the actual state ψ immediately before the read. Its support has at most
h occupied addresses because each hash can add at most one and the other
gates preserve occupancy. Let v = P_H ψ. Projection may add occupancy on
J. It does **not** add occupancy elsewhere, since the free projectors
preserve bottom versus ordinary support. Thus v has at most h occupied
free coordinates and h+r occupied coordinates in total. This support
argument is applied afresh to the actual state at each read.

For a free coordinate, subtract U_bottom inside the uniform projection.
By Cauchy–Schwarz and the insertion lemma the squared leakage is at most

    4 (a + 2(h+r)) / N · ||Π_exceptional,x v||².

Summing the squared norms on the right costs at most h ||v||², since
each exceptional set is ordinary-only. This is the free-coordinate argument
of [Physical defect control](RRBR_PHYSICAL_DEFECT_CONTROL.md), with the
changed occupancy bound after projection.

For a pinned coordinate, v factors there as F|y⟩ times a remaining vector
in each fixed history block. Subtract the action U_y, constant on that
coordinate, which preserves its rank-one projector. The squared mass away
from y in F|y⟩ is 1 − (1 − 1/N)² ≤ 2/N. The operator difference has norm
at most two. This contributes at most 8/N times the squared block norm
per distinct pinned coordinate, even for entangled targets. With commuting
coordinate projectors, I − ∏P ≤ Σ(I − P). Orthogonality of the history
and key controls therefore gives the following added norm per read.

    d(h,a,r) = sqrt((4h(a + 2(h+r)) + 8r) / N).

The pre-existing complement contributes at most its old norm by isometry.
A new snapshot is itself charged as a read. It leaves J unchanged. Hence
the total complement norm is at most Δ = Σ_reads d(h,a,r), using the
prefix bound on r at each read, including reads after the last lift.

### One final measurement

Let K = Σ_lifts L. On the projected component the conditional probability
of missing any accepted pair when measuring D in the compressed basis is
1 − (1 − 1/N)^(2r) ≤ 2K/N for each consistent history. Inconsistent
histories have no projected component. The triangle inequality gives a
joint missing-pair probability at most (Δ + sqrt(2K/N))².

Snapshot mismatch and collision are predicates on the same final basis.
The [snapshot bound](RRBR_SNAPSHOT_CONSISTENCY.md) S(Q,R) and the
[collision recurrence](RRBR_TERMINAL_OFFLINE_FINANCIAL_BRIDGE.md) apply
on the full space. Interleaved reads preserve D and old records, new
snapshots append correct labels, and the lifts charge all hash calls.
By the deterministic implication and a union bound, the probability of
any inconsistent accepted opening is at most

    min(1, S(Q,R) + 8Q³/(3N) + (Δ + sqrt(2K/N))²).

There is no per-opening multiplication of the first two terms. This is
a statement about the retained records at the end, not about observing
intermediate databases.

## 2. Coherent reads with erasure

Here only the commitment records must persist. At each of T designated
slots run a fresh lift, an oracle-independent controlled use, then the
inverse lift (4L hashes together). The use preserves its controls and
acts on separate work registers. Compare the following two unmonitored
circuits with identical other operations.

* U uses the actual lifted opening.
* V on acceptance uses the deterministic opening from the selected
  commitment-time record, with a specified default action on missing rows.
  On rejection it takes exactly the same action as U.

Both run the same verifier. Their actions coincide on every basis control
outside B_i, the projector onto **accepted and different from the saved
opening**, including missing rows. A read may copy the result into work.
Subsequent work can interfere across earlier opening choices. Neither
circuit needs a measurement of B_i or a permanent digest tape.

### Bounding the first disagreement

For analysis only, append a fresh immutable alarm bit for B_i immediately
before each use. It compares work and the saved record, never D. Preserve
previous alarms as inert registers. No subsequent circuit operation reads
them. Define bad as any alarm, collision in D, or disagreement
of any snapshot with current re-extraction. The latter two predicates are
**not** measured along the way. Initially the bad norm is zero.

At hash slot j (starting at zero), fix the address, remaining D', earlier
records, flags and Fourier character. Outside the union of recorded roots,
node input halves and range(D'), the local classification agrees with
bottom. This union has size at most R+3j. One side of the good/bad cut
is therefore contained in that many ordinary values. The
[full-space cross-block bound](RRBR_SNAPSHOT_CONSISTENCY.md) adds at most
sqrt(6(R+3j)/N) in norm. Reads and correct appends do not increase it.
By Cauchy–Schwarz the sum of hash contributions is bounded by

    A = sqrt(3 Q² (2R + 3(Q−1)) / N).

At alarm i let δ_i be the sum of d(h,a,0) over preceding database reads.
The physical complement before this lift has norm at most δ_i. Indeed
the alarm uses saved labels only, and all other non-read gates preserve
physicality. The [single-lift argument](RRBR_TERMINAL_OFFLINE_FINANCIAL_BRIDGE.md)
on the physical part bounds the norm of accepted missing pairs at that
point by sqrt(2L_i/N), plus δ_i for the other part. On previously good
basis states an alarm requires such a missing pair by the deterministic
implication. The alarm copy is a basis isometry. Old bad mass and newly
bad mass are orthogonal, so a previous bad norm b becomes at most

    sqrt(b² + w_i²),   w_i = δ_i + sqrt(2L_i/N).

The map b ↦ sqrt(b² + w_i²) is 1-Lipschitz for b ≥ 0. Move all additive
hash contributions to the end of the upper bound. Thus the probability
of any alarm in this monitored experiment is bounded by

    p_hit ≤ p* = min(1, (A + sqrt(Σ_i w_i²))²).

### Returning to the unmonitored circuits

Let g_i be the common unnormalised state just before use i after projecting
out earlier disagreements. The two prefixes agree there by induction.
The first-alarm branches are disjoint, hence Σ_i ||B_i g_i||² = p_hit.
For either unmonitored circuit, telescope against the circuit that inserts
I−B_i before each use, expanding at the **first** discarded branch. The
later suffix is an isometry. The distance to the common surviving vector
is at most Σ_i ||B_i g_i|| ≤ sqrt(T p_hit). No claim of orthogonality
after unmonitored evolution is needed. Triangle inequality gives

    ||ψ_U − ψ_V|| ≤ 2 sqrt(T p*).
    |sqrt(Pr_U[E]) − sqrt(Pr_V[E])|² ≤ min(1, 4 T p*)

for any common final effect E, by contraction of its positive square root.
This metric is distinct from a failure probability. It permits coherent
uncomputation without assigning classical trajectories to unobserved reads.

## Accounting, tests and remaining obligations

[Exact budgets](qrom-research/rrbr-adaptive-history.mjs) round amplitudes
up in units 1/N. Use one schedule entry per snapshot, extra extraction or
lift and explicit hash blocks for **other** calls. In the second experiment
each lift already includes its inverse. Bounds on roots, forward hashes
and other calls are supplied hypotheses. No schedule is inferred from a
receipt.

For example, take 2^128 setup hashes, one 224-root snapshot, then twice
a lift of L=89,808 followed by a 224-root extraction. L comes from the
[320-slot projected geometry](NATIVE_CHECKIO_TERMINAL_ENVELOPE.md).
Theorem 1 adds 359,232 calls and returns a probability upper bound slightly
above 2^-125. Theorem 2 adds 718,464 calls and returns a squared root-gap
upper bound about 2^-121.83. Neither meets a strict 2^-128 residual screen.
These are upper bounds for different experiments, not security levels.

The [finite tests](qrom-research/rrbr-adaptive-history.test.mjs) exercise
schedule arithmetic, a two-coordinate compressed query with adaptive
revisits, and interference after erased controls. The
[native regression](v4/plonky3/src/native_mmcs_hash_dag.rs) uses five
salted base caps and one extension cap over six rounds. Each next index
depends on previously verified salts. It checks all 36 batches against
the original records and the union of dependencies against a single final
table. These classical checks do not implement the quantum game.

Both results require issuance-time copies. They do not justify inserting
these copies into the native protocol, deleting or overwriting them during
restoration, or identifying a mutable superposition Record interface with
this model. The actual extractor schedule, transfer to the original game,
coverage for polynomial decoding, financial witness existence, privacy
and PQ128 remain open.

## Checkpoint restoration

[Checkpoint restoration](RRBR_CHECKPOINT_RESTORATION.md) uses the first
bound on standalone trials. Under passive issuance and fixed external
targets it compares a reader without hidden snapshot access to ideal
labels and separates erasure of temporary data from restoration of the
original purification.
