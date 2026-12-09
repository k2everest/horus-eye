import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileDigestCap,runDigestCap} from './reversible-mmcs-digest-cap.mjs';
const d=n=>new Uint8Array(64).fill(n);
function* toy(a,b,o){for(let i=0;i<512;i++){yield ['CX',a[i],o[i]];yield ['CX',b[i],o[i]];}}
test('fixed injected position outputs path preimages across different query sets',()=>{
 const c=compileDigestCap({logTall:2,capHeight:1,slots:2,compactSlots:2,injectionLevels:[1],extractPosition:{level:1,index:0}});
 const cap=[d(1^2^8),d(3^4^16)];
 const a={queries:[{active:true,index:0,groups:[d(1),d(8)]},{active:true,index:2,groups:[d(3),d(16)]}],count:2,compact:[d(2),d(4)],cap};
 const b={queries:[{active:true,index:0,groups:[d(1),d(8)]},{active:true,index:1,groups:[d(2),d(8)]}],count:0,compact:[d(0),d(0)],cap};
 const x=runDigestCap(c,a,toy),y=runDigestCap(c,b,toy);
 assert.equal(x.out[0],1);assert.equal(x.out[1],1);assert.deepEqual(x.out,y.out);
 assert.equal(c.pathOut.length,1);assert.equal(c.pathOut[0].kind,'inject');
 const read=(start)=>Array.from({length:64},(_,i)=>x.out.slice(start+8*i,start+8*i+8).reduce((n,v,j)=>n|(v<<j),0));
 assert.deepEqual(read(2),Array.from(d(1^2)));assert.deepEqual(read(514),Array.from(d(8)));
 assert.ok(runDigestCap(c,a,toy,0,x.out).out.every(v=>!v));
 const invalid=runDigestCap(c,{...a,count:1},toy);assert.ok(invalid.out.every(v=>!v));
 const absent={queries:[{active:true,index:2,groups:[d(3),d(16)]},{active:true,index:3,groups:[d(4),d(16)]}],count:0,compact:[d(0),d(0)],cap};
 const z=runDigestCap(c,absent,toy);assert.equal(z.out[0],1);assert.ok(z.out.slice(1).every(v=>!v));
});
