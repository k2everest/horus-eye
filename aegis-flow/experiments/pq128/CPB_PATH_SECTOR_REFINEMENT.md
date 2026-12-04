# Path-specific good sectors and tighter compressed-oracle constants
Research theorem refinement candidate; HOLD_NO_GO. Independent review
of this and the preceding sector theorem remains required.

Sources: Zhandry, How to Record Quantum Queries (CRYPTO 2019);
Don, Fehr, Majenz, Schaffner, arXiv:2103.03085, compressed standard
oracle (F V F); Liu and Zhandry, On Finding Quantum Multi-collisions,
EUROCRYPT 2019 (amplitude recurrence). Derivations below are explicit
and do not assert that the cited papers state this MMCS theorem.

## 1. Local norm: improve 3 sqrt(m/N) to sqrt(6m/N)
In response Fourier basis, a nontrivial character chi(y) in {+1,-1}
has zero sum over Y={0,1}^n. The compressed query Q=F V F is
Hermitian unitary, with V(bottom)=1 and V(y)=chi(y). Direct
multiplication gives, for y,z != bottom,

 Q_yz = chi(y) delta_yz + (1-chi(y)-chi(z))/N.

For a set S of m non-bottom values, partition S into plus/minus
character subsets of sizes a,b. Write Q_SS=D+E, D=diag(chi).
Within the plus block E=-J/N, within minus E=3J/N, and cross
E=J/N. Hence -(DE+ED)=diag(2J_a/N,6J_b/N).
By unitarity,

 Q_SSc Q_SSc^* = I-Q_SS^2 = -(DE+ED)-E^2
              <= diag(2J_a/N,6J_b/N) <= (6m/N)I.

The trivial character gives the identity. Both cross directions
therefore have operator norm <=sqrt(6m/N). The full query is
block diagonal in x, other coordinates, and Fourier response,
so take the maximum; arbitrary entanglement is allowed.

## 2. Initial collision recurrence (adaptive commitment)
Before the cap is chosen by an adversary, do NOT assume a fixed
path. For the global collision projector, with j previous queries,
each local block either has a collision already in the other
coordinates (no transition), or collision-making local values
are a non-bottom set of at most j existing outputs. From the norm
bound, the collision amplitude increases by <=sqrt(6j/N) per query.
Starting at zero and using sum_{j=0}^{q0-1} sqrt(j) <=
integral_0^{q0} sqrt(x) dx yields

 beta <= (2 sqrt(6)/3) q0^(3/2)/sqrt(N).

The prior DFMS-based factor 20 is not needed. This still bounds
global initial collisions, not only path-relevant initial
collisions, because the cap and coordinate can be adaptive.
Live and consistency projections are diagonal and contractive.
As in the previous candidate, the consistency projection K costs
at most 4 sqrt(2d/N) across the two games. No postselection.

## 3. After cap choice: path-specific sectors
Redefine G as complete UNIQUE inverse walk at the fixed public
cap/coordinate, allowing arbitrary collisions outside that walk.
At each step require exactly one entry with the required
domain, length and wanted output. Partition G by extracted answer.
For each local block (x, other entries), traverse without x:
* complete unique: inserting a new value can only introduce
  ambiguity at an encountered digest, at most d non-bottom values.
  All remaining good values have the same answer as bottom.
* missing: only the first missing wanted digest can make it good.
* ambiguous: adding an entry cannot remove the first ambiguity
  (earlier insertion would make an earlier step ambiguous).
Thus no direct transition between distinct good answer sectors,
and both good/bad leakage norms <=sqrt(6d/N). No collision count
of the rest of the database is required during continuation.
This is the path-specific improvement; the decoder may ignore
collisions at unrelated digests or incompatible tag/length.
Initial bad amplitude after K is still bounded by beta above.

## 4. Cubic coefficient
Retain Lemma 4 of GLOBAL_CPB_QUADRATIC_INTERFERENCE.md, including
its assumptions on the final effect, immutable classical controls,
clean extractor and projected evolution. For q=q0+q1, set
a=q0/q, delta=sqrt(d/q), s=sqrt(q^3/N). Then beta <=
(2sqrt(6)/3) a^(3/2)s, t=q1 eta <=sqrt(6)delta(1-a)s.
The normalized probability bound beta^2+6 beta t+3 t^2 is

 (8/3)a^3+24 delta a^(3/2)(1-a)+18 delta^2(1-a)^2.

Since d<=q0, delta<=sqrt(a), the expression is at most
18a-12a^2-(10/3)a^3. Its maximum on [0,1] occurs at a=3/5
and equals 144/25=5.76.

For q>=25d, delta<=1/5. By 3a^(3/2)<=1+a+a^2
(AM-GM and a<=1) and (1-a)^2<=1-a^3, the last two terms
are bounded by (8delta+18delta^2)(1-a^3) <=
(8/3)(1-a^3). Therefore the sharper coefficient is 8/3.

For q>=25d the candidate advantage is
 Adv <= min(1,(8/3)q^3/N +4 sqrt(2d/N)).
For all q>=d use 144/25 in place of 8/3.
Here q includes all queries Q+2C_U+4 as before.

## 5. Absorbing the consistency residual without dropping it
For q>=25d and q^6>=288 d N, algebra gives
4 sqrt(2d/N) <= (1/3)q^3/N, hence Adv <= 3q^3/N.
The implementation uses the slightly stronger exact integer check
q^3>=12 ceil(sqrt(2dN)). This is a regime-specific absorption,
not a uniform elimination of K error. At low q use the additive
bound or the previously established per-node hybrid bound.
The direct constant 8/3 with the residual is tighter than 3.
At q=2^128 and N=2^512 this still does NOT certify advantage
<=2^-128, since 8/3>1. Nor can an upper bound alone prove an
attack. There is no theorem here that the optimal constant is 1.

## 6. Validation and remaining proof obligations
Finite exhaustive checks cover local unique-path blocks, including
good paths in databases with unrelated collisions. Numerical small
Fourier matrices verify the algebra and norm bound; exact BigInt
thresholds do not depend on floating point. These are not quantum
security experiments. Full accepted native relation, scaling,
ExtensionMmcs, concrete SHA512 collapsing, PCS multiplicity,
RBR knowledge and Fiat-Shamir remain open. No production changes.
