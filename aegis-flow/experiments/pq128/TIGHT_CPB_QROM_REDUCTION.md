# Tighter conditional CPB ideal-QROM accounting, retaining SHA-512
Research only; HOLD_NO_GO.

## Exact source
Unruh, Computationally binding quantum commitments, revised version
19 December 2022, eprint 2015/361, Lemmas 32/33 and Eq. (14), pp. 34-35.
https://eprint.iacr.org/2015/361
For q>=4 and |X|>=|Y|, the pre-simplification bound in Eq. (14) is

 eps <= (16*pi^2/3) * [
 ((q+2)^3+(2q)^3)/|X| +
 (q^3+(q+2)^3+(2q)^3)/|Y| ].

The previous 1251 q^3/|Y| bound is valid but loses precision.
Use 53 > 16*pi^2/3, |Y|=2^512, and |X|>=2^1024.
The common padded random-oracle domain contains all tagged 128-byte
node payloads; unused domain points are legitimate random function
inputs. The injective fixed-width encoding is public, and all queries
across every tag count against the same oracle. This is not a change
to the actual SHA512 byte encoding. It is an ideal model, not a claim
that concrete SHA512 acts as a uniform random function.

For d path labels and m justified uses of CPB with a common global
query budget q per reduction, the conservative exact numerator over
2^1024 is 106*d*m*[A+2^512 B], with A=(q+2)^3+(2q)^3 and
B=q^3+A. The factor two from the two hybrid chains and depth d
remain. We have not established a depth-independent bound.

## Batched label extraction: four clean XOR oracle calls per hybrid

Let U be the clean extractor described in CONDITIONAL_CPB_HYBRID_THEOREM.md,
with output register T holding accept, found, raw salted group and
ordered dependency preimages. All the following steps are fixed
reversible computations and specified nonselective measurements.
1. Apply U to Z,T=0. Measure the joint live predicate accept AND found
   (not query indices). On the live branch copy the selected previous
   path labels and, in the J chain, the target answer into distinct
   classical-record registers, measure those registers only. Since
   all these functions of Z are diagonal, joint measurement is
   exactly the composition of the earlier dephasings; the answer
   record must contain only the requested row, not the full group.
2. Coherently copy the current label P_i into X. The classical digest
   is fixed by the cap or the previous measured record. Apply U again
   to clear T. The copied record of measured labels can be retained
   on the challenger side; unused records discarded. If aborting,
   send a valid dummy input/digest and ignore challenge output.
3. In the collapsing challenge either measure X or leave it alone.
   The challenge digest measurement adds no dephasing on live support
   because it is already determined by classical records. The
   validity premise of Unruh's game must hold for every oracle;
   use identical validity checking and dummy branch for rejected states.
4. Apply U to a fresh T=0, XOR P_i into returned X (erasing X even
   on the measured branch), apply U again to erase T. Discard the
   records and run the original distinguisher. This implements the
   desired adjacent experiment, including auxiliary entanglement.
   If the target answer is exposed as a subfield of raw, no hash query
   is needed to project it; an algebraic canonical conversion, if
   required, is a deterministic reversible computation.

Thus each live hybrid needs four U calls, independent of d, plus
at most four direct oracle queries reserved for validity/dummy
handling. With C=2L+4(M+J) queries per U in the dense idealized circuit,
q=max(4,Q+4C+4). This saves repeated calls to U but does not remove
the d factor in advantage. It is a conditional proof optimization
for the same bounded accepted relation. No runtime claim for full
financial geometry or arbitrary native encodings.

## Exact tests and interpretation
Use BigInt and compare numerator * 2^target <= 2^1024. Binary
search the maximum allowed Q for the chosen target; approximate
logs are for display only. The 2^27 envelope is an extrapolated
worst-injection scenario, not an executed extractor. Also report
the budget at advantage <= 1/2, NOT the same criterion as advantage
<= 2^-128. A failure of the stricter criterion is not an attack.
Unruh's tightness discussion on p. 36 establishes the generic
cube-root scaling for constant distinguishing advantage; do not
claim the exponent can be changed by a better Merkle proof alone.

## Remaining work
A global compressed-oracle proof that records all required preimages
in one database might remove d in the advantage bound, but a
collision-free projection is insufficient: an amplitude bound
cannot be silently squared into distinguishing probability. Need
a valid game-hop theorem with explicit constants and adversary-side
coherence, or retain this proven conditional bound. In particular,
do not replace a maliciously chosen cap with an honest fixed target
collision resistance experiment. No concrete SHA512 collapsing,
full native PCS multiplicity or RBR/QROM security established.
No production parameter, digest length or release gate changed.
