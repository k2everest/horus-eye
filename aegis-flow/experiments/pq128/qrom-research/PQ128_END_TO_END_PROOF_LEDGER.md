# Aegis PQ128 — end-to-end financial and quantum security proof ledger

Updated: 2026-11-28. Branch: `audit/pq128-rbr-conservative-regimes`.
**Status: HOLD_NO_GO. This is a proof-obligation ledger, not a PQ128 certificate.**

## Security target V1 (2026-12-07)

The lifetime experiment covers up to 2^32 adaptive receipt attempts.
For soundness the bad event is at least one acceptance of a false
canonical financial statement. Knowledge requires a specified efficient
extractor and bounds the probability of at least one acceptance without
extraction of a witness for that same statement in its coupled
experiment. Privacy uses the absolute
difference in the probability of a distinguisher output between the
real and simulated views with the same declared leakage. Each claim
needs its own bound and hypotheses.

The work-factor target allows 2^128 elementary gates and 2^128 total
oracle calls and sets the error ceiling at 1/2. A separate residual
target uses the same gate allowance, 2^64 total oracle calls and an
error ceiling of 2^-128. Count adversary, honest protocol, extraction,
restoration and other reduction queries against one global cap. The
gate count requires a concrete cost model and a resource bound for
the actual construction. The ideal oracle and its concrete hash
instantiation are distinct assumptions.

The executable [target and budget](pq128-security-target.mjs) publishes
both profiles. Its conditional calculator covers the knowledge game.
It requires an explicit bound and multiplicity for every modeled step.
It sums probability bounds and composes adjacent changes in square roots
of probabilities by the triangle inequality, with upward rounding on
integers. All terms in one calculation share an explicit scope:

- For `per_attempt`, each hybrid must establish its bound uniformly
  over every reachable prior history and residual adversary state.
  The calculator composes one attempt and then applies the union bound
  across the declared number of adaptive attempts. For 2^32 attempts,
  a per-attempt bound of 2^-128 gives a lifetime upper bound of 2^-96.
- For `whole_lifetime`, each hybrid already addresses the event of any
  failed extraction over the declared attempts. Enter multiplicities
  over that lifetime. There is no additional per-attempt factor.

Query and gate counts in both modes are totals over the entire coupled
experiment. A conditional numeric pass describes the input scenario.
The uniformity of a per-attempt bound, the scope of a lifetime theorem,
extractor efficiency, and separate bounds for soundness and privacy
remain proof obligations. Unknown costs and reductions remain unfilled.

The fixed-word terminal screen now searches the query count using
exact comparisons. For the reference 2^26 evaluation domain and
336-bit intermediate threshold, E12 and E16 need 944 queries for
the fold and terminal terms together. The E8 fold term alone exceeds
that budget. These are conditional bounds for the reference schedule.
A knowledge bound still needs consistent commitment-time snapshots,
native CheckIO, the remaining algebraic terms and quantum restoration.

## 1. Exact statement and computational language

For the single-input/single-output synthetic fixture with one anchored
leaf, let `x` be the canonical public statement. It contains network
and asset identifiers, anchor root and leaf count, input/output note
commitments, nullifier, fee and transaction binding. Let `P(x)`
be the trusted, deterministic, independently rebuilt Boolean program
(`AEGIS_V4_BOOLEAN_PROGRAM_V2`) produced by
`v4/single-transfer-circuit.mjs`.

Define the *Boolean circuit language*
`L_P = { x | there exists w in {0,1}^N(x) with P(x)(w)=0 }`.
The private witness `w` consists of bits of note values, ownership
secret, randomness, nullifier preimages, and Merkle membership
authentication. The program encodes six SHA-512 hashes and the
applicable financial equations. The constructor also checks that
amounts are positive and fit within 53 bits, that the fee plus output
equals input, and that commitments/nullifiers/authentication match x.

**Scope caveat:** six SHA-512 calls applies to this *one-leaf*
configuration. `constraints/transfer.mjs` adds one `treeNodeHashBits`
per Merkle depth level; a deployment with a larger membership tree
has a different, larger circuit. The one-leaf fixture is not
independent evidence for deployed-set anonymity or arbitrary Merkle
paths.

## 2. Classical fixed-oracle Boolean lemma: conditional only

Let a *fixed* authenticated public program `P(x)` have one
producing gate per noninput wire, one canonical lookup-table source
per wire, and program-fixed multiplicities. The `WiredAir` enforces:
each private `a,b` bit is Boolean; each gate's derived output z
satisfies AND, XOR, NOT or EQ; the constant wires 0 and 1 are fixed;
and the LogUp wire bus compares the multisets of reads
(wire ID, bit) with the canonical table entries,
with correct fixed multiplicities.

**Lemma, under exact multiset equality:** all wire references of a
used wire carry its one canonical table bit; each gate's output
agrees with its Boolean equation; therefore the recovered assignment
satisfies `P(x)`. The proof is elementary: table-entry uniqueness,
matching key multiplicities and gate equations imply all referenced
bits are consistent; the fixed 0/1 pins initialize constants.
The compiled six-SHA512 statement then follows provided the circuit
compiler's SHA-512 and financial semantics are themselves correct.

This lemma DOES NOT establish the cryptographic prerequisites:
LogUp multiset equality is not exact merely because a sampled
challenge passed; PCS/FRI binding and low-degree testing are
probabilistic; and the formal quantum extractor must supply a
*single coherent assignment* rather than different acceptable
answers to different challenge positions. This is the essential
missing bridge between local algebra and proof of knowledge.

## 3. Actual protocol round-state obligations

The native `p3-batch-stark` 0.8.0 prover and `WiredAir`
instantiate the following public-coin/Fiat–Shamir sequence.
We need explicit state restoration and bad-event arguments *for these
actual messages*:

| State | Committed objects and transition | Missing quantum assertion |
|---|---|---|
| S0 | Trusted statement `x`, public `P(x)`, deterministic program preprocessing commitment | Independent and immutable authentication of `(x,P(x))` |
| S1 | Salted main trace MMCS commitment; lookup challenge pair sampled after commitment | Online/collapsing binding of the trace oracle before challenges |
| S2 | LogUp permutation commitment and terminal; challenge `alpha` | Consistent opening/extraction of main + permutation oracle and nonzero denominators |
| S3 | Quotient LDE chunks and hiding/randomization commitments; out-of-domain challenge `zeta` | ALI/DEEP degree/proximity reduction with actual ZK mask degrees |
| S4 | Claimed OOD openings; batch challenge `gamma` | Pre-gamma fixed-oracle discrepancies and authentic height-specific gamma coefficient ladders |
| S5 | FRI folding commitments/challenges, query points and salted MMCS proofs | RBR proximity/knowledge extraction under adaptive quantum access and all authenticated openings |
| S6 | Financial facade independently recompiles `P(x)` and checks final native verifier outcome | An extractor yielding a financial witness for x with quantified knowledge error |

The fixed-oracle gamma root bound in
`NATIVE_PCS_GAMMA_FIXED_ORACLE_LEMMA.md` is a conditional algebraic
lemma: `Pr[P_(h,X)(gamma)=0] <= deg(P_(h,X))/|E|`.
For query indices sampled later and possibly correlated with gamma,
a union over *all candidate positions* is needed. Crucially, the
discrepancy polynomial must be fixed before gamma and nonzero.
The present repository has not demonstrated that quantum-adaptive
commitments satisfy this hypothesis.

The WiredAir audit reconstructs the MMCS inventory from the observed
query indices and the verified opening geometry. In the three-gate E8
fixture, five PCS inputs and thirteen FRI folds give 18 multiproof
batches and 5,760 row slots before deduplication. The audit checks the
distinct rows at each commitment height, the quotient matrix count,
and the public preprocessing commitment. Adaptive quantum extraction
and state restoration still need their own multiplicities and costs.

## 4. Four independent security claims

**(A) Statistical/computational soundness.** For every adversarial
prover and false public statement `x` outside `L_P`, bound
`Pr[V(x,proof)=1]`. Quantify actual ALI/DEEP, LogUp, PCS batching,
FRI/list-decoding, salts, transcript and Merkle authentication losses
under the chosen security model. An estimator's UDR terms are not a
full quantum theorem.

**(B) Knowledge soundness.** Construct a quantum-compatible
polynomial-time extractor `Ext^{P*}` such that any
adversary producing an accepted proof with nonnegligible probability
yields *one single witness* `w` satisfying `P(x)(w)=0`,
with exact query/time/error accounting. Existence of honest witnesses
or successful tests does NOT establish this; the required
round-by-round knowledge state function for the actual
WiredAir+LogUp+HidingFriPcs remains unproved.

**(C) Zero knowledge and unlinkability.** Define distributions of
the *complete* public transcript for all pairs of valid private
witnesses `w0,w1` for the same public `x`, and provide an efficient
simulator or a composable indistinguishability reduction under
quantum access. Measure revealing effects from Merkle query
openings, public commitments, deterministic preprocessing, note and
nullifier metadata, network state, repeated transactions and
adversarially chosen statements. HidingFriPcs random masks alone
do not prove this coin's ZK, anonymity or unlinkability. The
one-leaf Merkle fixture offers no index privacy.

**(D) QROM soundness / BCS transformation.** Instantiate a
published theorem with an IOP satisfying its *exact* round-by-round
hypotheses, quantum-collapsing/binding oracles, and a global budget
for every quantum random-oracle call across all receipts, subproofs,
Merkle commitments and Fiat–Shamir challenges. SHA-512's real
compression function is not an ideal random oracle by fiat.

The security proofs for (A), (B), (C) and (D) are **not completed**.
A single successful end-to-end native STARK proves the system is
executable and accepts a particular honest instance, not any
universal adversarial statement above.

## 5. Quantitative QROM budget: no automatic 128-bit residual

For the *conditional* two-term CMS-style research expression:

```text
Adv_QROM <= C_RBR * Q^2 * epsilon_RBR
          + C_hash * Q^3 / 2^lambda
          + additional unproved events
```

Evaluate each contribution separately. The executable file
`qrom-global-budget.mjs` assumes those two terms *only* and keeps
every theorem-application flag false.

For `lambda=512, Q=2^128, C_hash=1`, the hash term **alone**
equals `2^-128`. Adding any positive other term violates a strict
total upper bound `<= 2^-128`. If instead `C_hash=2^80`, that
term alone is `2^-48`. Thus the current arithmetic reduction
does not have enough margin to certify 128-bit *residual adversarial
advantage* at the full `2^128`-query budget. This does not constitute
an attack and does not preclude a tighter theorem or different
well-justified security game.

For a *hypothetical* `Q=2^64`, `epsilon_RBR=2^-425`, and
`C_RBR=C_hash=2^80`, the two terms are `2^-217` and `2^-240`,
which pass this numeric screen but remain wholly **conditional**
on establishing the real RBR, constants, quantum hash assumptions
and other error terms.

The native E8 configuration retains an externally assumed
170-bit collision-strength cap in its interactive estimator.
Even if one conditionally used `epsilon_RBR=2^-170` at `Q=2^64`,
the first term would offer only `170 - 128 = 42` bits before
unmodeled constants. Thus an honest E8 proof does not, by
itself, meet the research QROM target.

The actual native financial prover currently uses BabyBear extension
degree **8**, whereas degree **16** and 512 queries are still
separate research candidates. Candidate numerical FRI strength
must not be assigned to the currently deployed E8 protocol.

## 6. Operational six-SHA512 milestone

To close the engineering milestone, produce:
- The exact single-proof financial Boolean program and private
  assignment for a synthetic statement; six SHA-512 calls, ownership,
  nullifier, one-leaf Merkle root and balance checked in the **same**
  proof, not six unrelated proofs.
- Native STARK prover exit 0; real peak RSS, CPU and elapsed time
  measured; a retained public proof and program digest.
- An independently recompiled public program and independently
  pinned native verifier accepting the proof.
- Negative tests: changed fee/statement digest/program binding,
  malformed witness, transcript or proof tampering must fail.
- A reproducible EC2 evidence bundle with hashes, version and
  security disclaimer; **no private witness published**.

The current 64-GiB EC2 **has not completed** the entire proof and
the 239-GiB screening threshold is an empirical extrapolation, not a
security bound. The new prefix-only scaling pilot is deliberately
outside this milestone: it is not a valid financial receipt.
A large-machine run may be needed if the slope cannot be reduced.

On GitHub Actions, dispatch **Aegis STARK and persistent state**
from `main` with `financial_mode=preflight` to publish circuit geometry
and host eligibility. Use `financial_mode=prove` to require a verified
receipt artifact. The repository variable `AEGIS_SHA512_HIGHMEM_RUNNER`
can name an existing larger runner for the manual proof. The default
hosted runner still reports the measured capacity and fails a proof
request when it cannot publish the verified receipt. The research script
`v4/run-six-sha512-highmem.sh --prove` supports running on a separate
eligible Linux host from the same pinned checkout.

## 7. Publications and non-transferable premises

- Chiesa, Manohar, Spooner, *Succinct Arguments in the Quantum
  Random Oracle Model*, ePrint 2019/834:
  https://eprint.iacr.org/2019/834
  (RBR soundness-dependent QROM argument, not an automatic
  proof of this particular LogUp/PCS quantum extractor).
- Chiesa et al., *Quantum Rewinding for IOP-Based Succinct
  Arguments*, ePrint 2025/947:
  https://eprint.iacr.org/2025/947
  (quantum-rewinding techniques do not immediately supply the
  state function for these protocol messages).
- Bootle, Chiesa, Marty, *Round-by-Round Knowledge Soundness for
  Linear-Time IOPs* (2026):
  https://infoscience.epfl.ch/entities/publication/a07668f8-bc32-4ea8-9038-860eaefa69e3
  (the theorem concerns specified linear-time IOP constructions;
  no result transfers automatically to WiredAir+LogUp+HidingFriPcs).

**Final status: HOLD_NO_GO — operational full proof pending;
QROM soundness, coherent quantum knowledge extraction and complete
privacy/unlinkability proofs pending.**
