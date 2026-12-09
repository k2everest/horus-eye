# Reversible MMCS fixed-position selector

Research only, HOLD_NO_GO. This is an explicit reversible circuit over
normalized, fixed-size opening slots, NOT yet a parser of native serialized
MMCS multiproofs. Each slot has an activity bit, H index bits and an
opaque fixed-length payload (intended to contain projected authentication
data). The public geometry fixes h and j. No query register is measured.

The circuit computes match_i = active_i AND (high_h(q_i) == j),
first_i = match_i AND AND_{k<i} NOT match_k. It copies the chosen
payload and presence flag by XOR into arbitrary output registers,
then reverses the entire computation of match and first. All scratch
wires start and finish in zero. Multi-controlled NOT is expanded into
X, CNOT and Toffoli using a clean reusable scratch chain. All gates
are self-inverse permutations of the computational basis. Therefore
by linearity the resulting map on an arbitrary superposition with clean
workspace is the coherent XOR oracle for the first matching slot; no
query-set-dependent workspace survives. This is an exact statement about
the compiled circuit, not evidence of concrete cryptographic security.
The input slot order is part of the input, not a measured label.
If several accepted openings disagree at the same coordinate, this
selector does not detect or resolve their equivocation; that belongs to
verification and the binding proof. It does not authenticate payloads.

The exhaustive small fixture covers 4096 activity/index configurations
with nonzero XOR targets and verifies exact inverse and clean ancillas.
The CI glob picks up the Node tests. Basis-state checks are classical;
no quantum hardware or amplitude simulation is needed for the
permutation argument. Resource bounds are for this selector only.

Remaining native tasks: bound and parse actual pruned multiproof
serialization (including validity flag and dimensions), reconstruct
the per-coordinate authentication suffix with reversible SHA-512
and mixed-height injections, handle ExtensionMmcs and duplicates,
uncompute all parser and hash scratch, and prove the native CPB
hybrids with auxiliary registers and actual query/time resources.
The selector assumes normalized slots and does not establish those
tasks, concrete SHA-512 collapsing, RBR knowledge or noninteractive QROM.
Reference: https://eprint.iacr.org/2025/947
