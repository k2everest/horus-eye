import {test} from 'node:test';
import assert from 'node:assert/strict';
import {uniquePathSector} from './cpb-path-sector-refinement.mjs';
import {inventoryFromGeometry,terminalCheckIoUpperBound,interactiveCompilerDiagnostic,checkJointSectorBlocks,jointBudget} from './cpb-rbr-composition.mjs';
test('native-shaped five PCS commitments and binary FRI folds; duplicates projected',()=>{
 const x=inventoryFromGeometry({inputHeights:[6,6,5,6,6],publicIndex:3,foldArities:[1,1,1],globalHeight:6,indices:[0,1,32,32]});
 assert.equal(x.multiproofBatches,8);assert.equal(x.privateBatches,7);
 assert.equal(x.authenticatedRowSlots,32);
 assert.equal(x.commits[2].distinctProjectedRows,2);assert.equal(x.commits[5].distinctProjectedRows,2);
 assert.equal(x.actualQuantumCpbInvocations,null);
});
test('joint good-sector property on two fixed paths',()=>{
 const x=checkJointSectorBlocks(uniquePathSector);
 assert.equal(x.blocks,24576);assert.ok(x.completeBlocks>0&&x.missingBlocks>0&&x.ambiguousBlocks>0);
});
test('financial geometry counts and conditional single-joint-screen not RBR',()=>{
 const x=interactiveCompilerDiagnostic({inputHeights:Array(5).fill(26),publicIndex:3,foldArities:Array(23).fill(1),globalHeight:26,querySlots:320});
 assert.equal(x.multiproofBatches,28);assert.equal(x.authenticatedRowSlots,8960);
 assert.equal(x.theoremInstantiationProved,false);
 const b=jointBudget({Q:1n<<128n,C:1n<<40n,D:500000n});
 assert.equal(b.conditionalNumericScreenPassed,true);assert.equal(b.adaptiveRewindingCompositionProved,false);
 assert.equal(b.pq128Demonstrated,false);
});

test('uniform terminal CheckIO bound is attained by evenly spaced draws in both geometries',()=>{
 for(const [height,expected] of [[16,57536],[26,179616]]){
  const shape={inputHeights:Array(5).fill(height),publicIndex:3,
   foldArities:Array(height-3).fill(1),globalHeight:height,querySlots:320};
  const bound=terminalCheckIoUpperBound(shape);
  assert.equal(bound.maxModeledCleanCheckIoCalls,expected);
  assert.equal(bound.quantumExtractionOracleCalls,null);
  assert.equal(bound.quantumStateRestorationOracleCalls,null);
  const indices=Array.from({length:320},(_,i)=>Math.floor(i*2**height/320));
  const {commits}=inventoryFromGeometry({...shape,indices});
  let observed=0;
  for(const commit of commits){
   let frontier=new Set(indices.map(index=>index>>(height-commit.logRows)));
   observed+=frontier.size;
   for(let level=commit.logRows;level>3;level--){
    frontier=new Set([...frontier].map(index=>index>>1));
    observed+=frontier.size;
   }
  }
  assert.equal(2*observed,expected);
 }
});
