# Aegis PQ128 — Plonky3 quotient and FRI early-release experiment

## Proven baseline (November 28, 2026)

Native one-SHA512 WiredAir + LogUp Plonky3 prove/verify succeeded on
the 64-GiB AWS host. Its native process consumed about 20 GiB peak
RSS. The first two-column AIR and all allocator variants failed to
deliver a meaningful peak-RSS decrease. The isolated p3-fri masked-
matrix/denominator patch also gave only **0.002% reduction**, and
increased recorded wall time by **7.127%** in one comparison.

None of these results establishes the viability of the six-SHA512
financial proof in 64 GiB. The earlier full-circuit estimate is a
conditional extrapolation, not measured full-circuit RAM.

## New experiment (source-level only until benchmark)

Source root: exact crates.io **0.8.0** of both `p3-batch-stark`
and `p3-fri`. These are copied into an isolated working directory by
`plonky3/scripts/prepare-early-drop-memory-overlays.mjs`.
The normal Cargo dependencies are never changed.

1. `p3-batch-stark/src/prover.rs`: immediately after computing the
   owned quotient evaluations, before flattening and splitting, explicitly drop
   `trace_on_quotient_domain`,
   `permutation_on_quotient_domain`, and
   `preprocessed_on_quotient_domain` **before**
   `pcs.get_quotient_ldes`. The quotient values were already
   materialized, so the new LDE's FFT/PCS allocations should not
   overlap the old evaluation-domain buffers.
2. `p3-fri/src/two_adic_pcs.rs`: after all opening claims have been
   absorbed into the challenger and `fri_input` is complete, explicitly
   drop `adjusted_weights`, `inv_denoms`, `coset` and
   `packed_alpha_powers` **before** `prove_fri` allocates
   its folding commitments.

These changes only shorten the lifetime of values whose last use
has passed. **No** interpolation formula, FRI query count, SHA-512,
commitment algorithm, hiding budget, gamma schedule, field arithmetic
or Fiat–Shamir challenge order is intentionally changed.

The changes must pass **actual** native proof/verify tests, including
adversarial LogUp rebinding and FRI/quotient tampering rejections.
A green CI smoke test is necessary but insufficient to prove full-size
financial soundness, zero knowledge or quantum security.

## Reproducible commands

After the `plonky3-v4-early-drop-memory-overlay` CI job passes, on a
64-GiB Linux host (Node 24 and Rust/Cargo installed), from repository
root:

    git pull --ff-only
    bash aegis-flow/experiments/pq128/v4/plonky3/scripts/test-early-drop-memory-overlays.sh --one-sha512

This runs native proof/verify and creates:

- `work/pq128-early-drop-patch-manifest.json`: exact old/new source
  file SHA-256 fingerprints.
- `work/sha512-early-drop-memory-profile.json`: native provers'
  independently measured wall, CPU and peak RSS; cryptographic
  security flags remain false.
- `work/sha512-early-drop-memory.log`: full experimental trace.
- `work/sha512-early-drop-memory-delta.json`: comparison against
  previously verified one-SHA512 baseline when present.

If the overlay directory already exists, the runner refuses to reuse
it. This prevents unnoticed source/version changes in a repeat run;
preserve previous reports and use a clean experiment directory.

## Acceptance and next blocker

Success means same committed public SHA512 program, successful real
Plonky3 prove **and** verify, rejection of adversarial traces, and a
measured decrease in native RSS relative to the original benchmark.
A resource-heuristic reduction **does not** lower the existing 239-GiB
financial gate. That gate only changes after measured evidence and
independently reviewed capacity assumptions.

If gain remains small, the structural target is streaming quotient
evaluation and commitment to prevent the LDE/MMCS from materializing
all chunk arrays at once. This would require changes to PCS/MMCS
opening storage and thorough transcript equivalence tests.

`HOLD_NO_GO` for financial mainnet and PQ128 remains in force.
Quantum round-by-round knowledge extraction, QROM Fiat–Shamir
reduction, complete financial witness soundness and privacy need
separate formal evidence.
