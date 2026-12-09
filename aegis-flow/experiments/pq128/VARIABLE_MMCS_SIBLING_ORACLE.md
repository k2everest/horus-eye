# Variable compact sibling vector in reversible native byte-cap oracle
Research only; HOLD_NO_GO.

Fixed public matrix geometry and query slot count, but sibling count is
decoded from the native serialized vector, not a compile-time constant.
A bounded maximum determines the gate schedule. Every slot s is enabled
iff s < decoded count. For each word the cursor oracle runs on a fixed
schedule; enabled words must decode successfully and advance the
cursor, disabled words leave cursor unchanged and contribute zero.
The decoded count is range checked in all 64 bits and the cap circuit
compares it to the occupancy-derived compact count. The final logical
length is checked. All intermediate registers are reversed after
copying the masked output. No address, count or query measurement.

The native fixture uses two distinct query sets of two slots in one
binary mixed-height commitment, one with two siblings and one with zero.
The integration uses a single compiled circuit for both and rejects
the wrong pairing of proof bytes and indices. This is a computational
basis test of a fixed reversible circuit, not quantum hardware.

CPB next: expose the fixed-coordinate raw row plus the ordered
dependency preimages through an XOR output, conditioned on acceptance
and the coordinate being queried. Recompute the selected path above its
injection layer, including mixed-height compression preimages. Preserve
query registers and uncompute the full verifier; do not measure a
query-dependent selected representative. Prove top-down hybrid
reductions with a fixed cap and concrete length/domain assumptions
and use the path/answer dephasing identity already documented.
The current validity-only byte-cap oracle is not this extractor.

Limitations: fixed public query count, dimensions and capacity; bounded
maximum sibling vector, canonical Postcard subset, dense small-tree
circuit; no all-encodings acceptance theorem, ExtensionMmcs coverage,
concrete SHA512 collapsing, knowledge extractor or RBR/QROM proof.
No changes to production or financial parameters.
