# Fixed-shape flattened reversible MMCS parser

Research only. HOLD_NO_GO.

The compiler lays out a common byte memory and logical-length register,
one initial zero cursor, retained flags, next cursors and values for each
public plan item, and one reusable clean cursor scratch register. Each
cursor's elementary gates are remapped into this common register layout.
A fixed gate stream computes all steps, compares final cursor with the
logical length, ANDs every validity flag, XOR-copies masked outputs,
and reverses the full computation in exact reverse gate order.
No address, cursor, data, or validity bit is measured or used as a
classical branch. For clean scratch the induced unitary is
|M,L,Y,0> -> |M,L,Y XOR f(M,L),0>. Invalid parses map to zero f.
The logical length may vary within the capacity; bytes past it are
ignored for successful parses, because all valid steps consume positive
lengths and the final cursor equals L. No QRAM assumption.

The fixed plan represents nested rows, salts and pruned digest words.
It assumes verifier-owned public dimensions, query count and sibling
count. The circuit's fixed schedule has no data-dependent branches.
This does not yet cover a superposition of different query-set shapes:
derive the boundary sibling count from coherent frontier geometry or
implement bounded activity slots and validate all lengths coherently.
The actual Rust fixture integration and native acceptance equivalence
remain open. The parser uses canonical varints, not yet all encodings
the upstream decoder might accept. Montgomery residues are not yet
converted to canonical hash words. This does not authenticate Merkle
paths, prove CPB, extract a witness, or establish RBR/QROM or PQ128.

Gate stream is flattened lazily; cursor gate templates are cached and
scratch reused. Resource use is still large (linear scan per field).
Bounded research limits: 4096 memory bytes, 2000 plan items. Not a
production parser or a full-size financial proof implementation.

Local smoke validates the outer composition using a tiny mock cursor.
CI exercises actual Postcard cursor gates on a nested synthetic shape
and malformed inputs. No change to operational verifier or proof format.
