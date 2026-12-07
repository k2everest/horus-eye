# FRI backward knowledge: exact and proximity transitions
Research only, HOLD_NO_GO. Pinned Plonky3 v0.8.0 fri/src/verifier.rs
fold_query and two_adic_pcs.rs fold_row. Prior CI failed at ambiguous
Pcs and ExtensionField traits; both explicitly qualified in this commit.
Native replay now checks every accepted query through the complete
binary fold chain, beta^2 lower-height injections, and final constant.
The FRI coordinates are normalized subgroup points s, not the PCS
coset x=GENERATOR*s. This read-only replay assumes prior native
verification and is not a quantum extractor.

## Exact transition
Let L be a subgroup of even size, parent domain L^2, strict degree
bound 2k. On a fixed full word w define A(s^2)=(w(s)+w(-s))/2,
B(s^2)=(w(s)-w(-s))/(2s). If a lower-height word C is injected,
G_b=A+bB+b^2 C; otherwise omit C. Put r=2 or 3 respectively.
Let V=RS_k on L^2. Exact pre-state requires all r components in V.
Exact post-state requires G_b in V. If a component is outside V,
choose a linear functional annihilating V but nonzero on that
component. Its value on G_b is a nonzero polynomial of degree
<=r-1. Thus at most r-1 bad challenges, not multiplied by domain
size. For r distinct accepting challenges, invert Vandermonde
coefficientwise on their degree <k witnesses. Recover A,B,C;
w(X)=A(X^2)+X B(X^2) has degree <2k and equals the fixed full word.
Each branch must come from the SAME prechallenge word and injection.
This is exact extraction with complete fixed oracle data, not a
claim that quantum rewinding obtains those branches.

## Elementary proximity transition (unique-decoding subregime)
Let N=|L^2|, d_min=N-k+1, integer t>=0. Suppose at least r distinct
challenges have a successor polynomial within t discrepancies of
G_b. Choose r such challenges, interpolate their coefficient
polynomials P_0,...,P_(r-1), each of degree <k. They agree with
all r original components on the intersection of the r agreement
sets (at least N-rt coordinates). For ANY other good b with
polynomial Q_b within t discrepancies, compare Q_b with
sum_j b^j P_j. They agree on at least N-(r+1)t coordinates.
If (r+1)t<d_min, this exceeds k-1, so they are identical.
Let S be the set of coordinates at which some original component
differs from the corresponding P_j. At each x in S, the discrepancy
in b is a nonzero polynomial of degree <=r-1. Across g good
challenges it contributes at least g-(r-1) mismatches. Each good
challenge has at most t discrepancies. Therefore
 |S|(g-r+1)<=g*t.
If the pre-state demands existence of component polynomials
with at most T common bad coordinates, T>=t, and is false,
then |S|>=T+1. Consequently
 g <= floor((r-1)*(T+1)/(T+1-t)).
This also covers g<r since RHS>=r-1. For T=t the bound is
(r-1)(t+1); for positive slack use the exact integer ratio.
Divide by |E| for uniform b. This avoids multiplying the radius
by r at each fold, but requires (r+1)t<d_min. The reconstructed
parent has at most 2T point errors on the length-2N domain
(relative radius T/N), and C at most T on length N. This is
a common-agreement existence and extraction lemma for a fixed
full word; no efficient oracle decoder or RRBR composition claimed.
It does not reach the Johnson regime, and terminal query acceptance
must still be related to the selected witnesses across all rounds.
References: FRI (ICALP 2018, doi:10.4230/LIPIcs.ICALP.2018.14);
Basefold in the List Decoding Regime, ePrint 2024/1571; Linear
Proximity Gap for Reed-Solomon Codes, ePrint 2024/1810.
The elementary argument here is self-contained, not attributed
as a theorem from those papers.

## DEEP reverse degree boundary
For a fixed complete input word f and nonpole evaluation domain,
define v_j(x)=(f_j(x)-a_j)/(x-z_j). If the native aggregate
belongs exactly to RS_n, apply a separating linear functional
to the fixed v_j in their per-height ladder. Unless all v_j are
in RS_n, at most M_h-1 gamma values yield membership. For each
decoded q_j of degree <n, reconstruct p_j=(X-z_j)q_j+a_j.
Then deg p_j<=n, p_j(z_j)=a_j and p_j equals f_j at the
nonpole points. For repeated openings of one word the recovered
p_j coincide if they agree at >n common nonpole points.
The degree n example p=X^n is unavoidable for the existing
degree <n FRI check, even at exact membership. Options: design
a strict degree <n-1 opening code check (protocol change, not
implemented), or relax input degree to <=n and rederive ALI,
quotient and OOD bounds with that extra degree. Neither is
automatically a soundness or zero-knowledge proof.
For n=1 the native zero reduced-opening check is separate.

## Validation and remaining obligations
The JS reference exhaustively checks 256 single-coordinate
corruptions over F17, 4352 challenge trials, and 4912 nonzero
degree <=2 polynomials. Exact field arithmetic, small fixtures
only; these are not large-field attack simulations. Native Rust
replay is pending CI. General correlated/list-decoding, partial
MMCS vectors and shared agreement across adaptively selected
successor states, terminal query covering, quantum extraction,
QROM composition and privacy remain open. No production change,
no SHA512 change, no PQ128 certification.
