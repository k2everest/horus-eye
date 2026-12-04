import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileDigestCap,runDigestCap,decodeRoute,createNodeOracle} from './reversible-mmcs-digest-cap.mjs';
import {sha512Schedule} from './reversible-sha512.mjs';
import {sha512BitGates} from './reversible-sha512-bits.mjs';
const dig=n=>new Uint8Array(64).fill(n);
const hash=(a,b)=>createHash('sha512').update('AEGIS_V4_P3_NODE_SHA512_V2\0').update(a).update(b).digest();
test('route exact 512-bit digests by coherent frontier rank and reject wrong count',()=>{
 const c=compileDigestCap({logTall:3,capHeight:0,slots:3,compactSlots:9,routeOnly:true});
 const input={queries:[1,2,5].map(index=>({active:true,index,groups:[dig(0)]})),count:4,compact:Array.from({length:9},(_,i)=>dig(i+1)),cap:[]};
 const r=runDigestCap(c,input),d=decodeRoute(c,r.out);
 assert.equal(d.valid,true);
 assert.deepEqual(d.digests.filter(p=>p.digest[0]).map(p=>[p.level,p.index,p.digest[0]]),[[0,0,1],[0,3,2],[0,4,3],[1,3,4]]);
 for(const p of d.digests)assert.ok(p.digest.every(x=>x===p.digest[0]));
 assert.ok(runDigestCap(c,{...input,count:3}).out.every(x=>x===0));
 assert.ok(runDigestCap(c,input,null,0,r.out).out.every(x=>x===0));
 assert.deepEqual(runDigestCap(c,{...input,queries:input.queries.slice().reverse()}).out,r.out);
});
test('elementary SHA512 node and mixed-height injection authenticate cap; tampered sibling rejects',()=>{
 const c=compileDigestCap({logTall:1,capHeight:0,slots:1,compactSlots:1,injectionLevels:[1]});
 const node=createNodeOracle(sha512Schedule(Buffer.byteLength('AEGIS_V4_P3_NODE_SHA512_V2\0')+128),sha512BitGates);
 const left=dig(1),right=dig(2),injected=dig(3),cap=hash(hash(left,right),injected);
 const input={queries:[{active:true,index:0,groups:[left,injected]}],count:1,compact:[right],cap:[cap]};
 const r=runDigestCap(c,input,node.oracle,node.scratchSize);
 assert.equal(r.out[0],1);assert.equal(r.cleanWorkspace,true);assert.equal(c.hashInvocations,2);
 const bad=right.slice();bad[31]^=1;
 assert.equal(runDigestCap(c,{...input,compact:[bad]},node.oracle,node.scratchSize).out[0],0);
 assert.equal(runDigestCap(c,input,node.oracle,node.scratchSize,r.out).out[0],0);
});
test('duplicate inconsistent normalized digest rejects, no compression above cap',()=>{
 const c=compileDigestCap({logTall:1,capHeight:1,slots:2,compactSlots:0});
 const input={queries:[{active:true,index:0,groups:[dig(1)]},{active:true,index:0,groups:[dig(1)]}],count:0,compact:[],cap:[dig(1),dig(2)]};
 assert.equal(runDigestCap(c,input).out[0],1);
 assert.equal(runDigestCap(c,{...input,queries:[input.queries[0],{...input.queries[1],groups:[dig(2)]}]}).out[0],0);
 assert.equal(runDigestCap(c,{...input,queries:[]}).out[0],0);
 assert.equal(c.quantum_cpb_proved,false);
});
