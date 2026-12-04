# Reversible bounded MMCS cursor

Research only; HOLD_NO_GO.

The cursor uses a fixed public memory capacity and an address register of
ceil(log2(capacity+1)) bits. A fixed scan computes equality with every
possible starting byte, loads a zero-padded decoding window by Toffoli,
and invokes the existing reversible Postcard primitive gate circuit.
The actual decoded length is checked against the end of memory, not just
against the padded window. An optional public expected value enforces
vector lengths. The next cursor and decoded value are XOR-copied only
if valid. All lookup, decoder, comparison and arithmetic scratch is
uncomputed. Invalid output is all zero. The circuit preserves memory
and address. There is no QRAM assumption, and no address measurement.
The fixed scan is expensive; this is a bounded research construction,
not optimized for multi-megabyte proofs.

The fixed-shape nested plan models the actual postcard tuple (rows,
(salts, PrunedMerklePaths)): outer query vectors, matrix vectors,
row widths, fixed four-byte Montgomery residues, then a vector of
eight-varint sibling digest words. The verifier-owned dimensions,
query count and sibling count are public inputs to the plan. The
current basis evaluator composes individual cursor oracles in public
order, retains intermediate cursors, and tests the reverse sweep.
Its classical validity masking and output collection are not yet an
emitted reversible composition. It tests a reduced synthetic fixture,
not actual native bytes. To complete a coherent native parser, emit
the whole fixed schedule with retained intermediate validity and
cursor wires, copy masked output then reverse all operations; derive
sibling count from coherent query geometry, or pad bounded slots with
coherent activity; verify canonical upstream acceptance; integrate
actual native fixture and Montgomery conversion. No claim that
variable-length proof parsing, quantum CPB, RBR or PQ128 is complete.

CI runs the primitive-integrated tests via the existing QROM glob.
Local smoke uses a toy decoder solely for address and uncompute checks.
No consensus, financial circuit, cryptographic parameters or release gate changed.
