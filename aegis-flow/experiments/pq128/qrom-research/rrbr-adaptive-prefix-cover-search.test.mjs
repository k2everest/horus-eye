import test from 'node:test';
import {groverPlan,adaptiveBudget,exhaustiveCoverSize} from './rrbr-adaptive-prefix-cover-search.mjs';
function req(v,e){if(!v)throw Error(e);}
function searchState(K,marked){
 const r=Number(groverPlan(BigInt(K)).iterations),theta=Math.PI/(4*r+2),s=Math.sin(theta);
 const v=Array(K).fill(s);v.push(Math.sqrt(Math.max(0,1-K*s*s)));let a=v.slice();
 for(let i=0;i<r;i++){if(marked>=0)a[marked]*=-1;const d=a.reduce((t,x,j)=>t+x*v[j],0);a=a.map((x,j)=>2*d*v[j]-x);}
 return {v,a,r};
}
function checks(){
 let n=0;
 for(const K of [1,2,3,4,5,7,8,15,16,17,28,31,32,63,64,127,128,224,255,256,511,512,1024]){
  const p=groverPlan(BigInt(K));req(p.queries===4n*(p.iterations+1n)+1n,"CALLS");
  const zero=searchState(K,-1);req(Math.hypot(...zero.a.map((x,i)=>x-zero.v[i]))<1e-11,"ZERO_MARK");
  for(let j=0;j<K;j++){const {a}=searchState(K,j);req(Math.abs(a[j]-1)<1e-10&&a.reduce((t,x,i)=>t+(i===j?0:x*x),0)<1e-18,"UNIQUE_MARK");n++;}
  // clean reverse with marked predicate unchanged: Q^{-1}=phase*reflection
  for(const marked of [-1,0,K-1]){const {a,v,r}=searchState(K,marked);let b=a.slice();for(let i=0;i<r;i++){const d=b.reduce((t,x,j)=>t+x*v[j],0);b=b.map((x,j)=>2*d*v[j]-x);if(marked>=0)b[marked]*=-1;}req(Math.hypot(...b.map((x,i)=>x-v[i]))<1e-10,"UNCOMPUTE");n++;}
 }
 req(exhaustiveCoverSize({genesisCount:2n,suffixCount:3n,depth:4n})===80n,"TRIE_SIZE");n++;
 const b=adaptiveBudget({slots:1n<<57n,hashMass:1n<<57n,candidates:224n,coverageNumerator:0n});
 req(b.plan.queries===65n&&b.oracleCallCeiling===65n*(1n<<57n),"RESOURCE");n++;
 req(adaptiveBudget({slots:10n,hashMass:10n,candidates:224n,coverageNumerator:10n}).jointSquared===b.denominator,"MISSING_COVER");n++;
 req(adaptiveBudget({slots:0n,hashMass:0n,candidates:0n,coverageNumerator:0n}).jointSquared===0n,"ZERO");n++;
 let threw=false;try{adaptiveBudget({slots:1n,hashMass:1n,candidates:1n});}catch{threw=true;}req(threw,"REQUIRE_COVER_INPUT");n++;
 return n;
}
test('exact zero/one mark search and resource accounting',()=>req(checks()===3407,'CHECK_COUNT'));
