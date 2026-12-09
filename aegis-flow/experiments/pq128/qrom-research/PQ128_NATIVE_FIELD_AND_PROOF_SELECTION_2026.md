# PQ128: decision on native field + proof system (2026-11-24)

PR #6 over PR #5. This is a strict security audit, not a PQ128 certificate.
Release decision: **HOLD_NO_GO**. Updated 2026-12-07.

## Verified native field choices, Plonky3 0.8.0

| challenge extension | approximate log2 size | upstream support | 336-bit research margin | impact |
| --- | ---: | --- | --- | --- |
| BabyBear^8 | 247.255 | yes | fails | actual WiredAir baseline |
| KoalaBear^8 | 247.96 | yes | fails | replaces base trace and hash bindings |
| Goldilocks^5 | 320 | yes | fails *this* 336-bit target | replaces base trace and constraints |
| BabyBear^12 | 370.883 | temporary research patches | **clears field-size only** | certified field and full-order generator with the BabyBear modulus |
| BabyBear^16 | 494.510 | no direct upstream support | **clears field-size only** | retains BabyBear modulus but needs a reviewed backend and proof revision |

The 336-bit intermediate research margin is conditional on the
conservative Q=2^64 QROM budget and an *unproved* 80-bit reserve. A
different (proved!) theorem and constants may yield a different minimum.
Goldilocks^5 may be viable for a smaller proved query/overhead budget,
but is NOT a replacement that establishes the *requested* profile
merely by compiling.

## Actual pinned upstream capability blocker

Plonky3 0.8.0 `p3-monty-31/src/extension.rs` does NOT implement
multiplication for binomial degrees other than 4, 5, and 8:

    match WIDTH { 4 => ..., 5 => ..., 8 => ...,
      _ => panic!("Unsupported binomial extension degree: {}", WIDTH), }

PR #6 reproduced this failure **in the actual native Rust CI** with a
new independently specified `MontyField31<BabyBear16SpikeParameters>`
and a formally irreducible degree-16 polynomial `t^16 - 11`.
The cause is library backend specialization, **not** field
reducibility or a crypto attack.

The smallest compatible repair is the p3-field-provided generic,
constant-degree schoolbook reducer:

    _ => binomial_mul(a,b,res,
             <Self as BinomiallyExtendable<WIDTH>>::W),

with `binomial_mul` imported from `p3_field::extension`.
This is a correct *arithmetic candidate*; performance, canonical
encoding, aliasing/packed operations, inverter and FFT behavior
must be tested.

### Second native blocker: packed matrix rowwise D=8 cap

CI at PR #6 commit `0cbd6ed` independently compiled and passed three
positive degree-16 native field tests, then rejected the real
HidingFriPcs opening test. The failure was:

```
p3-field-0.8.0/src/packed/packed_traits.rs:342
range end index 16 out of range for slice of length 8
```

Tracing the pinned source shows `p3-matrix/src/lib.rs` invokes
`T::Packing::coeffwise_dot_product(d,...)` from
`rowwise_packed_dot_product` with `d=16`; the pinned
`p3-field` trait hardcodes `[Self;8]`. This is a second independent
library compatibility limit, not a polynomial irreducibility error.

The isolated research script now also patches a temporary copy of
exact `p3-matrix=0.8.0`: retain the original optimized accumulator for
`d<=8`, and use a generic extension-packing multiply/accumulate for
`d>8`. Both Cargo patches are process-local; no accepted prover,
consensus verifier, or production dependency is changed. A negative
test additionally corrupts the FRI terminal polynomial. These new
changes need a passing native CI run before crediting a working E16
PCS, and do not discharge malicious-prover FRI or QROM obligations.

### Native research profiles and reproducibility

The laboratory pins Rust 1.100.1 and the Cargo resolution recovered
from the successful native run 47855663317. The degree-12 and degree-16
runner verifies the registry dependency identities, copies the two
crates into an isolated directory and tests with a derived lock.
All other locked packages retain their exact registry checksums.

The degree-12 field uses t^12 = 31. The public certificate verifies
the complete factorization of p^12 - 1, the primality proofs, the
full order of 3 + t, the Frobenius constant and the two-adic roots.
The Rust probe compares field and matrix arithmetic with independent
integer references and exercises PCS and WiredAir on small circuits.
The degree-16 generator `5 + t` has a [deterministic full-order certificate](babybear16-group-certificate.mjs).

Each experiment uses OS entropy for private salts and masks. Only
public instruction preprocessing is seeded by the public program
digest. Each profile has separate transcript and commitment domains.
The regular laboratory binary uses E8 with 320 queries.

## Can other cryptographic primitives already provide level-1 security?

Yes, **for the individual capabilities they were standardized for**.
The NIST FIPS 205 SLH-DSA-SHA2-128[s/f] signature family targets
security category 1. NIST FIPS 204 ML-DSA-44 targets category 2
under its specified randomness requirements. FIPS 203 ML-KEM-512
targets category 1 for encapsulation.
A conservative wallet can use properly integrated FIPS-conforming
implementations to obtain a standardized PQ signature/KEM *component*.

However, **NONE** of these proves the ciphertext/private-value
relation, transaction balance, anonymity or STARK witness existence
of `WiredAir + LogUp + HidingFriPcs`. Signatures cannot be
substituted for the missing STARK/QROM extraction theorem. Never
claim the entire currency 128-bit PQ from signature certification.

Standards:
- https://csrc.nist.gov/pubs/fips/203/final
- https://csrc.nist.gov/pubs/fips/204/final
- https://csrc.nist.gov/pubs/fips/205/final

## Alternative *proof system* rather than alternative field

If a formal RBR knowledge extractor for the pinned HidingFriPcs
cannot be proved, a viable research branch is to replace the IOP
with one whose round-by-round knowledge theorem is published and
instantiated. Bootle, Chiesa and Marty (October 2026) prove such
properties for specific general error-correcting-code IOPs;
S-two's 2026 whitepaper also contains an explicit Flat-AIR IOPP
RBR knowledge statement. Their hypotheses are NOT automatically
those of the HORUS-EYE financial AIR, hiding PCS, six SHA512
instances or commitment implementation.

References:
- https://infoscience.epfl.ch/entities/publication/a07668f8-bc32-4ea8-9038-860eaefa69e3
- https://eprint.iacr.asia/2026/532
- https://eprint.iacr.org/2019/834
- https://arxiv.org/abs/2202.13730

## Executable E16 PCS and WiredAir integration status (November 25)

The process-local `p3-monty-31` + `p3-matrix` patch was validated in
GitHub Actions at commit `c63b8d2`: all four positive E16 native tests
passed, including an actual `HidingFriPcs` commit/open/verify with
512 queries, 16 hiding codewords and a corrupted-claim/final-polynomial
negative check. The ordinary unpatched Plonky3 laboratory also passed.

Follow-up commit `f60876b` expands the negative test to all 16 extension
coordinates in both committed columns (32 changed-value verifications).
Commit `a191652` adds an **ignored-unless-patched** native
`WiredAir + LogUp` batch-STARK proof-and-independent-verification test.
It uses the same public Boolean program, re-encodes its BabyBear witness
into the isomorphic test-only Monty31 type, retains 512 FRI queries and
16 hiding codewords, and checks rejection of a changed program digest.
At PR #6 commit 21391fe, run 47855663317 passed all five native
E16 tests, including both PCS and WiredAir.

This is still a laboratory *honest-prover functionality* test. It is NOT
a new accepted consensus verifier, independent extraction, a complete
six-SHA512 financial proof, malicious-prover proximity theorem or a
quantum Fiat-Shamir reduction. The compatibility runner checks the
full-order certificate against the actual Rust generator and arithmetic.

## Release-blocking proof obligations

1. Select and audit a native field and backend with a certified
   generator, safe CSPRNG distribution and full FRI PCS tests.
2. Version the selected transcript and determine query and hiding
   counts from the complete security proof and native capacity tests.
3. A theorem for **all malicious provers**, including quantum
   coherent/MMCS collapsing or online extraction and adaptive
   commitment/query chronology. Two-opening classical binding is not
   enough.
4. Round-by-round KNOWLEDGE soundness for the exact interactive
   financial AIR including malicious hiding degrees, LogUp, FRI,
   actual gamma challenge schedule, and an efficient witness extractor.
5. An exact BCS/CMS QROM reduction with quantified global Q, hash
   oracle and constants, plus financial ZK/unlinkability proofs.
6. Independent code/cryptographic audit and mainnet release review.

Until all are discharged: `pq128_demonstrated=false`,
`production_ready=false`, `HOLD_NO_GO`.

### Candidate selection

Both extension generators now have full-order certificates. E16
offers a larger challenge space for evaluating the algebraic margin. The fixed-word terminal
bound is the limiting term at 512 queries for both fields. The
[security target](pq128-security-target.mjs) records the precise
scope of the larger query-count screen. A backend selection requires
the full adaptive knowledge and privacy arguments plus benchmarks
in the actual financial geometry.
