# Global good-sector CPB argument: cubic collision loss
Research theorem candidate; HOLD_NO_GO. Independent mathematical review
required. This is not a concrete SHA512 theorem.

Sources: Zhandry, How to Record Quantum Queries (CRYPTO 2019);
Don, Fehr, Majenz, Schaffner, Online-Extractability in the Quantum
Random-Oracle Model, arXiv:2103.03085, compressed standard oracle and
Lemma D.1; Gunn and Movassagh arXiv:2411.03305v2, Sections 3.1-3.2.
The last paper states a cubic probability advantage but its displayed
concluding estimate in those sections is a square-root vector norm.
We do not use that conclusion as a cubic CPB theorem.

## Model
Same restricted idealized canonical native MMCS relation and clean
extractor U as GLOBAL_COMPRESSED_ORACLE_CPB.md. Replace every hash call
by the SAME ideal uniform function, public injective tagged message
encoding, N=2^n. All query costs, preparation and continuation counted,
no oracle-dependent advice. Classical cap, geometry and target j held
in immutable challenger copies (direct sum over classical choices).
Use unnormalized live branches after common acceptance/target-present
measurement. Identical abort contributes zero to game difference.
Purify adversary and measurement records as needed. Define q0 as
queries through U and q1 as all remaining queries (including U inverse);
pad to q0>=4, total q=q0+q1. Padding can be dummy queries with uniform
response register. For upper budget use Q+2C_U+4. Path length d<=q0.
We compare absolute differences in bit-output probabilities.

## Lemma 1: local good-sector structure
For fixed public cap and target define hidden good projector G on
compressed database basis D: D is globally collision-free and the
deterministic top-down decoder completes a path. Partition G into
orthogonal G_a according to the extracted answer a (not query labels).
B=I-G. All depend only on the database and immutable classical copies.

Fix the queried input x and the rest D' of the database. A local block
has coordinate r in {bottom} union Y. If D' contains a collision no
coordinate is good. If D' is collision-free and its path is complete,
bottom and all r not in the set of existing outputs are good and have
the same answer; the other at most |D'| coordinates are bad. This
follows because inserting a fresh output cannot match any encountered
digest, all of which already occur in D'. If D' is collision-free
but incomplete, only the first missing wanted digest could complete
the traversal; thus there is at most one good coordinate, not bottom.
The tagged length/child rules are deterministic, so the lemma holds
for mixed-height injection paths, even if hash input labels repeat.

The standard compressed query Q_x=F_x V_x F_x changes only x's
database coordinate; V_x is the usual response XOR controlled on r.
It follows EXACTLY that G_a Q G_b=0 for a!=b, for one query.
Oracle-independent continuation gates commute with G and G_a since
they do not act on hidden database or immutable classical copies.

## Lemma 2: good/bad leakage
In each local block either G or B is supported on a set S of at most
max(1,|D'|) non-bottom coordinates, or one sector is empty. On the
reachable support |D'|<=q (including after projections), with
F=I-2|v><v|, v=(|bottom>-|uniform>)/sqrt(2),
the cross-block operator norm of F is at most
2||P_S v|| <= sqrt(2q/N).
V commutes with G, so the commutator of F V F with G has norm
at most 2 sqrt(2q/N) <= 3 sqrt(q/N)=eta.
This applies to both cross directions, G Q B and B Q G, by taking
the maximum over orthogonal address/rest/classical blocks. Projections
and oracle-independent gates do not increase database cardinality;
each query can increase it by at most one. No dimension factor.
The same bound applies with inert entangled challenger records.

## Lemma 3: consistency cost and initial bad amplitude
After U, keep its outputs T, including actual path labels. In the
ordinary purified oracle basis every accepted (Z,T) label fixes
each path input to its required output. Switching to compressed
representation maps that fixed coordinate |y> to F|y>, so probability
of a mismatch is <=2/N. The consistency projection K (diagonal in
retained path labels and D) fails with probability <=2d/N, by the
union bound. No actual path-label measurement is performed.
Replace live state psi by subnormalized K psi, costing at most
2||psi-K psi|| in final probability in each game; total <=4 sqrt(2d/N).
This step retains a small additive square-root term, NOT sqrt(q^3/N).
K commutes with collision projector and G. On K support, no collision
implies the required complete path and answer equality. The initial
bad amplitude beta <= sqrt(296 q0^2(q0+1)/N) <=20 q0^(3/2)/sqrt(N)
using DFMS Lemma D.1 and q0>=4. No renormalization. The live projection,
K and copying the actual answer are diagonal-controlled on basis
registers and cannot increase this collision weight. The good initial
vectors in the two games differ only by writing their G_a label to a
hidden record in the measured game. Abort branches may be omitted
by linearity since their outcome probabilities coincide.

## Lemma 4: projected evolution gives quadratic probability loss
Let V_i be each of q1 queries with interleaved nonoracle gates.
Let psi_i be either game's (subnormalized) actual evolution.
Let phi_0=G psi_0 and phi_i=G V_i G phi_{i-1}. All projected
evolutions are contractions. Induction gives
 ||B psi_i|| <= beta+i eta,
 ||G psi_i-phi_i|| <= i eta beta + i(i-1) eta^2/2 = e_i.
For the second inequality use
 G psi_i-phi_i = G V_i G(G psi_{i-1}-phi_{i-1})
                + G V_i B psi_{i-1}.
The final distinguisher effect E acts on adversary registers only
and commutes with all G_a and B. The two projected evolutions
have identical output probabilities: they preserve every G_a,
so inserting a classical hidden label record cannot affect
a measurement commuting with those sectors. This is a statement
about orthogonal sectors, not squaring a trace distance.

Each actual good contribution differs from its projected
contribution by at most 2 e_q1 since ||E||<=1 and state norms<=1.
Each actual bad contribution lies in [0,(beta+q1 eta)^2], hence
their absolute difference <=(beta+q1 eta)^2. Cross terms are zero
because E commutes with G. Therefore
 Adv <=4 e_q1+(beta+q1 eta)^2+4 sqrt(2d/N)
     <=beta^2+6 beta t+3 t^2+4 sqrt(2d/N), t=q1 eta.

Put a=q0/q, s=sqrt(q^3/N). beta<=20 a^(3/2)s,
t<=3(1-a)s. Then the coefficient is at most
400 a^3 +360 a^(3/2)(1-a)+27(1-a)^2 <=400:
use a^3<=a, a^(3/2)<=a, then bound 360a+27(1-a)<=360.
This yields the candidate bound
 Adv_CPB <= min(1,400 q^3/N +4 sqrt(2d/N)).
The leading term has NO explicit depth multiplier and no square-root
collision loss. Only the additive consistency term retains depth and
a square root. We have not proved a pure C q^3/N bound for every q;
it is not legitimate to omit the consistency term. For 512 bits and
Q around 2^128 it is negligible compared with the cubic term.

## Validation, limitations
The executable tests check the local block classification exhaustively
on a small database, the projected-error arithmetic and exact integer
thresholds (round consistency numerator upward with ceilSqrt).
They do not simulate the full quantum attack or prove the assumptions.
The proof above still needs independent scrutiny, especially the K
projection on the restricted coherent relation and oracle model.
No native acceptance equivalence for all encodings, scalable full
extractor, ExtensionMmcs, concrete SHA512 collapsing, full PCS
multiplicity, RBR knowledge or QROM Fiat-Shamir has been established.
No release gate or operational parameter changed.
