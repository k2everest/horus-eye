import {test} from 'node:test';
import assert from 'node:assert/strict';
import {native512Fixture} from '../native/fixtures.mjs';
import {financialStatementDigest512} from '../financial/relation.mjs';
import {compileReversibleTransfer512,runReversibleTransfer512,streamFinancialTrace512} from './reversible-financial-prover.mjs';

function synthetic(leafCount=1){
  const {statement,witness}=native512Fixture({leafCount,value:'100',outputValue:'99',fee:'1'});
  const expectedStatementDigest=financialStatementDigest512(statement);
  const plan=compileReversibleTransfer512({statement,expectedStatementDigest});
  return {plan,witness,statement};
}

test('complete six SHA-512 computation toggles the verdict and restores every other bit',()=>{
  const {plan,witness,statement}=synthetic();
  assert.equal(plan.hashCalls,6);
  assert.equal(plan.wireCount,3_062_706);
  assert.equal(plan.equalities,2650);
  assert.equal(plan.totalBits,11_456_614);
  assert.equal(plan.traceRows,4_194_304);
  const original=structuredClone(witness);
  const first=runReversibleTransfer512(plan,witness);
  assert.equal(first.target,1);
  assert.deepEqual(first.gateCounts,{X:72884,CX:20160875,CCX:2144328});
  assert.equal(first.totalGates,22_378_087);
  assert.ok(first.inputsRestored && first.workspaceClean);
  assert.equal(runReversibleTransfer512(plan,witness,first.target).target,0);
  assert.ok(!first.nativeProofGenerated && !first.plonky3InternalsReversible && !first.pq128Demonstrated);
  assert.ok(!JSON.stringify({plan,first}).includes(witness.inputs[0].spend_secret));
  assert.ok(JSON.stringify(witness)===JSON.stringify(original));
  for(const change of [
    w=>{w.inputs[0].spend_secret='00'.repeat(64);},
    w=>{w.inputs[0].membership.leaf_index=1;},
    w=>{w.outputs[0].value='100';},
  ]){
    const changed=structuredClone(witness);
    change(changed);
    const rejected=runReversibleTransfer512(plan,changed,1);
    assert.equal(rejected.target,1);
    assert.ok(rejected.inputsRestored && rejected.workspaceClean);
    assert.deepEqual(rejected.gateCounts,first.gateCounts);
  }
  assert.throws(()=>runReversibleTransfer512({...plan},witness),/INVALID_FINANCIAL_EXECUTION/);
  assert.throws(()=>runReversibleTransfer512(plan,witness,2),/INVALID_FINANCIAL_EXECUTION/);
  assert.throws(()=>compileReversibleTransfer512({statement:{...statement,fee:'2'},
    expectedStatementDigest:plan.statementDigest}),/UNTRUSTED_FINANCIAL_STATEMENT/);
});

test('the inverse matches every public elementary operation in reverse order',()=>{
  const {plan}=synthetic();
  const n=11_189_043;
  // Three wire IDs per instruction, with -1 for an unused operand.
  const tape=new Int32Array(n*3);
  let cursor=0;
  function sink(reverse){
    function visit(a,b=-1,c=-1){
      if(reverse){
        cursor-=3;
        if(cursor<0||tape[cursor]!==a||tape[cursor+1]!==b||tape[cursor+2]!==c)
          throw Error('GATE_INVERSE_MISMATCH');
      }else{
        tape[cursor++]=a;tape[cursor++]=b;tape[cursor++]=c;
      }
    }
    return {x:visit,cx:visit,ccx:visit};
  }
  const control=streamFinancialTrace512(plan,'forward',sink(false));
  assert.equal(cursor,tape.length);
  assert.equal(streamFinancialTrace512(plan,'inverse',sink(true)),control);
  assert.equal(cursor,0);
  assert.throws(()=>streamFinancialTrace512(plan,'skip',sink(true)),/TRUSTED_FINANCIAL_PLAN/);
});

test('the same reversible stream handles nonempty odd-width membership paths',()=>{
  const {plan,witness}=synthetic(3);
  assert.equal(plan.hashCalls,8);
  const valid=runReversibleTransfer512(plan,witness);
  assert.equal(valid.target,1);
  witness.inputs[0].membership.siblings[0]='00'.repeat(64);
  const bad=runReversibleTransfer512(plan,witness);
  assert.equal(bad.target,0);
  assert.deepEqual(bad.gateCounts,valid.gateCounts);
  assert.ok(bad.workspaceClean && bad.inputsRestored);
});
