import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkReference,makeField,extractCurve} from './rrbr-fri-fold.mjs';
test('native binary fold and quadratic injection: exact extraction and bad challenge count',()=>{const r=checkReference();assert.equal(r.exact,34);assert.equal(r.corrupt,256);assert.equal(r.branchChecks,4352);assert.equal(r.rootCases,4912);});
test('distinct challenges required',()=>assert.throws(()=>extractCurve(makeField(17),[1,1],[[1],[2]])));
