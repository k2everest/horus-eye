# Native MMCS MultiExtract and first RRBR knowledge-state reduction

Research only; HOLD_NO_GO. Reference: Chiesa, Di, Hu, Zheng,
How to Prove Post-Quantum Security for Succinct Non-Interactive Reductions,
ePrint 2025/2166 revision 2026-03-02, Definitions 3.5/3.6, Theorem 8.4,
Section 8.3. https://eprint.iacr.org/2025/2166

## 1. MultiExtract and Open reference implementation

Unlike the previous verifier-based path extractor, the new Rust
native_multi_extract receives only a finite function database of
tagged hash input/output pairs, native caps and verifier-owned dimensions.
It never receives a proof, prover data, random seeds, or queries a hash.
For each cap coordinate it walks top-down, reversing the mixed-height
injection before the binary merge, then decoding each salted leaf group.
The unique Montgomery field encoding is decoded by actual BabyBear
Postcard deserialization, checking the odd half-word is zero. Select
lexicographically first input on a collision; a missing or malformed
preimage yields an undefined row. Return partial messages and a trapdoor
containing salts and sibling vectors. This defines a deterministic
function on the database basis. The bounded implementation is test-only,
supports powers of two, positive widths and all matrix heights >=
number of cap roots. It is not a scalable quantum circuit.

Open takes the trapdoor only, preserves order and duplicates, rejects
unavailable rows and emits the same compact frontier order as pinned
Plonky3 (level, ascending parent, missing child). All supplied rows
are derived from the same deterministic traversal so projected shared
rows agree. The algebraic check invariant: for each recovered row,
the leaf preimage and each ordered merge/injection preimage occur in D
with its required digest, with terminal cap equal to the public root.
Inductively the database-based Check of that row accepts. Open of a
subset prunes repeated siblings without changing any such dependency.
For a collision-free database containing all dependency entries of a
valid opening, the reverse walk must choose those entries; therefore
the extracted row equals the opened row. This argument does not assume
collision resistance of a concrete hash, but it does require the
database-based Check to succeed (not merely concrete SHA512 Check).
A database may omit entries, so extraction is partial, not a promise
to recover unopened data.

Rust regression uses actual audited Plonky3 commits, independently
salted five base batches and one actual ExtensionMmcs batch. Extension
rows are flattened by the upstream adapter into base coordinates,
then reconstructed with E::reconstitute_from_base before native Check.
Compare generated proof and rows to actual open_multi_batch and
verify_multi_batch, with mixed heights, reordered/duplicate queries,
whole domains, missing database and tampered proof. This is synthetic
family coverage, not recording all caps from a full WiredAir proof.
Native CI pending. The general implementation is in test code, not an
online hook or the theorem's coherent oracle.

## 2. Theorem 8.4 obligations still outstanding

The paper needs an admissible multi-extractor and an OutputIO/CheckIO
representation that agrees with Check for arbitrary oracle tables,
offline correctness on the good database partition, and correctness
of Open of every extracted domain for arbitrary databases. Above
gives the classical dependency argument for the restricted native
geometry and honest/native regression; a total database CheckIO
implementation and full acceptance equivalence (including malformed
encodings) remain to be constructed. Native hash tags share an oracle;
paper's independent-index oracle model requires explicit embedding
or a generalization. The output, not only its row, includes a trapdoor,
so online stability must cover salts and all trapdoor fields.
Coherent extraction, online partition instability and the four
concrete error terms have not been bounded for this MMCS.
Do not substitute the previous fixed-tuple CPB coefficient.

## 3. Knowledge state, first verifier challenge

Use exact relation (delta=0), trivial output witness for the local
lookup reduction. Statement is the trusted public Boolean circuit,
not a commitment or a claimed witness digest. Input witness w consists
of all wire bits, including constants 0/1. R(x,w) checks each gate.

For a complete unrandomized execution trace T of two columns, define
Local(T) to enforce row Booleanity, equality gates, padding b=0,
and input pins. Define W(T) by reading one table source per wire:
gate-derived z for a producing gate or a from the trusted input row.
Define signed integer discrepancy Delta_T(i,b) as the number of
active reads of (wire id,bit), including the gate z read, minus its
trusted multiplicity times the unique table value. This is exactly
the signed key multiset of WiredAir's lookup bus before compression.

If Local(T) and Delta_T=0 then W(T) satisfies every gate: each
positive read multiplicity must occur at that unique table value.
No modular cancellation assumption is needed at this step. Total
read and table mass is 3*gates < p, as enforced by PublicProgram,
so every nonzero signed multiplicity remains nonzero in BabyBear.

Define the following first-round candidate knowledge state:
K_empty(x,w)=R(x,w);
K_before_lookup(x,T,w)=R(x,w) (prover move cannot revive invalid w);
K_after_lookup(x,T,alpha,beta,w')=Local(T) AND
    sum Delta_T(i,b)/(alpha-beta*i-b)=0, with no zero denominators
    on the nonzero discrepancy support.
E_lookup(x,T,alpha,beta,w')=W(T), or a fixed invalid witness on
malformed T. This state ignores w' intentionally: the full trace
contains the knowledge for this subrelation. The Rust implementation
computes both the signed discrepancy and actual extension-field
rational predicate; the witness extraction is deterministic linear
in trusted trace size. This is an exact first-step function for a
subprotocol, not the full IOP verifier.

For fixed malformed T, Local rejects. For fixed Local(T) with
invalid W(T), Delta is nonzero. Distinct keys with same id and
different bit never collide after compression beta*i+b. Distinct ids
give at most one beta per pair. With s nonzero keys the bad beta
set has size <= s(s-1)/2. On other beta values the rational numerator
is nonzero (simple-pole residues nonzero), degree <=s-1 in alpha.
Thus for independent uniform alpha,beta in E the false-to-true
probability of this subrelation is at most
min(1, [s(s-1)/2+s-1]/|E|).
Use a tighter wire-specific collision count if needed. This is
not the final LogUp permutation proof: native cleared-denominator
constraints can have poles, including keys with zero net discrepancy,
and all native active/inactive denominator constraints and terminal
conditions must be connected to this rational predicate. A pole union
bound and actual challenge distribution are additional obligations.
The quantifier is over every possible successor witness, not just
honest trace, and here the predicate ignores that witness.

## 4. Full KState construction remains incomplete

The actual main commitment is to masked LDE rows; MultiExtract
does not yet recover execution-domain T from arbitrary partial
vectors. Need codeword proximity / polynomial decoding and binding
through FRI. Establish backwards extractors and state functions for
the following reductions, with the witness being the decoded
polynomial/trace obligations of that stage:

- LogUp permutation and terminal: show all local recurrence and
  denominator identities imply the rational predicate above.
- ALI rho: random combination of fixed constraint residual
  polynomials; bad event if nonzero vector cancels.
- quotient/zeta: degree bound and vanishing-polynomial identity;
  reject a false OOD equality except bounded roots.
- PCS batching gamma and DEEP: extraction of individual polynomial
  claims from the combined codeword, degree/proximity and hiding.
- each FRI beta: relaxed knowledge extractor for fold and
  proximity, not just low-degree soundness; final polynomial/query
  terminal must be iff actual IOP verification.
- backwards composition produces the original wire witness and
  checks the actual financial relation. No proof that these
  remaining predicates satisfy Definition 3.6 yet.

A faithful KState must meet exact initial and final relations and
prover monotonicity, with quantified verifier escape probabilities.
A boolean state machine of observed challenge labels is not a
knowledge proof. The concrete first-step code and candidate above
are the only new algebraic transition here. No RRBR, PQSR, full
QROM, privacy or PQ128 certification. No production changes.

## Follow-up: independent native database Check

native_database_check implements bottom-up native verification against a
finite function table, with no SHA512 calls. It consumes the actual
compact proof, validates all dimensions, salts, projected duplicate
rows and exact frontier exhaustion, then checks final cap entries.
It returns the ordered input/output dependency transcript. Tests compare
it with native concrete Check, reject mutated siblings and a missing
database, and recover an opening from only its checked dependency
records. The output transcript is generated adaptively from D: the
next node input depends on the preceding digest. It is NOT yet the
nonadaptive OutputIO required by Theorem 8.4. A possible solution is
an augmented witness carrying all intermediate digests, plus a reduction
from the original pruned format; no protocol change or equivalence
claim for that transformation has been made. The test covers bounded
canonical shapes with no matrix height below the actual cap size.
