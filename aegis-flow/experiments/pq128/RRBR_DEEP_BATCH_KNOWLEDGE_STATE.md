# Conditional DEEP and batching KState (native Plonky3 0.8.0)
Research only. HOLD_NO_GO. No full RRBR knowledge/PQ128 certification.

## Prior CI and native audit
The previous ALI commit failed compilation solely at the missing
ExtensionField trait import for from_ext_basis_coefficients, as shown
in job 146227628039. Fixed in this change. The new native audit reads
authenticated input rows from the already accepted proof, augmented
HidingFriPcs claims, actual gamma, indices and domain geometry. It
recomputes the columnwise and factored reductions, checks equality
and the constant-height zero condition. Per-height exponents follow
batch/matrix/point/column order; reset on each height. It exports
counts and bounds only, no private reduced-opening values.
This compares two arithmetic forms on accepted native data, not an
independent native FRI folding verification or quantum extraction.
Native CI pending.

Source: pinned fri/src/two_adic_pcs.rs (open, verify), fri/src/verifier.rs
(open_inputs, verify_fri), fri/src/hiding_pcs.rs; DEEP-FRI, Ben-Sasson,
Goldberg, Kopparty, Saraf, ITCS 2020, DOI 10.4230/LIPIcs.ITCS.2020.5.
The exact lemma below is our elementary algebraic derivation, not
a claim that the cited paper proves the complete native RRBR theorem.

## Exact fixed-polynomial state
For each LDE height h, let n_h=2^(h-log_blowup) be the native
strict degree bound, and M_h be the actual number of (column, point)
terms including hiding codewords. In the Rust reference Claim.h
is log2(n_h), not log LDE height. Assume complete decoded input
polynomials p_j of degree <n_h, all fixed before zeta and gamma
as required by their commitment phase; claimed a_j and point z_j
are fixed before gamma. In each height the index j is contiguous
and unique; gamma is shared across heights. Define
S_pre iff every claim is correct (a_j=p_j(z_j)) plus the earlier
ALI/OOD shape/terminal and fixed-polynomial obligations.
For each group h the native quotient combination is

 B_h(X)=sum_j gamma^j (p_j(X)-a_j)/(X-z_j)
       =T_h(X)+sum_{z in Z_h} R_h,z(gamma)/(X-z),
 R_h,z(gamma)=sum_{j:z_j=z} gamma^j(p_j(z)-a_j).

Here Z_h is the distinct opening-point set, k_h=|Z_h|, and
deg T_h <= n_h-2 (zero for n_h=1). Define S_gamma iff all residues
vanish, retaining any earlier immutable obligations. Then each
B_h is a polynomial of degree <n_h-1 (or zero at n_h=1).
If at least one claim is false, fix one height h and one pole z
with nonzero discrepancy before gamma. Its residue is a nonzero
polynomial in gamma of degree <=M_h-1 (unique exponents).
Thus for uniform gamma, even allowing arbitrary successor
candidate codewords, the probability of escape into S_gamma is
<= min(1,(max_h M_h-1)/|E|). No factor for the number of heights,
opening points or individual claims. For a fixed bad claim use
its actual group's M_h or highest nonzero exponent. Distinct
poles cannot cancel each other; same-pole cancellation is exactly
the root event. This is conditional on fixed decoded p_j; the
state is not the native final FRI acceptance predicate.
Prior OOD false state from inconsistent declared values is
therefore covered by this transition once that bridge is proved.

## From rational function to native RS degree, including proximity
Let candidate Q_h have native FRI degree <n_h (not <n_h-1).
Let L_h be the distinct LDE evaluation points, and exclude any
z_j coinciding with a query (native open_inputs rejects this).
If a pole residue is nonzero, the polynomial
 P=(T_h-Q_h)*prod_{z in Z_h}(X-z)
   + sum_z R_h,z*prod_{w in Z_h,w!=z}(X-w)
is nonzero: evaluating at the nonzero residue's pole gives a
nonzero value. Its degree is at most n_h-1+k_h, so any candidate
Q_h, even chosen after gamma, agrees with B_h at at most
n_h-1+k_h distinct nonpole evaluation points. Consequently
exact native RS membership on all nonpole LDE points implies
S_gamma if their count exceeds that bound. More generally, if
L_h has size L, at most e input-union positions disagree with
the fixed decoded polynomials, at most k_h points are poles,
and the authenticated combined word agrees with Q_h on all
but t positions, then at least L-e-k_h-t distinct nonpole
positions agree. If L-e-k_h-t>n_h-1+k_h, a nonzero residue
is impossible. This is a deterministic common-agreement lemma,
not a correlated/list-decoding theorem or a bound on e/t.
For arbitrary partial vectors the known-good common set must
be established; independent per-column closeness cannot be
silently substituted without accounting for the union loss.
The reference tests check native E8 rational arithmetic,
same-pole cancellation, different-pole noncancellation, root
identity with candidate chosen after gamma, ladder resets,
and reject coinciding point. No test is a quantum adversary.

## Critical degree boundary and backwards extraction
Native FRI degree bound is <n_h while honest DEEP quotients
have degree <n_h-1. Do not reverse the quotient map without
this distinction. A word from p=X^n with a=p(z) has a quotient
of degree n-1, so it can satisfy RS_n even though p violates
degree <n. A degree-n polynomial is NOT a valid fixed
decoded input witness for our lemma. The regression explicitly
constructs this counterexample. It is a gap in a proposed
reverse extraction argument, NOT an end-to-end exploit.
A proof of full knowledge must recover degree-bounded
polynomials or use a relaxed witness space and re-establish
the preceding ALI/OOD degree bound and hiding semantics.
For arbitrary fixed complete words, exact membership of
sum gamma^j v_j in a linear RS space can be bounded with
a dual linear functional separating a bad v_j; again this
only proves membership in that chosen code, not the stronger
individual input degree or proximity. Backward FRI knowledge
and correlated agreement remain necessary. Need quantify
successor witnesses and extraction for adaptive states, partial
oracles, each fold and final queries, and native commitment
multi-extractability. SHA512 and operational parameters unchanged.
