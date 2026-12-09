# Quantitative ideal-QROM CPB bound (not concrete SHA-512)

HOLD_NO_GO. Source: Dominique Unruh, Computationally binding quantum
commitments, revised ePrint 2015/361, Definition 22, Lemmas 32 and 33,
Eq. (14), pp. 33–35. https://eprint.iacr.org/2015/361
Lemma 32 gives <=53 q^3/|Y| for |X|<=|Y|; Lemma 33 gives
<=1251 q^3/|Y| for |X|>=|Y|, q>=4. Use the latter uniform constant.
Older square-root bounds are not used. The advantage is the absolute
difference of probabilities, not excess guessing success over 1/2.

## Idealization and game matching
Replace every full domain-tagged hash by access to one uniform random
function R with 512-bit output on a finite domain containing all
allowed messages (encode tag, length, bytes injectively into fixed
width if needed). Restrictions to disjoint domains have independent
tables, but the adversary's TOTAL queries to the common oracle count,
including superposition across domains. No assumption of independence
of distinct CPB hybrids is needed. In an individual collapsing game
the preimage label is injectively embedded into this domain, so
measuring the encoded label equals measuring the original label.
The common acceptance/target-present check and the prior measured
preimages ensure the challenge has a classical digest and valid
support for every oracle. On abort, prepare a dummy fixed input,
query its digest, discard the eventual challenge outcome and return
the common abort bit. This yields an all-valid Definition 22
adversary without conditioning on successful openings. Averaged
over the oracle and all adversarial branches, not a pointwise
claim for a rare chosen cap. Cap and auxiliary state may be
oracle-dependent only via counted queries; no free oracle-dependent
advice, preprocessing or prebuilt database. The challenge digest
can be computed/checked with a query if needed and counted.

Let d be the top-down hash count. With the conditional extractor
correctness premise from CONDITIONAL_CPB_HYBRID_THEOREM.md, the
two hybrid chains give Adv_CPB <= min(1,2502 d q_total^3/2^512).
All model computations must use R, including the coherent verifier:
replace each leaf/node XOR hash oracle by one standard random-oracle
query with reversible public encoding. Running the concrete SHA512
gates while the adversary queries an independent random oracle
would NOT instantiate the theorem.

## Depth and explicit overhead
For H=log tallest, c=cap height, D=H-c, target injection level t,
and I the public set of injection levels (excluding zero):
d=1+D-t+#{l in I: l>=t}. This includes the target group's leaf and
its own injection when t>0. One dense cap schedule has
M=sum_{l=1..D} 2^(H-l) merge hashes and
J=sum_{l in I} 2^(H-l) injection hashes. L=query_slots*(1+|I|)
leaf hash calls. One clean byte-cap XOR oracle invokes C=2L+4(M+J)
random-oracle queries: leaves compute/uncompute, cap compute and
uncompute twice. Count the hashes on ALL nodes, including inactive.
This is the actual schedule formula of the bounded compiler;
extrapolation beyond H<=5 and slots<=8 is arithmetic only.

For a single adjacent hybrid a conservative overhead is
(2d+8)C+4. Acceptance/found test uses two extractor calls, optional
answer dephasing two, earlier path dephasings two each, and the
challenge label isolation and erase uses four calls total. The
remaining slack allows two extra calls and up to four direct
oracle queries including dummy input/challenge evaluation. The
adversary's original queries before and after challenge, honest
preparation if simulated, and other oracle-dependent setup must
be included in Q. q_total=max(4,Q+overhead). No time-cost claim
follows from this query bound. A union bound over m justified CPB
uses with the same global per-reduction budget multiplies by m;
the full PCS/IOP extraction multiplicity is not known.

## Exact arithmetic and security interpretation
Compare integers: (2502*d*m*q_total^3)*2^target <= 2^digestBits.
No floating-point security decision. Largest allowed Q is the
integer cube-root threshold minus overhead (if feasible).
Report -log2 of the capped bound only as an approximate display.
Scenario table includes the native H=2 cap=1 target injection
fixture and conservative public LDE H=26 and BabyBear ceiling
H=27 geometry envelopes (all possible injection levels, 512 slots).
The envelopes are NOT measurements of the full six-SHA proof or
a verified native extractor for these sizes. E16 512-query config
remains a candidate, not active deployment. No global full PCS
CPB bound without actual commitment geometries and multiplicity.

A 2^128 oracle-query budget and advantage <=2^-128 simultaneously
are a deliberately strong separate criterion, not the definition
of 128-bit attack work. A failing bound does not demonstrate an
attack. For fixed 512-bit ideal hashes, an explicit bound can
pass at smaller query budgets. A larger ideal output would
improve this arithmetic, but changing hashes or concatenating
digests does not automatically yield an ideal oracle. Do not
change parameters on these numbers alone. Concrete SHA512
collapsing, ideal-to-concrete justification, full native
acceptance equivalence, scalable extractor, RBR knowledge,
noninteractive QROM, privacy, full financial proving and release
remain OPEN. No production changes.
