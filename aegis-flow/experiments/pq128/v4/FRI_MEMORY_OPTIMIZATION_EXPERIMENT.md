# Aegis PQ128: FRI/PCS peak memory experiment (research only)

Status: **not yet a proven memory reduction**. Keep `HOLD_NO_GO`.

## Known measured inputs

An EC2 64-GiB host completed one native SHA-512 WiredAir+LogUp proof
(November 28, 2026), 271,736 Boolean gates, 524,288 trace rows,
20,803,644 KiB maximum native RSS and 70.75 seconds native wall time.
Its proof verified; this is not the complete financial relation or PQ128.
The subsequent compact 2-column AIR also proved and verified but remained
near 20 GiB process RSS. Reducing matrix columns was therefore
insufficient to establish meaningful peak-memory savings.

Full 1-in/1-out public financial circuit: 3,062,634 gates and
4,194,304 rows (8x the one-hash height). The published 239-GiB screening
threshold is deliberately only a conservative engineering heuristic, not
a measured or proven upper bound. Do **not** override the gate on a 64-GiB
instance on the basis of allocator tuning alone.

## Audited upstream memory pressure sites

Pinned Plonky3 0.8.0:
- `fri/src/hiding_pcs.rs`, `HidingFriPcs::commit`: creates a randomized
  2N-row evaluation matrix with additional independent codewords, then
  calls the inner FRI PCS commitment.
- `fri/src/two_adic_pcs.rs`, `TwoAdicFriPcs::commit`: extends the
  evaluations to the FRI blowup domain, bit-reverses and materializes
  row-major matrices held by the MMCS.
- `fri/src/two_adic_pcs.rs`, `TwoAdicFriPcs::open`: computes
  `inv_denoms` for each unique opening point, adjusted barycentric
  weights, rowwise compressed polynomials and `reduced_openings`.
- `fri/src/prover.rs`, `prove_fri`: retains committed folding-round
  prover data until sampled query paths are opened.
- `batch-stark/src/prover.rs`: builds main trace, lookup permutation and
  quotient commitment batches, and invokes PCS opening.

These are **allocation sites identified from source code**, not a
measured causal attribution of the observed 20-GiB peak. Changing these
buffers may modify proof values, query-ordering, randomness or opening
soundness; do not patch upstream arithmetic without a trusted differential
prove/verify test, adversarial transcript tests and separate audit.

## Low-risk trial implemented

`benchmark-sha512-memory.sh --compare` runs four independent
prove/verify executions of exactly the same one-SHA512 program:

1. glibc, `MALLOC_ARENA_MAX=2`, Rayon=2;
2. same with glibc `malloc_trim(0)` **after** public preprocessing;
3. glibc, Rayon=1;
4. jemalloc, two arenas, fast decay, Rayon=2.

`malloc_trim` is opt-in and only attempts to release already freed heap
pages. No gate relation, hash, PCS, hiding randomness, FRI rate, query
count, field, transcript or verifier rule is altered.

`sha512-memory-phases.mjs` analyzes `VmRSS`, `VmHWM`,
`RssAnon`, `RssFile`, `VmSwap` and `VmData` samples by prover stage.
The script records `work/sha512-allocator-comparison/comparison.json`
and `*-phases.json` for each mode. All four native receipts must
successfully verify; the comparison refuses mismatched public-program
SHA-512 digests.

Only select a memory mode from measured **native** RSS and total wall
time. If the improvement is marginal, the next engineering task is an
audited upstream PCS/FRI memory-lifetime refactor (for example,
denominator-cache reuse and avoiding simultaneous LDE copies), with
the exact same security parameters. No reduction of the 239-GiB
financial proof memory screen is permitted without completed measured
financial proving or a defensible reviewed capacity model.


## Phase 2 — actual isolated PCS/FRI structural refactor

The first four-mode benchmark (EC2 64 GiB) showed no material
allocation improvement: native one-SHA512 peak stayed near 20 GiB.
So merely changing glibc/jemalloc/Rayon cannot qualify full six-SHA512.

A new experimental runner patches the **installed crates.io p3-fri
0.8.0** into an isolated working directory, never touching the original
Cargo registry or the application's default dependencies:

- In HidingFriPcs::commit, commit/expand each hidden matrix as it is
  randomized, instead of accumulating every randomized matrix in a
  temporary Vec before passing the batch to the inner PCS.
- In HidingFriPcs::commit_preprocessing, use the same lazy streaming
  approach for deterministic public zero-padding.
- In TwoAdicFriPcs::open / compute_inverse_denominators, avoid
  materializing the complete denominator-input Vec alongside the
  inverse-output Vec. Montgomery prefix/suffix batch inversion is
  preserved with 1,024-element parallel chunks.

These changes preserve the function order for each matrix, the RNG,
the committed polynomial values, and the algebraic inverse identities.
This is a **source-level hypothesis**, not established semantic or
transcript equivalence until the patched Plonky3 prover and verifier pass.

Preparation requires Cargo to fetch the pinned crate. Then use:

    bash aegis-flow/experiments/pq128/v4/plonky3/scripts/test-fri-memory-overlay.sh --smoke

This independently compiles the patched dependency and exercises native
WiredAir/LogUp proof, verification and adversarial tests. An isolated CI
job runs this smoke test. It must be green before requesting the
high-memory experiment. On the 64-GiB EC2, to include a full one-SHA512
memory benchmark in a fresh work directory, use **directly**, not after
--smoke in the same work directory:

    bash aegis-flow/experiments/pq128/v4/plonky3/scripts/test-fri-memory-overlay.sh --one-sha512

The runner emits work/sha512-pcs-fri-memory-patched-profile.json and,
when the baseline exists, work/sha512-pcs-fri-memory-delta.json.
Both prove and independent verification are required. This experiment
**does not bypass** the existing capacity filter for six SHA-512 and
does not prove 128-bit quantum soundness, ZK or knowledge extraction.
