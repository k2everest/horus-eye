# Elementary SHA-512 gates and reversible Postcard windows

Research only; HOLD_NO_GO.

The SHA-512 straight-line word schedule is lowered into X, CNOT and
Toffoli on explicit bit registers. XOR, AND, NOT, rotations and shifts
use direct bit mappings; addition modulo 2^64 uses a clean ripple carry
chain with majority ab XOR ac XOR bc. Each word operation XORs its
result into a distinct target; scratch carries are uncomputed. The
outer computation copies the digest and uncomputes all word registers.
The gate stream avoids storing millions of gates in a list. Inputs are
already padded SHA-512 words. Fixed-length padding and byte mapping
are still done classically in the test adapter. CI compares full
SHA-512 digests and nonzero XOR targets to Node crypto.

For Postcard, a fixed ten-byte window implements a bounded, canonical
u64 varint parser: presence of a terminator, valid tenth-byte range,
nonzero final group for multi-byte encodings, length and value. A
separate four-byte window checks a BabyBear Montgomery residue is
strictly below p=2013265921. The actual pinned MontyField31 serde
binary encoding is fixed four-byte little-endian Montgomery, not
canonical field value encoding. The window circuits compute-copy-
uncompute and return zero outputs except validity on invalid inputs.
The canonical varint restriction is a research restriction; do not
assume it matches every accepted upstream Postcard encoding until
the byte-level acceptance relation is audited.

These primitives do NOT yet replace the native decoder. Remaining:
coherent bounded cursor, window fetch and padding/length checks,
nested vector lengths, row/salt matrices and pruned sibling list,
canonical re-encoding/accepted-encoding relation, Montgomery
conversion for hash serialization, frontier restoration on variable
query sets, full path verification and uncompute of all workspace.
No claim of quantum CPB, concrete hash collapsing, RBR knowledge or
PQ128. No production changes.

The word-level SHA-512 adapter remains for independent comparison;
the bit-gate test does not execute the full financial six-SHA512 AIR.
