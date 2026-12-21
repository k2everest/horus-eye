# Reversible financial prover laboratory

Research only. The lab distinguishes three kinds of evidence.

| Stage | Executable check | Scope |
|---|---|---|
| Financial assignment, acceptance and main trace | X, CX and CCX in forward and inverse order | All six SHA-512 calls on the 1×1 fixture |
| Masked main LDE and salted Merkle cap | Invertible field operations and digest-XOR calls | All ten columns and eight subtrees |
| Native proof and verification | Repeated classical proving with private coins held fixed | Bounded V1 in ordinary CI, full V2 requires the memory screen |

A reversible STARK implementation through the serialized receipt is still
open. In particular this lab has no reversible LogUp witness builder,
quotient prover, transcript sampler, FRI opening prover or Postcard encoder.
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
and runs a prefix proof. Main commitment mode screens for 6 GiB available
on Linux. The extension alone needs 2.5 GiB and the reusable digest tree
1 GiB. The reference subtree comparison allocates temporary salts and
digest layers separately. Full replay uses the existing six-hash capacity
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
