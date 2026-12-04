# Native multiproof bridge and reversible SHA-512 word oracle
Research only. HOLD_NO_GO. Native test produces a genuine upstream salted
pruned multiproof and serializes its rows and proof using postcard.
It round-trips the typed data, verifies with the native MMCS, reconstructs
full authentication paths with the pinned MerkleTreeMmcs
restore_and_recompute_paths, and verifies every restored path. Tampered
boundary digest must fail. Queries include repeated positions and a duplicate.
The CI passes synthetic rows and exact observed SHA-512 invocations to the
existing reversible selector and new reversible word oracle.

SHA-512 is represented as a fixed-length straight-line SSA schedule:
each operation XORs its classical 64-bit function into a distinct target.
Compute, copy digest into arbitrary target, uncompute in reverse order.
Input words remain unchanged and workspace returns to zero. This gives
an exact reversible word-oracle specification. Constants derived using
integer square and cube roots, including standard padding. Known-answer
and independent Node crypto checks cover padding boundaries. Rotations,
Boolean operations and modular additions have reversible realizations,
but this implementation does NOT compile the full bit-gate netlist or
give its T-count. Input padding is classical for the fixed length.

The bridge currently decodes and restores paths CLASSICALLY; it does
not establish coherent parsing of arbitrary accepted native proof bytes.
The integration proves neither CPB nor concrete SHA-512 collapsing.
No extension-MMCS proof, global extractor, RBR knowledge or QROM
certification. No production verifier or financial circuit changed.
