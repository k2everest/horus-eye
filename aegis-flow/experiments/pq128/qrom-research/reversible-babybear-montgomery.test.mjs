import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileMontgomeryDecode,runMontgomeryDecode} from './reversible-babybear-montgomery.mjs';
test('canonical extraction via 32 modular halvings, clean inverse',()=>{
 const c=compileMontgomeryDecode(),p=2013265921n,R=1n<<32n;
 for(const n of [0n,1n,2n,p-1n,...Array.from({length:64},(_,i)=>BigInt(i)*1234567n)]){
   const raw=n*R%p,out=runMontgomeryDecode(c,raw);
   assert.equal(out,1n|(n<<1n));assert.equal(runMontgomeryDecode(c,raw,out),0n);
 }
 for(const n of [p,p+1n,0xffffffffn])assert.equal(runMontgomeryDecode(c,n),0n);
 for(const [op,...w] of c.gates){assert.ok(['X','CX','CCX'].includes(op));assert.equal(new Set(w).size,w.length);}
});
