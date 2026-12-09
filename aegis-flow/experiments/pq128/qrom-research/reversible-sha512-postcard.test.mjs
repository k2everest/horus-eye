import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {sha512Schedule,paddedWords,wordHex} from './reversible-sha512.mjs';
import {executeSha512Bits} from './reversible-sha512-bits.mjs';
import {compilePostcardWindow,runPostcardWindow,decodeWindowOutput} from './reversible-postcard-window.mjs';
test('full SHA512 elementary gates agree with Node SHA512 across padding boundary',()=>{
  for(const len of [0,3,111,112,157]){
    const bytes=Uint8Array.from({length:len},(_,i)=>(i*37+97)&255);
    const s=sha512Schedule(len),p=paddedWords(bytes);
    const r=executeSha512Bits(s,p);
    assert.equal(wordHex(r.output),createHash('sha512').update(bytes).digest('hex'));
    assert.equal(r.cleanWorkspace,true);
    const target=Array.from({length:8},(_,i)=>BigInt(i+1));
    const r2=executeSha512Bits(s,p,target);
    assert.deepEqual(r2.output,r.output.map((x,i)=>x^target[i]));
    assert.deepEqual(executeSha512Bits(s,p,r2.output).output,target);
    assert.equal(r.gates,r.byType.X+r.byType.CX+r.byType.CCX);
  }
});
test('canonical postcard u64 windows and invalid overflow',()=>{
  const c=compilePostcardWindow('u64');
  for(const n of [0n,127n,128n,16383n,16384n,2n**32n-1n,2n**63n,2n**64n-1n,...Array.from({length:128},(_,i)=>BigInt(i*7919))]){
    let x=n,i=0;const bytes=new Uint8Array(10);do{bytes[i++]=Number(x&127n)|(x>127n?128:0);x>>=7n;}while(x);
    const out=runPostcardWindow(c,bytes);
    assert.deepEqual(decodeWindowOutput(c,out),{valid:true,length:i,value:n});
    assert.ok(runPostcardWindow(c,bytes,out).every(x=>x===0));
  }
  for(const x of [[128,0],[255,0],Array(10).fill(128),[...Array(9).fill(255),2]]){
    const b=new Uint8Array(10);b.set(x);assert.deepEqual(decodeWindowOutput(c,runPostcardWindow(c,b)),{valid:false,length:0,value:0n});
  }
});
test('Montgomery wire representation is range checked without conversion',()=>{
  const c=compilePostcardWindow('babybear');
  for(const n of [0,1,2013265920,2013265921,4294967295]){
    const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,n,true);
    const out=runPostcardWindow(c,b);assert.deepEqual(decodeWindowOutput(c,out),{valid:n<2013265921,value:BigInt(n<2013265921?n:0)});
    assert.ok(runPostcardWindow(c,b,out).every(x=>x===0));
  }
});
