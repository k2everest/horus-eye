# PQ128 threat review — Anthropic lattice disclosure, 2026-11-30

**Status: INCIDENT_REVIEWED; NO PQ128 CERTIFICATE; HOLD_NO_GO.**
This assessment follows Anthropic's November 30, 2026 public papers
and the same-date Cryptography Incident Review Group (CIRG) statement.
It is not a claim that any algorithm is unbreakable.

## Verified primary references

1. CIRG, *Initial Assessment of Anthropic's Findings on Lattice
   Cryptography* (November 30, 2026):
   https://cirg.org/statements/1/
2. Anthropic, *Galactic quasi-polynomial quantum algorithms for
   integral and module lattices* and associated papers and Lean 4:
   https://github.com/anthropics/formal-math/tree/main/lattices
3. NIST FIPS 203 (ML-KEM): https://csrc.nist.gov/pubs/fips/203/final
4. NIST FIPS 204 (ML-DSA): https://csrc.nist.gov/pubs/fips/204/final
5. NIST FIPS 205 (SLH-DSA): https://csrc.nist.gov/pubs/fips/205/final
6. NIST, HQC alternative KEM selection:
   https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption

**What was disclosed:** an asymptotic quantum advance against some
module-lattice problems (some Ring-/Module-LWE instances), not a
usable real-world key-recovery attack against standardized ML-KEM-1024
or ML-DSA-87 at their deployed parameters. CIRG says the published
technique is *much more expensive* than existing attacks for those
concrete sizes and still needs large-scale quantum computation.
This could evolve; do not freeze security estimations based on its
current inefficiency.

## Actual Aegis exposure by trust boundary

| Component | Hardness dependence | Incident relevance | Current evidence |
|---|---|---|---|
| WiredAir/LogUp/Plonky3 FRI and SHA-512 | Low-degree tests, commitment/MMCS binding, SHA512 and QROM extraction assumptions | The published module-lattice technique gives no direct break | Separate QROM/PoK/ZK audits remain open; 128-bit post-quantum soundness NOT proven |
| Note SHA-512 commitments, nullifiers and Merkle | Hash function and circuit correctness | No direct published module-lattice attack | Hash and QROM compositional assumptions remain unproved |
| liboqs ML-DSA-87 experiment | Structured module lattices | Belongs to the mathematically studied family | Current parameters not practically compromised; shared family risk remains |
| liboqs ML-KEM-1024 experiment | Structured module lattices | Belongs to the mathematically studied family | Cannot prove key-establishment immunity by selecting the largest parameter alone |
| Full deployed cryptocurrency | Integration of all the above + wallets, keys, network, consensus, privacy | Composition risk | NO GO; no certified end-to-end PQ128 |

The current liboqs backend is **laboratory-only**, pinned to only
ML-DSA-87 and ML-KEM-1024 with strict input sizes and no fallback.
This is good downgrade discipline, but both schemes are module-lattice
based. A vulnerability against the family could affect both; a pair
of lattice primitives is not a hybrid of independent foundations.

## Implemented defensive control

`oqs/independent-signature-hedge.mjs` is a **research-only** dual
signature verification boundary. It requires BOTH:
- NIST FIPS 204 ML-DSA-87 (module-lattice);
- NIST FIPS 205 SLH-DSA-SHAKE-256f (hash-based, category 5).

The two algorithms sign a byte-for-byte identical, domain-separated
message frame. Both public keys must match SHA-512 SPKI fingerprints
obtained from an independent trusted key registry; a proof-provided key
cannot be its own trust anchor. Missing or wrong signatures, keys,
fingerprints and altered payloads reject. It never silently downgrades
to lattice-only and never authorizes mainnet.

This control improves resistance against a *single-family lattice
signature compromise*, assuming SLH-DSA's separate security assumptions,
independent secret keys, correct authentication of the public keys and
sound implementation. It is **not** a proof of immunity to all quantum
algorithms, hash attacks, side channels, shared-secret compromise,
transaction-signature binding errors, or the unresolved Aegis STARK
soundness/ZK properties. It has not been integrated into wallet,
network admission or consensus.

For key exchange, the research stack still has only ML-KEM-1024.
An independent **code-based KEM** such as HQC is a sensible candidate
for future audited hybridization. As of this review, HQC's final NIST
standard is not assumed complete. We have NOT implemented an HQC KEM,
and we do not combine keys with an unreviewed ad-hoc KDF.
Classical X25519+ML-KEM alone is not a two-family *post-quantum*
hedge against failure of ML-KEM.

## Mandatory no-release gates after disclosure

The `v5/release-readiness.mjs` conditions reject release until:
1. Signature verification with the independent hash-based family is
   implemented, versioned, trusted-key-pinned, and audited throughout
   **consensus and wallet**, with adversarial transcript tests.
2. Key-establishment is protected with an independently reviewed
   KEM construction and a KDF/combiner proven for its intended game,
   with strict negotiation and downgrade protection.
3. A formal security update reviews the actual ML-KEM/ML-DSA attack
   costs at the frozen parameter sets and a global protocol-level
   threat model; independent specialists sign off the assessment.
4. Actual six-SHA512 financial proof succeeds; quantum RBR knowledge
   extraction, QROM soundness, financial privacy/zero knowledge,
   leakage analysis and full implementation audits still close.

**Do not assert an AEGIS PQ128 certificate from passing tests, from
ML-KEM-1024's category 5 designation or from the absence of a known
practical attack as of November 30.**
