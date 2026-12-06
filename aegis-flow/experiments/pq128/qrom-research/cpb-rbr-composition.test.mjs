import {test} from 'node:test';
import assert from 'node:assert/strict';
import {uniquePathSector} from './cpb-path-sector-refinement.mjs';
import {inventoryFromGeometry,interactiveCompilerDiagnostic,checkJointSectorBlocks,jointBudget} from './cpb-rbr-composition.mjs';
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
