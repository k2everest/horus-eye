import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeField,foldWord} from './rrbr-fri-fold.mjs';
import {referenceChecks,foldBudget,relaxedDegrees} from './rrbr-terminal-covering.mjs';
test('persistent weighted covering on fixed words, binary and injected folds',()=>{
 const r=referenceChecks(makeField(5),foldWord);
 assert.equal(r.cases,18750);assert.equal(r.proverCases,3125);assert.equal(r.terminalCases,16);
});
test('exact rational budget, relaxed degree and no PQ claim',()=>{
 const top=1n<<26n,K=7n*top/32n,arities=Array(23).fill(3);
 const b=foldBudget({top,K,arities,fieldSize:2013265921n**16n,queries:512});
 assert.ok(b.terminalBits>180&&b.terminalBits<184);
 assert.equal(b.pq128Demonstrated,false);
 assert.equal(relaxedDegrees({rows:4n,chunks:2n,symbolicDegree:3n}).identityDegree,24n);
 assert.throws(()=>foldBudget({top,K:top/3n,arities,fieldSize:2013265921n**16n,queries:512}));
});
