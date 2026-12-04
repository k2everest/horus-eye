import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {sha512Schedule,runSha512Oracle,wordHex} from './reversible-sha512.mjs';
test('SHA512 oracle, padding boundaries, and nonzero XOR target',()=>{
  for(const len of [0,1,3,111,112,127,128,129,157,256,511]){
    const bytes=Uint8Array.from({length:len},(_,i)=>(i*37+len)&255);
    const c=sha512Schedule(len),a=runSha512Oracle(c,bytes);
    assert.equal(wordHex(a.output),createHash('sha512').update(bytes).digest('hex'));
    const target=Array.from({length:8},(_,i)=>BigInt(i+1));
    const b=runSha512Oracle(c,bytes,target);
    assert.deepEqual(b.output,a.output.map((x,i)=>x^target[i]));
    assert.deepEqual(runSha512Oracle(c,bytes,b.output).output,target);
    assert.equal(b.cleanWorkspace,true);
    assert.equal(c.bit_gate_netlist_complete,false);
  }
});
