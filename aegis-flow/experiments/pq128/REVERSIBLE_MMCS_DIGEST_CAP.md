# Reversible digest routing and binary cap authentication
Research only; HOLD_NO_GO.

Fixed bounded binary geometry, query indices and activity flags are wires.
The circuit recomputes occupancy, boundary flags and prefix ranks, validates
the supplied compact count, and routes each 512-bit digest with controlled
XOR to its boundary slot. Inactive slots are zero. The fixed compact buffer
may contain ignored padding after count. Query group digests are selected
coherently for every occupied node; inconsistent duplicate/projected digest
values reject. For each parent the circuit combines occupied child digests
and routed boundary digests and evaluates the exact node hash
SHA512("AEGIS_V4_P3_NODE_SHA512_V2\\0" || left || right).
At publicly specified mixed-height injection layers, it evaluates an
additional node hash of the merged digest and the selected group digest.
This follows the binary upstream compression ordering. Only occupied cap
entries are compared. All node hashes, including unused nodes, are evaluated
on a fixed schedule. Copy a validity bit (or masked routed digests in a
separate research route-only mode) and reverse all segments. The SHA512
oracle has fixed domain, standard padding, wire-remapped elementary gates
and reused clean workspace. No measurement of indices or control flags.

The gate compiler takes normalized leaf/group digests as inputs. It does
NOT establish that these digests came from the native accepted rows/salts,
or check equality of original rows when different rows hash identically.
Native byte parser, Montgomery conversion, coherent leaf hashing and actual
native multiproof equivalence must still be composed. This is not a
quantum CPB reduction and does not prove SHA512 collapsing or RBR knowledge.

Bounds: H<=5, slots<=8; exponential dense node schedule for research only.
Local execution checked actual 512-bit routing, incorrect count rejection,
XOR inverse and clean workspace; a separate small cap test used XOR as a
toy compression to validate control flow only. CI exercises real elementary
SHA512 gates for a small mixed-height tree and tampered sibling. The
normalized synthetic geometry is not the full six-SHA512 financial AIR.
No operational parameter or release-gate change.
