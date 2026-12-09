# Active Record dictionary, joint support, and clean Check lifting
Research only; HOLD_NO_GO. No PQ128 certification.
Source: Chiesa, Di, Hu, Zheng ePrint 2025/2166 revision 2026-04-28,
Lemmas 9.7 and 9.14, Definition 9.9. See RRBR_GLOBAL_ONLINE_SPLIT.md.
This is our refinement of the ideal shared-oracle model, not a
complete BCS theorem instantiation.

## 1. Lossless compression, and the obstruction to a universal gain
For each basis state of the finite active Record support, keep a
sorted dictionary of distinct cap roots, and for each original
Record key its geometry, ordered cap-to-dictionary indices, and
its entire register group (plain and extraction-indexed slots).
The map is injective with an explicit inverse. For finite padded
bounds this defines a basis isometry and can be implemented by
compute/copy/uncompute; retain original key identity, slot
occupancy and payload. It does not merge independent Record
registers merely because their cap tuples share a prefix.
S acts by controlled swaps on the same logical groups; dictionary
metadata is unaffected by Split and hash calls. Record may change
the active support, so a compressed implementation must decode,
apply the original Record, then re-encode (or implement the
equivalent reversible update). No measurement of the dictionary.
The JS reference tests metadata round trips only, not a scalable
reversible allocator. The mathematical isometry extends linearly.

Let U_A be the number of DISTINCT roots across the active keys.
The previous local bound uses
 m<=min(N,U_A+2|D'|).
This replaces a sum of root counts with the actual union, including
prefix overlap, and avoids per-root duplicate accounting.
But no sublinear bound U_A=o(a r) follows for arbitrary Record:
choose r keys each containing a disjoint root values, with
depth-zero leaf caps or independent leaf-cap commitments.
All roots can be arbitrary classical strings; activate each
key using a Record operation. In the empty database, a single
valid leaf input x assigned output y equal to any one of those
a r roots changes at least one extracted message from bottom
to defined. Thus the local exceptional set can have size a r.
For native power-of-two cap geometries use powers of two for
a (or a separate cap per root). For fixed larger trees, take a
common pre-existing set of descendant records; a candidate
root-node input with those children can complete a path at
any arbitrary root digest. No collision is required. This
is a combinatorial obstruction to a universal UNION cardinality
improvement, not a lower bound on the optimal online advantage.
A prefix trie cannot discard distinct roots. A smaller bound
requires a theorem restricting actual admissible BCS Record
keys or an amplitude argument beyond max local norm.

## 2. One valid improvement to general support accounting
Initially active groups A and D are empty. In each oracle slot,
standard hash may increase |D| by at most 1, Record may increase
|A| by at most 1, MultiExtract and adversary-only operations
change neither. A coherent choice of interfaces also preserves
the span of basis states with |A|+|D|<=j after j slots: this
is a support invariant, not a measurement or classical history.
Split preserves these sizes. In a local hash block D' excludes
the queried coordinate, so |A|+|D'|<=j. With at most a roots
per key, m<=a|A|+2|D'|<=max(a,2)j.
Thus replace (a+2) by b=max(a,2) in the general budget:
 S1=b*t*(t-1)/2, S2=b^2*t*(t-1)*(2t-1)/6,
 sqrt(kappa_online)<=sqrt(18*w*S1/N)+6*sqrt(w*S2)/N.
Here w is total hash mass and t ALL interface slots.
This is a modest universal improvement, not an assumption
that all branches have the same prefix. Fixed schedule with
r Record calls and h hash calls has m_j<=a*r+2j on the
j-th hash, or use exact distinct root bounds when proved.
For a=224,t=w=2^128 the new worst envelope is 117.02272007650004
bits of the squared-root metric, still short of strict 128.
The earlier 8/9 CPB constant is for a different experiment.
No claim that the new envelope is tight.

## 3. Coherent lifting of the compact Check to OutputIO
Fix public verifier-owned geometry and queries (or coherent
controls with an upper bound), typed proof fields and cap.
The native frontier algorithm computes all leaf digests,
merges and mixed-height injections in canonical order,
using oracle XOR gates H: |x,y> -> |x,y xor H(x)>.
For each adaptive call allocate a fresh zero digest register,
compute address from proof and previous digests into fresh
scratch, query once. Retain all addresses/outputs and
deterministic classical scratch. Shape checks, exact sibling
exhaustion, projected row equality and cap comparison form
a deterministic acceptance flag. For rejected typed proofs,
pad to the public hash count with fixed dummy queries; reject
flag and all-zero auxiliary vector. For accepted proofs, copy
flag and ordered digest vector to output by XOR. Reverse every
oracle query and every reversible classical gate. The resulting
clean unitary maps
 |compact,0,0> -> |compact,accept,aux>
with no residual computational scratch. The reference code
simulates the digest tape and its reverse on basis inputs
against the exact native frontier; an elementary full
reversible compiler for validation and addressing is not
implemented. Existence follows from reversible simulation
of the deterministic bounded classical verifier, retaining
branch flags and addresses. This works on superpositions
without measuring proof fields. Oracle is the SAME ideal
function, including padding; no independent oracle assumption.

In a deterministic oracle table, if the compact Check accepts
there is a unique aux making the augmented OutputIO/CheckIO
accept (previous induction); if it rejects no aux can do so.
The clean lift realizes the accepted branch using the actual
oracle, not untrusted claimed intermediate digests. On the
supported typed geometry, computing acceptance with the lift
is equivalent to compact verification. Malformed typed
fields are handled by the rejecting padded branch. Parsing
arbitrary raw Postcard/extension encodings and the full
native verifier shape envelope still require coherent
equivalence; no assertion of arbitrary-byte proof acceptance.

If U_l is the number of distinct occupied nodes at merge
level l, depth D=H-capHeight, and I the injection levels,
 L=U_0+sum_{l=1}^D U_l*(1+2*[l in I]).
At level zero one leaf per occupied position; each higher
level one merge, plus one leaf and one injection hash if
a shorter matrix group exists. U_l<=min(querySlots,2^(H-l)).
Duplicate query slots do not multiply U_l. Empty queries
give zero. This is for binary native supported shapes.
Clean lift uses exactly 2L oracle queries; applying its
inverse to erase outputs costs another 2L. If the augmented
CheckIO actually queries all pairs once, add L, giving 5L.
Do not count the original adaptive Check separately unless
the reduction actually runs it. A check that must itself
clean a quantum accept flag can need additional queries;
5L here counts one forward batch of checks, not its
uncomputation. With a coherently controlled variable shape
use a verifier-owned maximum and dummy padding.

The clean lift is an isometry, NOT the identity on an
entangled proof register with aux kept or measured.
Its inverse removes aux and restores the proof state only
if nothing irreversibly measures or changes aux. In the
ordinary fixed random function purification, compute-copy-
uncompute is exact; it may entangle the proof with the
function table, as intended. In compressed representation
use unitary equivalence to the ordinary oracle. A complete
reduction must account for handing aux to Record/extraction,
state restoration and any measurement disturbance. Do not
insert aux into Fiat-Shamir transcript: the original challenge
hash inputs must remain exactly those of the compact protocol.
This constructs the clean functional lift and its resource
bound, not a full simulation of BCS with augmented proof.

## 4. Validation and scenario
JS reference: lossless dictionary, explicit disjoint-root
counterexamples, and exhaustive frontier accounting on
small geometries including duplicates. Rust regression:
actual native base MMCS fixtures compare lift aux to
OutputIO, query count to actual canonical trace, and
padded rejection on malformed salts. Basis tape simulation
uses concrete SHA512 for testing only; the analytic lift
uses an arbitrary deterministic XOR random oracle.
Illustrative upper envelope: five input caps at H=26,
all 23 possible injection levels (deliberately overcounts),
23 FRI fold caps at H=25..3, cap height min(3,H), 512 slots.
L<=228544 for one combined opening, clean lift <=457088,
lift/erase <=914176, plus one forward CheckIO <=1142720.
Not the measured full financial proof nor a bound for
all adaptive rewinding executions. Actual quantum query
budget must multiply by actual executions and include
transcript, Extract and Record resources separately.
New native CI pending. Previous five workflows passed.
No production change, SHA512 preserved, full RRBR/BCS,
offline multi-extraction, privacy and PQ128 remain open.
