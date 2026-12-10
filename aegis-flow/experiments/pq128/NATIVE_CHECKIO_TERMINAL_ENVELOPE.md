# Exact same-height terminal CheckIO envelope

Research only; HOLD_NO_GO. Builds on PR #10 and RRBR_ACTIVE_RECORD_COMPRESSION_CHECK_LIFT.md. No full proof, restoration, extraction, transcript privacy or PQ128 claim.

For same-height binary WiredAir, let H be initial log height, F final log height, c cap log height with c<=F, B the number of input multiproofs (including trusted preprocessing), and n the number of initial query slots. All fold batches have heights H-1,...,F. At level l, every batch containing that level uses precisely one hash per distinct projected row (leaf or internal node), with no mixed-height injections. If u_l is the number of distinct l-bit prefixes of the sampled H-bit indices, then

L = sum_{l=c}^H [B + H-max(l,F)] u_l.

Since u_l <= min(n,2^l), replacing u_l by this minimum yields a uniform exact maximum over index tuples. Tightness: take bit-reversals of integers 0 through min(n,2^H)-1 in H bits. Their first l bits are reversals of residues modulo 2^l, so they simultaneously attain each level maximum. If n exceeds 2^H, repeat indices. Empty query tuple has zero cost.

For H=26,F=c=3,B=5:

| Query slots | Forward hashes L | Clean lift 2L | Lift and erase 4L | Plus one forward CheckIO 5L |
|---|---:|---:|---:|---:|
| 320 active E8 | 89808 | 179616 | 359232 | 449040 |
| 512 unintegrated candidate | 136464 | 272928 | 545856 | 682320 |

These are maxima for the supported classical typed schedule, not observed full financial receipt counts. A coherent bounded lift can pad to this maximum, including rejection branches, with dummy queries as in the earlier clean-lift derivation. The 5L case counts only a forward CheckIO, not a clean uncomputation of that check. Keep terminal-lift cost distinct from extraction, restoration, adversarial and transcript hash queries; actual invocation multiplicities need a reduction. Do not replace the online/offline/commutator bounds in CDHZ 2025/2166 with this count.

The algebraic bridge still needs immutable commitment-time partial messages, matching accepted openings, relaxed RBR witness extraction, actual native challenge distribution, and a separate privacy argument. Uniqueness of a decoded oracle tuple is not global uniqueness of a financial witness for a public statement. A knowledge extractor need only return a valid witness; if uniqueness is required, prove it for the specified committed tuple and deterministic decoder.

Three local Node 22 tests passed, including exhaustive subset enumeration for H<=4. Repository CI uses Node 24 and remains unverified for this change. No production parameter or release gate modified.
