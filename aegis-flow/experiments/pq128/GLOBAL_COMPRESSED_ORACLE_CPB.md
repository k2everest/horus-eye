# Global compressed-oracle CPB bound without explicit depth multiplier
Research theorem candidate for the restricted idealized MMCS relation.
HOLD_NO_GO. Requires independent review; not concrete SHA512 security.

Sources: Zhandry, How to Record Quantum Queries (CRYPTO 2019);
Don, Fehr, Majenz, Schaffner, Online-Extractability in the Quantum
Random-Oracle Model, arXiv:2103.03085v2, Section 2.2, Eq. (6)-(8),
Lemma D.1. https://arxiv.org/abs/2103.03085.
This derivation uses their compressed standard oracle, not classical
lazy sampling. All ideal hash calls use a single random function
with injective public tag/length/bytes encoding, range size N=2^n.

## Assumptions
Fix classical verifier geometry, cap C, target coordinate j; the
adversary may choose C,j via counted oracle queries. Preserve separate
classical challenger copies. Fixed public query count and bounded
canonical Postcard acceptance as in the prior conditional theorem.
Assume exact clean extractor U for the restricted relation, with
all concrete hash calls replaced by ideal XOR-oracle calls. No
free oracle-dependent advice or precomputed database. Live flag
is acceptance AND target queried; abort identically, unconditionally.
All adversarial quantum side information is included in the state.

## 1. One global database decoder
For a database D in its computational basis, start with the fixed
cap slot digest. At each public top-down stage, select the first
lexicographic recorded input of the required tag and payload length
whose output equals the wanted digest. Follow the specified child,
or at the leaf return the requested raw row (or its deterministic
canonical conversion). Missing entry returns a distinct failure
symbol. Define a total deterministic function F_path(D); no query
indices or representative are part of this decoder.
For fixed x and D without its entry, compute this traversal and
record the sequence S of wanted outputs, including the first missing
one. |S|<=d. If x is assigned a value outside S, or bottom, every
selection in that traversal remains identical by induction. Thus
F_path(D) is constant outside a set of at most d output values in
each local coordinate block. This holds even on collision databases,
using the deterministic tie-break, and for mixed-height injection
paths using the earlier public path plan. No independence assumption.

## 2. Commutator bound for global recording
Let M be the reversible XOR-copy of the encoded F_path(D) into a
fresh record R, controlled on the classical live flag. For fixed x
and other database entries, write M0 for the constant record action
at x=bottom, and B=M-M0. B has support only on S, norm <=2, and
commutes with its projector P_S. In the notation of DFMS Section
2.2, the local compression unitary F=I-2|v><v|, with
v=(|bottom>-|uniform>)/sqrt(2). Therefore
||P_S v||<=sqrt(d/(2N)) and

 ||[F,M]|| <= 2(|| |v><v| B ||+||B |v><v| ||)
            <= 8 sqrt(d/(2N)).

The standard response XOR V is diagonal-controlled on the database
coordinate and commutes with M. The compressed query is F V F,
so ||[F V F,M]|| <= 16 sqrt(d/(2N)) = 8 sqrt(2d/N).
Taking the maximum over the orthogonal blocks (query address and
other database entries) gives the same bound for the full query.
No oracle-independent adversary unitary on its own registers
affects this commutator. Challenger cap, target and live copies
must not be modified during the continuation.

## 3. Correctness on a global good subspace
Execute U and retain its outputs T. Let q_pre count all queries
through this point, including preparation and U. Measure only the
live predicate. In the ordinary purified oracle representation,
for any basis input/output on live support, the path labels and
their outputs constrain each path entry to the corresponding
oracle value y. Converting to the compressed representation
replaces the local |y> with F|y>. Equation (8) gives probability
of database mismatch <=2/N per path entry. This applies to the
coherent state because the consistency projector is block diagonal
in the retained basis path labels (and cap/geometry); evaluating
its weight does not actually measure the labels in the game.
Union bound <=2d/N, including repeated entries.
Lemma D.1 with f(x,y)=y, Gamma'=1 gives total collision weight
<=40e^2 q_pre^2(q_pre+1)/N <296 q_pre^2(q_pre+1)/N.
No postselection or oracle advice. On the live collision-free
consistent support, the global decoder must recover the very same
preimage at each fixed dependency stage, so its row equals A(Z).
Abort branches record the same sentinel. The two coherent
record-copy maps (copy actual A from T vs M on D) agree on this
good subspace. On its complement they write distinct classical
labels to an initially zero record, so their difference norm on
the state is at most sqrt(2 p_bad): orthogonality of database
and retained basis labels makes this an exact branchwise estimate.
This is a norm bound, not p_bad itself.

## 4. Global game hop and bound
Replace copying the actual target row in the measured CPB game by
M. The trace distance of the final outputs is at most
sqrt(2 p_bad) by contractivity. Then move M to after U inverse
and the adversary continuation, at cost at most
8 q_post sqrt(2d/N), by the commutator bound and telescoping.
Nonoracle gates commute with M, except its classical controls
which are preserved in separate challenger registers. The
record is never used by the adversary. Measuring/discarding it
at the end is equivalent to tracing it out; at the end M acts
only on hidden database and record, and cannot change the
adversary's measured marginal. The resulting game is the
unmeasured CPB experiment. All comparisons include abort.

With q=max(4,Q+2C_U), Q the original total query budget and
C_U the query count of one U, q_pre,q_post<=q, d<=q (the extractor
must query all path hashes), obtain

 Adv_CPB <= min(1,
   sqrt((592 q^2(q+1)+4d)/N) + 8 q sqrt(2d/N))
 <= min(1,40 sqrt(q^3/N)), for q>=4.

Indeed q+1<=1.25q and d<=q, so first coefficient <=sqrt(740.25)
and second <=8sqrt(2), sum <40. No explicit multiplicative depth
factor in this final bound, although geometry affects C_U.
Unlike a claimed O(q^3/N) global bound, this proof retains the
sqrt loss. It may be combined with the earlier independent
hybrid bound by taking the smaller valid upper bound.
The bound is query-model only, not a concrete circuit size or
uniform scalable implementation claim.

## 5. Validation and limits
Exact integer decision uses 1600 q^3 2^(2 target) <= 2^n.
Local exhaustive finite database exercise tests the exceptional
value lemma, deterministic path and failure handling, not the
quantum theorem or a simulated SHA512 adversary. The proof
needs review, particularly the coherent consistency projector
for all accepted native inputs. The full native relation,
ExtensionMmcs, scalable extractor, concrete SHA512 collapsing,
complete PCS multiplicity, RBR knowledge and Fiat-Shamir remain
open. The envelope H=27 is extrapolated arithmetic. No production
changes; no release or PQ128 qualification. A direct global
O(q^3/N) advantage bound requires a stronger argument controlling
off-diagonal interference, not simply squaring this norm bound.
