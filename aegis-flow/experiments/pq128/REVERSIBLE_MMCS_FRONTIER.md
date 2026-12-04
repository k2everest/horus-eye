# Reversible binary MMCS frontier and compact ranks

Research only; HOLD_NO_GO. For fixed binary tree height H and cap c,
let O_0(j) be OR over active query slots equal to j.
Set O_(l+1)(j)=O_l(2j) OR O_l(2j+1). By induction, O_l(j)
is true exactly when a query lies below node (l,j).
A boundary sibling is B_l(j)=NOT O_l(j) AND O_l(j XOR 1).
This exactly selects missing children of occupied parents. Ascending
level then ascending child index equals ascending parent then child
order of the pinned binary Plonky3 pruned path format. Duplicate and
permuted query slots leave occupancy unchanged. A prefix sum of B
gives exclusive compact ranks; inactive ranks are zero. Total count
is the sum of B. No boundary above the cap. Empty sets have a
separate nonempty flag; callers must reject empty openings where required.

The compiler emits only X/CNOT/Toffoli using fresh temporary registers,
copies count, flags and ranks to arbitrary XOR targets, then reverses
the full compute sequence. No measurement or data-dependent gate
schedule. For clean scratch this is a coherent oracle by linearity.
A local exhaustive test covers every subset of eight leaves and
checks inverse and clean auxiliary registers. The native fixture
cross-check compares each active rank to actual Rust pruned sibling
bytes and restored paths. This CI check is pending on this commit.

This is geometry and rank reconstruction, not reversible digest
routing or mixed-height hash recomputation. Actual cap geometry
must be supplied by the verifier. The bounded research implementation
enumerates every node (H<=8, slots<=32), not the full financial tree.
Next: reversible bounded routing of compact digest words into ranked
slots, coherent count validation against serialized vector length,
mixed-height row injection and reversible SHA512 verification. No
concrete collapsing assumption is discharged; no CPB/RBR/QROM/PQ128
claim, no operational changes.

Upstream: https://docs.rs/p3-merkle-tree/0.8.0/p3_merkle_tree/struct.PrunedMerklePaths.html
