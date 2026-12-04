# Fixed-position coherent dependency extraction
Research only; HOLD_NO_GO.

The optional fixed public coordinate (injection level and row index)
adds a found flag, raw salted group preimage and ordered compression
preimages to the existing byte-cap XOR oracle. At the target injection
layer it returns (merged child digest, group hash). For each ancestor
it returns the merge pair and any subsequent injection pair. At level
zero, the raw group determines the leaf hash directly. Only valid
openings that query the fixed coordinate produce extraction output.
The representative query is chosen by reversible first-match logic
and is not emitted or measured. Output masking and reverse sweep
leave all non-output workspace zero.

The raw group fixes every row and salt at that height for fixed public
widths. Each ancestor compression preimage fixes the selected child
digest; the ordered dependency data determines the target answer.
To use this in a CPB hybrid, first fix cap, shape and target coordinate.
Start with the selected cap digest and move down, replacing a
measurement of each hash preimage by the appropriate collapsing
experiment, with previous measured parent preimages as classical
side information. The final raw group measurement determines the
answer, hence D_path D_answer = D_path. Apply the same chain of
hybrids starting with answer already measured, giving a conditional
twice-sum of hash collapsing advantages. This is a proof plan,
not a completed reduction: admissibility of reductions with
auxiliary quantum state, length/domain-specific collapsing,
native accepted encoding equivalence and resource bounds remain
open. Do not infer concrete SHA512 collapsing from the tests.

CI adds an exact native small fixture cross-check of extracted
preimages against Node SHA512 across two query sets with distinct
sibling counts and the same fixed coordinate and cap. A separate
toy-hash unit test checks routing, absent target and invalid cases.
No claim of full native CPB, RBR knowledge or PQ128. The circuit
still has fixed query count and public geometry, bounded capacity,
and no ExtensionMmcs or full-size resource guarantee.
