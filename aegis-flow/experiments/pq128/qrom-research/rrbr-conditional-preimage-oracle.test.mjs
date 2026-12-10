import test from 'node:test';
import {geometry,decodeRank,encodeRank,rankFromSeed,fieldBlocks,bitBlock,conditionalBudget} from './rrbr-conditional-preimage-oracle.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){
 let n=0;
 for(const M of [2n,4n,8n,16n])for(let p=2n;p<=M;p++)for(let R=1;R<=3;R++){
  const g=geometry(M,p,R),seen=new Set();
  for(let c=0n;c<p;c++)for(let rank=0n;rank<g.A;rank++){
   const d=decodeRank(g,c,rank);req(d.words.findIndex(x=>x>=g.tau)===d.retry&&d.words[d.retry]%p===c,"DECODE");
   req(encodeRank(g,c,d.words)===rank,"INVERSE");const k=d.words.join();req(!seen.has(k),"DUPLICATE");seen.add(k);n++;
  }
  req(BigInt(seen.size)===M**BigInt(R)-g.tau**BigInt(R),"SURJECTIVE");
  const U=1n<<12n;if(U>=g.A){let counts=Array(Number(g.A)).fill(0);let bad=0;for(let s=0n;s<U;s++){const x=rankFromSeed(g,s,12);if(x.usedFallback)bad++;else counts[Number(x.rank)]++;}
   req(BigInt(bad)===U%g.A&&counts.every(v=>v===counts[0]),"SEED_UNIFORM");n++;}
 }
 const g=geometry(1n<<128n,2013265921n,4);
 for(const c of [0n,1n,g.p-1n,g.tau])for(let t=0;t<4;t++){let offset=g.weights.slice(0,t).reduce((s,w)=>s+w,0n);for(const rank of [offset,offset+g.weights[t]-1n]){const d=decodeRank(g,c,rank);req(d.retry===t&&encodeRank(g,c,d.words)===rank,"NATIVE_BOUNDARY");n++;}}
 const v=fieldBlocks(17n,123456n,[1n,2n,3n,4n]);req((v.blocks[v.retry]>>384n)%g.p===17n&&v.blocks.every((x,i)=>(x&((1n<<384n)-1n))===BigInt(i+1)),"BLOCKS");n++;
 for(const bits of [0,1,16,26,30]){const c=(1n<<BigInt(bits))-1n,aux=(1n<<BigInt(512-bits))-1n;const x=bitBlock(c,aux,bits);req(x===(1n<<512n)-1n&&((x>>480n)&((1n<<BigInt(bits))-1n))===c,"BIT_INSERT");n++;}
 const b=conditionalBudget({rawSlots:1n<<64n});req(b.totalCallsCeiling===1n<<66n&&b.auxiliaryWordBits===2560n,"BUDGET");n++;
 req(conditionalBudget({rawSlots:0n}).squaredNumerator===0n,"ZERO");n++;return n;
}
test('conditional preimage bijection, finite seed conditioning and oracle budget',()=>req(checks()===68863,'CHECK_COUNT'));
