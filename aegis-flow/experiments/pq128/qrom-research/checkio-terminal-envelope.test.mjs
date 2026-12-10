import {test} from 'node:test';
import assert from 'node:assert/strict';
import {terminalCheckIoEnvelope} from './checkio-terminal-envelope.mjs';
function observed(height,finalHeight,capHeight,inputBatches,indices){
  let count=0;
  const heights=[...Array(inputBatches).fill(height),...Array.from({length:height-finalHeight},(_,i)=>height-1-i)];
  for(const h of heights)for(let l=capHeight;l<=h;l++)
    count+=new Set(indices.map(i=>Math.floor(i/2**(height-l)))).size;
  return BigInt(count);
}
test('exhaustive small domains attain the simultaneous level bound',()=>{
  for(let height=1;height<=4;height++)for(let finalHeight=0;finalHeight<=height;finalHeight++)for(let capHeight=0;capHeight<=finalHeight;capHeight++){
    const n=2**height,max=Array(n+1).fill(0n);
    for(let mask=0;mask<2**n;mask++){
      const indices=Array.from({length:n},(_,i)=>i).filter(i=>(mask>>>i)&1);
      const count=observed(height,finalHeight,capHeight,2,indices);
      if(count>max[indices.length])max[indices.length]=count;
    }
    for(let q=0;q<=n;q++)assert.equal(terminalCheckIoEnvelope({height,finalHeight,capHeight,inputBatches:2,querySlots:q}).hashes,max[q]);
  }
});
test('native geometry and unintegrated candidate',()=>{
  for(const [querySlots,hashes] of [[320,89808n],[512,136464n]]){
    const r=terminalCheckIoEnvelope({height:26,querySlots});
    assert.equal(r.hashes,hashes);assert.equal(r.cleanLiftCalls,2n*hashes);
    assert.equal(r.liftAndEraseCalls,4n*hashes);assert.equal(r.liftEraseAndForwardCheckCalls,5n*hashes);
    assert.equal(r.extractionCalls,null);assert.equal(r.restorationCalls,null);assert.equal(r.pq128Demonstrated,false);
  }
});
test('duplicates saturate, invalid geometry rejected',()=>{
  assert.equal(terminalCheckIoEnvelope({height:4,querySlots:32}).hashes,terminalCheckIoEnvelope({height:4,querySlots:16}).hashes);
  assert.throws(()=>terminalCheckIoEnvelope({height:2,querySlots:1}));
  assert.throws(()=>terminalCheckIoEnvelope({height:26,querySlots:-1}));
});
