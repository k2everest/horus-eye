# Fresh-query sector decomposition and coherent revisit energy
Research only; HOLD_NO_GO. Shared ideal XOR random oracle; no full
BCS or concrete SHA512 result. Extends RRBR_PHYSICAL_DEFECT_CONTROL.md.
Use exactly the plain Record reference orientation of that document.

## 1. Exact coherent partition identity
Fix a hash control block: address x, other database D', active Record
set, response character chi. Nontrivial chi has mean zero; trivial
chi gives Q=I and no error. The local database space has bottom b
and N ordinary outputs. On the plain active record subspace, the
relative Split W_y=S_bottom S_y maps records into the slots indexed
by the active tuple of extraction labels at y (with the unchanged
tuple mapping to the plain slots). Partition local coordinates by
that tuple, with projectors P_g; group 0 contains bottom. Distinct
tuples move at least one nonempty plain record into distinct slots
(including plain versus indexed); their image subspaces are orthogonal.
For fixed g, W_y on the plain subspace is the same isometry J_g,
independent of y inside g. It acts on record registers only.
Thus W v=sum_g J_g P_g v and, because Q acts on the database,
[W,Q]v=sum_g J_g [P_g,Q]v. Orthogonality gives the exact identity
    ||[W,Q]v||^2 = sum_g ||[P_g,Q]v||^2.
Here v may contain arbitrary entangled auxiliary vectors, including
record payloads. No partition is measured. This statement does not
hold on arbitrary already Split-conjugated states.

## 2. Fresh, erase, revisit with interference retained
Let B=|bottom><bottom|, O=I-B. For nontrivial chi,
Q_bb=0, Q_Ob=|c><b|, Q_bO=|b><c|, and
Q_OO=D_chi+|e><e|-|e><c|-|c><e|.
Define Q_fresh=OQB, Q_erase=BQO, Q_revisit=OQO.
These are blocks, not separately normalized oracle unitaries;
do not sample them or assume a classical history. The phase D_chi
commutes with every P_g. Write e_g=<e|P_g v>, c_g=<c|P_g v>,
b_g=<b|P_g v>, and e,c,b their sums. Let n_g be the ordinary
size of g, s_g=sum of chi in g, and
 T_g(A,B)=(n_g(||A||^2+||B||^2)+2 s_g Re<A,B>)/N.
For each g, put a_g=e_g-c_g, d_g=b_g-e_g, a=e-c, d=b-e.
The exact energy is
 sum_g [T_g(a-a_g,d-d_g)+T_complement_g(a_g,d_g)
      + ||1_(g=0)c-c_g||^2].
The complement has ordinary size N-n_g and signed sum -s_g.
This expression includes arbitrary vector-valued amplitudes and
all interference. It depends on coherent group sums, not just
the probability mass at exceptional y.

Let F,R,E be the sum of squared commutators for the fresh,
revisit, erase blocks respectively. With m=N-n_0,
 F=2m||b||^2/N,
 E=||sum_(g!=0)c_g||^2+sum_(g!=0)||c_g||^2.
Erase outputs are orthogonal to ordinary outputs; fresh and
revisit can interfere. Exactly
 ||[W,Q]v||^2=F+R+E+2 Re sum_g
       <[P_g,Q_fresh]v,[P_g,Q_revisit]v>.
So the upper bound is E+(sqrt(F)+sqrt(R))^2, not F+R+E.
The code evaluates the exact grouped formula and each sector
for real scalar examples; the operator proof covers complex
auxiliary Hilbert vectors. For fresh mass alone the local
squared factor is exactly 2m/N, not 12m/N.

## 3. Known-output revisit theorem
Suppose a local reference block is v=F_comp|y> tensor u,
where F_comp is the compression unitary and u is a normalized
plain auxiliary vector; equivalently the ordinary oracle value
at this address is known exactly on this branch. Then
v=(|y>-|e>/sqrt(N)+|bottom>/sqrt(N)) tensor u,
and Qv=chi(y)v. Let J be the constant record isometry for the
group of y, extended on the local space. J commutes with Q.
Therefore [W,Q]v=(chi(y)I-Q)(W-J)v.
At coordinate y, W-J vanishes. At all other coordinates its
action on plain slots has norm at most sqrt(2), by the same
orthogonal-label argument. The total database probability
outside y is (N-1)/N^2+1/N. Consequently
 ||[W,Q]v||^2 <= 8*((N-1)/N^2+1/N)
               =16/N-8/N^2.
This holds for all label partitions, irrespective of number of
roots m or exceptional mass. An ordinary previously queried
output y may be stored coherently in a history register, and
the theorem sums over orthogonal y blocks IF that history is
preserved by the current local commutator. Do not project onto
a guessed history in the actual algorithm. Arbitrary revisits
of superposition queries need not meet this hypothesis.
For an actual classical known-value query the state is reachable
in one hash call with conditional observed y; this improves the
previous known-output obstruction substantially.

## 4. Physical subspace alone cannot beat 12 uniformly
Take a binary partition with E of size m, chi=-1 on E,
and bottom in complement. Put u=m/N<=1/2 and
 v=(1_E-u*1_Y)/sqrt(m(1-u)), bottom amplitude zero.
This is an exactly physical normalized vector. Direct evaluation
of the grouped identity gives
 ||[W,Q]v||^2 =
 2u(1-u)(6-9u)+2u^2(2-3u)^2/(1-u).
As u tends to zero the ratio to u tends to 12. Thus a better
uniform leading constant cannot follow just from physicality,
plain slots and the abstract label partition hypotheses.
This is a local Hilbert-space obstruction, NOT a claim that
this vector is efficiently reachable in actual BCS or that a
native MMCS realizes every chosen partition. The two-label
pattern is possible in the abstract class, e.g. a leaf with
a fixed input and different cap-dependent records only when
appropriate labels are actually distinct; no native tightness
claim is made. Specifically distinct caps often give distinct
label tuples, so treating the whole E as a single class is
a deliberately relaxed worst-case model.

## 5. Conditional global budget
If an actual reduction proves orthogonal invariant known-output
flags at each hash call, let G be the sum of their squared
masses; let B1,B2 be sums of first and second exceptional
moments on the remaining blocks. Then Minkowski over each
slot, Cauchy over t slots, and prior plain norm give
 sqrt(kappa_online)<=sqrt(t*(16G+12B1)/N)+6sqrt(t B2)/N.
The code evaluates a rational upward-rounded BigInt envelope.
Example all t=2^128 hash slots known, G=t,B1=B2=0, gives
252 bits of the squared-root probability metric. This is
a limiting illustration, NOT a realizable full reduction:
initial fresh queries, Record, Extract and unknown coherent
revisits remain. Without a reachability bound for B1/B2 the
universal 118.417119441-bit screen remains unchanged. Never
apply the 16/N result to arbitrary revisit sectors or infer
a global PQ128 result from this example.
The next theorem should bind the coherent sums e_g,c_g to
actual Record/Extract admissibility and reachability. It must
handle erased/recomputed output flags and full superpositions.

## Validation
1280 real-vector grouped identities compared with direct matrix
commutators, 1280 known-output examples with arbitrary random
label partitions, including 640 physical input vectors in the
first set. Four increasingly large fields demonstrate the
known-output bound and local constant-12 obstruction. These
are numeric tests, not a simulation of an actual quantum attack.
No native protocol changes, SHA512 preserved. Previous CI
partially complete at commit time; new CI pending.
