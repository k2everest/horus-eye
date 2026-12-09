# Native Montgomery leaf serialization and composed byte-to-cap oracle

Research only; HOLD_NO_GO. The pinned Plonky3 v0.8.0 MontyField31
serde binary serializer emits self.value.to_le_bytes(). The
RawDataSerializable macro uses to_unique_u32/u64, which for MontyField31
also returns self.value. Therefore native SHA512 leaf hashing MUST
preserve Montgomery residues, not convert to canonical field integers.
The u64 serializer packs consecutive pairs across each complete
height group, with a zero high half-word for an odd total. The new
native Rust test checks this distinction explicitly with F::ONE.

A separate elementary reversible canonical extractor performs 32
modular halvings x <- (x + p*(x mod 2))/2, p=2013265921, with range
check and compute-copy-uncompute. This computes x*2^-32 mod p, useful
for future algebraic witness extraction, NOT a preprocessing step for
native hashing. Local tests exercise exact conversion and inverse.

The composed fixed-shape byte-cap gate stream runs the bounded nested
Postcard parser, maps row and salt registers directly into native leaf
SHA512 padding, hashes each equal-height group in stable matrix order,
maps compact sibling words directly to the cap circuit, and checks raw
row/salt equality for shared projected coordinates. It uses only
elementary gates and a fixed schedule, copies the final validity bit,
then uncomputes the cap, leaves and parser. No precomputed leaf digest
input. Public cap and indices are inputs. CI generates a real small
native pruned proof, authenticates bytes and rejects a changed cap.

This is limited to fixed public query count, sibling count, matrix
geometry, bounded memory and canonical Postcard encodings. The
actual native CI and acceptance equivalence are not yet verified on
this commit. Query indices are wires but a superposition with different
sibling counts still requires bounded activity and dynamic vector
length parsing. Native extension-MMCS, all malformed inputs, resource
scaling and coherent extraction of a selected dependency path remain
open. No SHA512 collapsing, CPB, RBR or QROM theorem is established.
No production verifier, parameters or financial circuit changed.
