# Reversible financial prover laboratory

Research only. The lab distinguishes the following stages.

| Stage | Executable check | Scope |
|---|---|---|
| Financial assignment, acceptance and main trace | X, CX and CCX in forward and inverse order | All six SHA-512 calls on the 1×1 fixture |
| Masked main LDE and salted Merkle cap | Invertible field operations and digest-XOR calls | All ten columns and eight subtrees |
| LogUp challenges | Bounded digest-XOR and word operations checked against both native transcript drivers | First two E8 draws only |
| LogUp permutation witness | Reversible field additions checked against native generation | Four E8 columns and the terminal |
| Native proof and verification | Repeated classical proving with private coins held fixed | Bounded V1 in ordinary CI, full V2 requires the memory screen |

A reversible STARK implementation through the serialized receipt is still
open. The remaining stages include the permutation commitment, quotient
prover, later transcript rounds, FRI opening prover and Postcard encoder.
The classical replay does not implement the inverse of those computations.

## Reproduce from the repository root

Use Node 24 and the pinned Rust dependencies for native tests. The harness
generates synthetic inputs. It accepts no private witness or RNG seed.

```sh
cd aegis-flow/experiments/pq128/v4
node --test reversible-financial-prover.test.mjs
node run-reversible-financial.mjs --circuit
node run-reversible-financial.mjs --native-trace
node run-reversible-financial.mjs --main-commit
node run-reversible-financial.mjs --full-replay
```

The modes are cumulative. Native trace mode compares the complete data
and runs a prefix proof. Main commitment mode includes the lookup phase and screens
for 6 GiB available on Linux. The extension alone needs 2.5 GiB and the reusable digest tree
1 GiB. The reference subtree comparison allocates temporary salts and
digest layers separately. Public preprocessing uses a second LDE after
the main matrix has been released. The LogUp run compares two 512 MiB
matrices after both extended matrices have been released. Full replay uses the existing six-hash capacity
screen before creating the private files and before the expensive steps.
A capacity refusal exits 78. These screens are engineering estimates.

All files for the Rust bridge live in a private temporary directory and
are removed in a finally block. The lab never exports a receipt, witness,
masked matrix, opening or random tape. It makes no claim of secure erasure
of host copies or temporary data after abrupt process termination.

## Boolean computation

The public V2 program is rebuilt from the pinned statement. Only named
input bits are loaded. Their offsets can occur between gates. The first
two wires start clean and X sets the one pin. AND uses one CCX, XOR uses
two CX, and NOT uses X and CX into a fresh destination. Each equality
writes 1 XOR a XOR b to its own flag. Prefix products of flags compute the
conjunction. No equality writes to the zero pin.

The trace uses the exact two-column WiredAir layout. Gate rows copy a and
b, and input rows copy each non-produced wire in ascending order into a.
All remaining slots stay zero. The representation uses one bit per field
element because both columns take only the values zero and one. Rust checks
each element after conversion to BabyBear. Comparison with the prior
assignment generator is separate test instrumentation.

Let F be that forward stream. Apply F, XOR its conjunction into a separate
bit, then apply the exact reverse stream. On clean workspace this returns
the original input and flips the target iff the relation holds. The
identity extends linearly to superpositions because all three gates are
phase-free permutations. Keeping the result can entangle it with the
input. This does not restore an arbitrary prover after measurement.

The canonical one-leaf fixture has 2,720 input bits, 3,062,634 public
instructions, 2,650 equalities, 4,194,304 trace rows and 11,456,614 total
logical bit positions. The complete cycle takes 72,884 X, 20,160,875 CX
and 2,144,328 CCX. These counts exclude host serialization, preparation of
the original bit inputs and the native backend.

## Masked main commitment

For trace height h, the pinned HidingFriPcs interleaves the two trace
columns with random rows and adds eight random codewords. The resulting
matrix has height 2h and width ten. Freeze the sampled field elements as
input controls. With subgroup shift one, the extension is inverse DFT,
zero extension, coset DFT at the field generator, then row bit reversal.
The inverse reverses rows again, computes coset inverse DFT, checks every
high coefficient is zero before removing padding, and applies the original
DFT. It must recover every masked element and both private columns.

The 2^26 extended rows are partitioned into eight aligned subtrees. For
each, XOR salted leaf digests into clean slots, XOR each node digest into
its parent, copy the root, then reverse the node sequence and cancel the
leaves using exactly the original salts. All tree slots must be zero
before reuse. Two cursors replay the same private tape for one synthetic
matrix only. A run uses 2(2·2^26−8) = 268,435,440 digest-XOR operations,
excluding the independent comparison. These are ideal operation counts.
The host implementation samples and hashes classically. Neither the RNG
nor field arithmetic is compiled into elementary quantum gates.

A separate Plonky3 hiding MMCS instance reconstructs every subtree root
over the same extended matrix with a continuous salt stream. The 4,096-row
test additionally compares all roots against an unsplit HidingFriPcs
commitment starting at the original trace. The large comparison shares
the LDE and never materializes an unsplit native tree.

## Drawing the first lookup challenges

The retained eight main roots feed both native batch transcript drivers.
Public preprocessing interleaves zero rows and derives its salt stream
from the program digest alone. The small test cross-checks the eight
public roots with an unsplit ProverData commitment. Both transcript drivers
stop after sampling the first lookup pair. Neither driver verifies a whole
proof at this point.

A separate simulator encodes the pinned shape, extended degree, main cap,
public values and preprocessing cap. It uses the native domain separator,
zero lookup grinding and the same SHA-512 hash domain. Eight digest-XOR
calls build a chain. The sampler reads bytes from the end of each digest
and masks each little-endian candidate to 31 bits. A reversible counter
ranks accepted words. Each of the 128 candidates visits every output
slot to select the first 16 canonical BabyBear elements. The resulting
two E8 elements become the effective one-bus pair `(alpha + beta², beta)`.
The inverse scan restores the counter and word slots, then eight more
digest-XOR calls erase the chain. The test rejects exhaustion and requires
agreement with both native drivers. This bounded experiment leaves the
native unbounded rejection loop unchanged.

## LogUp field operations

With fixed challenges `(s, beta)`, let `d = s - beta*i` for wire ID i.
Precompute both reciprocal values using only the public IDs and challenges.
For a Boolean wire value b, its reciprocal is exactly

    1/(d-b) = u + b*v,    u = 1/d,    v = 1/(d-1) - u.

The experiment stops if either denominator is zero. These coefficients
are classical controls. No secret bit indexes the coefficient table.
The packed layout is checked against the AIR and must group the four
interactions in lengths 2, 1, 1. One field register holds the sum before
the current row. Copy it by addition into column zero. Add the two input
fractions to column one, the gate output to column two and the negative
multiplicity-weighted table contribution to column three. Add the three
columns to the carry. Traverse rows backwards to undo each addition in
reverse order, recovering the preceding carry before clearing column zero.

The full comparison checks all 16,777,216 E8 elements and the terminal
against LogUpGadget.generate_permutation before checking that the entire
workspace returns to zero. The small test also starts with nonzero register
contents. Public table setup, native comparisons and validation are host
operations. The lab checks stage boundaries independently, with the main
roots preserved across stages. It does not compose a coherent circuit
from private input to receipt or quantify quantum state restoration.

## Native proof replay

Only Rust tests can hold two fresh OS-derived private seeds across two
calls on the same program and assignment. Ordinary proving still draws
fresh entropy and public preprocessing uses its own program-derived
randomness. The verifier reconstructs preprocessing independently for
each receipt. The first two full serializations must match byte for byte.
XORing the length and bytes into a nonzero buffer twice must restore it.
A third run with fresh private randomness must produce another verified,
different serialization.

The ordinary native comparison uses only the first 2,048 gates of the
financial trace in a generic V1 program with 4,096 rows. This proof is
ineligible for financial admission. The opt-in V2 replay covers the whole
V2 program, subject to successful execution. Even then the receipt XOR
interface establishes classical repeatability on those inputs, without
a gate-level inverse for the internals or a PQ128 claim.
