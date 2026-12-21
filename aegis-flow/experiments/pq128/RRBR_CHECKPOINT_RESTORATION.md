# Restoration after an adaptive read from a common checkpoint

Research only. The first result is exact for a specific native gate stream.
The second is an ideal-oracle estimate for a specified class of reversible
continuations. It removes the need for a live snapshot interface in the
real reader under the restrictions below. It does not supply the native
Fiat–Shamir continuation, its success rate, or an arbitrary state repair.

## 1. Native result with an output that is kept

The [Rust fixture](v4/plonky3/src/native_mmcs_hash_dag.rs) records salted
leaf and node inputs from a seeded four-row Plonky3 commitment. Before
opening anything it runs database-only MultiExtract and saves the first
injected group and its compression preimage. It produces the 16 ordered
two-query Postcard encodings, including repeats. The ordinary MMCS verifier
and the commitment-time snapshot check must accept each. These synthetic
data are unrelated to wallet secrets.

The [gate regression](qrom-research/native-mmcs-byte-cap-integration.mjs)
uses a **single** variable-sibling circuit and public target (level 1,
index 0). Let b include the bytes, length, cap and indices. Let z be its
1,602-bit target (verdict, found, salted group, path), and w the workspace.
All X, CX and CCX gates act as phase-free permutations. The simulator
validates wire indices and disjoint gate operands. No output wire is a
control, and only the designated XOR copies write outputs. For all 16 b,
the register comparison checks the final inputs and every workspace bit
before any reset. Consequently, for any target z on this input span,

    A |b, z, 0⟩ = |b, z XOR ℓ(b), 0⟩.

The two appearances of A below use the same stream. The circuit need not
be its own inverse on arbitrary dirty ancillas. The equation suffices on
the clean domain. Copy z bitwise by CX to a fresh register between them.

    A ; copy ; A : |b, 0, 0, 0⟩  ↦  |b, 0, 0, ℓ(b)⟩.

The test executes the second application with the entire first target,
including salts and path, and checks the saved result and erased target.
Parallel simulation packs basis examples into independent bit lanes. This
does not divide the per-application gate count by the number of examples.

For the 12 inputs with at least one index in {0,1}, ℓ(b) equals a single
label ℓ* whose raw bytes and node pair agree with the pre-opening record.
Therefore any state Σ_b |b⟩|r_b⟩ on **this span**, with arbitrary complex
amplitudes and reference vectors, returns exactly the same joint input and
reference, clean work, and a separate |ℓ*⟩. No normalization by an
acceptance probability is used. The four other valid pairs have found=0
and masked data. On a uniform superposition of all 16, discarding the
output gives squared overlap (12/16)^2+(4/16)^2=5/8 with the input.
Perfect scratch cleanup alone does not imply restoration across distinct
labels. The span excludes other serialized openings, other caps, fresh
adversarial continuations and the full financial receipt.

[Native CI on 2b2e1d3](https://github.com/k2everest/horus-eye/actions/runs/50722285023/job/156517070276)
reported X=2,357,476, CX=35,390,080 and CCX=47,232,212 per application.
Thus two passes plus 1,602 CX cost **169,961,138 logical gates** and
**474,130 wires** including the saved result. These are Boolean circuit
counts for the compiled capacity. They exclude preparing the proposal,
physical routing and error correction. They are separate from ideal query
counts below.

## 2. Model for multiple adaptive reads

Use the [adaptive history](RRBR_ADAPTIVE_HISTORY.md) assumptions on
typed lifts, the compressed ideal XOR oracle with N outputs, bounded
geometry and clean ancillas. This section uses the following restriction.

* A prefix issues immutable public keys (cap, geometry, identity) before
  their challenges. It can make ordinary oracle calls. No issued key is
  erased, mixed with another key, or overwritten. There is one checkpoint
  after issuance. No more keys are issued during the reads.
* The real prefix and reader have **no access** to a database-controlled
  extraction interface. They may use immutable public keys. All later
  targets and key choices are deterministic functions of these controls,
  external challenges fixed in advance and prior retained answers. They
  cannot be copied from an unrecorded coherent proposal. Include any
  external randomness in the checkpoint or average over classical choices.
* Trial i uses a unitary continuation followed by a typed clean lift,
  together called U_i. Copy the requested authenticated label, or a
  distinct failure symbol for rejection or lack of coverage, to a fresh
  output. Run the full U_i†, including the continuation inverse. Both
  directions preserve the controls. Subsequent operations may be controlled
  by earlier outputs but may not erase or mix them. The common work space
  includes all persistent registers, the oracle and a reference purifying
  the prover. No discarded trial data, postselection, or fresh prover
  copies. Use unitary extensions on all workspace inputs, including bad
  branches. Correctness of the lift is needed on fresh standalone trials.

Write φ for the uninstrumented checkpoint, χ for the same prefix with
hidden pre-challenge snapshot copies at issuance, W for the real reader
and G for ideal emission. G appends the requested labels from the hidden
records on the correct output history without touching any other
register. An undefined snapshot entry maps to an ideal sentinel distinct
from all real outputs, including failure. Define all controls on sentinel
branches too. This is an analytical comparison, not a way to produce a
missing row. The real W does not use those hidden copies.

### 2.1 Removing hidden copies from the real circuit

For each history of issued keys let C(D) XOR the current deterministic
MultiExtract labels from database D into hidden slots. A key append with
a fresh snapshot intertwines the old and new C exactly. All ordinary
work gates commute with C or intertwine the corresponding immutable
controls. A hash is the only source of error. This is the passive
deferred-copy argument of [PR 13](https://github.com/k2everest/horus-eye/pull/13)
applied also to the reader and every inverse operation.

For clarity, fix the address, other database coordinates, keys and response
Fourier character at hash slot j. Outside an exceptional set of m ≤ R+2j
ordinary values the copy action equals the bottom action, by insertion
stability. R counts all roots issued so far. Multiply out that constant
XOR so the relative copy is identity outside the set. On the reference
input with zero hidden target its difference from identity has norm at
most √2, since distinct basis labels are orthogonal. The off-diagonal
blocks of the compressed query have norm at most √(6m/N) by the
[local bound](RRBR_SNAPSHOT_CONSISTENCY.md). In the commutator their
outputs lie in orthogonal sectors and the reference query preserves
zero hidden slots. The ordinary diagonal phase commutes with the copy.
The remaining inner block has entries of magnitude at most 3/N, so its
commutator costs at most 6m/N. No physical-subspace assumption is needed.

Telescoping on the zero-hidden reference gives a Euclidean contribution
at most √(12m/N)+6m/N per hash. With no issued keys the cost is zero.
For c consecutive calls after h previous hashes and at most R live roots,
Cauchy–Schwarz gives η_epoch ≤ √(12 c S/N) + 6 S/N with
S=c(R+2h+c−1). Counts advance even before any key is issued. Let η₀
sum prefix contributions and η sum over the entire real schedule. Since
C has the same definition throughout the reader, on the corresponding
states we have

    ||C φ − χ|| ≤ η₀,          ||C W φ − W χ|| ≤ η.

This comparison cannot be used when the actual reader actively consults
hidden snapshots or changes their keys. C is an analytical unitary, not
an uncharged operation in the real reader.

### 2.2 Standalone error and full inverse restoration

For each i run a standalone test on χ with earlier **ideal** outputs
computed from the immutable records. Let f_i bound the unconditional
probability that this continuation rejects, skips the requested position
or otherwise fails to answer it. Let β_i be the retained-history bound
from [Theorem 1](RRBR_ADAPTIVE_HISTORY.md) on the same prefix followed
by this continuation and **one** lift. Earlier ideal outputs can be
computed from saved labels without new hash calls or database reads.
An accepted answer for the requested position that disagrees with G,
including an answer to a missing original row, is covered by β_i.
Do not estimate f_i from a successful transcript or condition on acceptance.

For fixed hidden records the ideal output word is deterministic. Pull
the projector for correct output back through U_i to get Π_i on the
common checkpoint space. Across histories take the direct sum on the
immutable controls. Then

    ||(I−Π_i) χ||² ≤ min(1, β_i + f_i),    E = Σ_i min(1, β_i + f_i).

The amplitude on the correct output of a compute-copy-inverse trial is
exactly Π_i, since the copy writes a fresh output without changing its
control. A wrong prefix can never rejoin the ideal output word. Thus for
v₀=χ, v_i=Π_i v_(i−1), the final overlap ⟨Gχ|Wχ⟩ equals ⟨χ|v_T⟩. The
projectors need not commute. With x = 1 − Re⟨χ|v_T⟩,

    x ≤ Σ_i ||(I−Π_i)χ|| · ||(I−Π_i)v_(i−1)||
      ≤ √(E (1−||v_T||²)) ≤ √(E (2x−x²)).

The middle equality for the sum of squared losses follows by orthogonal
projection and telescoping. Dividing after handling x=0 gives

    ||Wχ − Gχ|| ≤ 2 √(E/(1+E)) = d.

All f_i refer to the same untouched checkpoint on their ideal prefixes.
The proof does not require guaranteed success on disturbed inputs. No
measurement of the projectors occurs in the real reader.

### 2.3 What is restored

The issued-label comparison is ||C Wφ − Gχ|| ≤ η+d. The outputs can
be read without C, since it only touches hidden slots controlled by D
and the keys. In particular any observable failure symbol, absent on
the ideal side, has probability at most min(1,(η+d)²).

To compare the **whole** state to the original checkpoint emitting
labels, use the first echo inequality a second time.

    ||Wφ − C G C φ|| ≤ η + d + η₀ = J.

C G C returns the hidden memory to zero and emits the complete ideal
label history determined by checkpoint D and the keys. If the label
history is constant on the input support, this restores the original
purification up to J with an extra constant output. In general tracing
out that history dephases the original state into orthogonal label
classes. For class weights q_l the squared overlap with the original
purification is Σ_l q_l². By trace-distance contraction and the
pure-state fidelity inequality the reduced-state trace distance is at most

    min(1, J + √(1 − Σ_l q_l²)).

Include the entire retained transcript, not just the final value. This
term prevents silently treating fresh coherent positions as fixed public
queries. Small rejection alone does not remove it.

## 3. Costs and boundaries

The [exact ledger](qrom-research/rrbr-checkpoint-restoration.mjs) charges
2c_i+4L_i hashes for each real trial with c_i continuation calls and
L_i forward verifier hashes. It adds the real prefix once. The standalone
β_i games are proof comparisons, each using h_prefix+c_i+2L_i hashes,
not additional executions. Non-oracle circuit costs must be supplied by
the implementation. Bounds are rounded upward with integers. Unknown
miss probabilities give null restoration results. Unknown dispersion
also prevents a reduced-state conclusion.

For a reproducible arithmetic check only, take 2^128 initial hashes,
one 224-root snapshot, two trials of 89,808 forward hashes each, and
assume zero continuation hashes, zero misses and constant output.
This adds 718,464 ideal calls. Even under those assumptions the current
trace-distance upper bound is about 2^-61. A norm or trace distance is
not a squared probability. This schedule is not a claim about a prover.

The [tests](qrom-research/rrbr-checkpoint-restoration.test.mjs) include
explicit adaptive branch evolution with noncommuting projections.
The native fixture establishes the constant-label case on the specified
finite span only. To use the general estimate for the financial extractor
one still needs a real reversible continuation and inverse, fixed external
targets or a reduction to them, actual coverage and dispersion bounds,
and an issuance schedule preserved by the protocol. Mutable Record,
arbitrary quantum rewinding, the full six-hash receipt, privacy, concrete
SHA-512 security and PQ128 are outside these results.
