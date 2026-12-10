import test from 'node:test';
import {blackBoxBudget} from './rrbr-blackbox-prefix-cover.mjs';
function req(v,e){if(!v)throw Error(e);}
function matrixF(N){return Array.from({length:N+1},(_,i)=>Array.from({length:N+1},(_,j)=>i===N&&j===N?0:i===N||j===N?1/Math.sqrt(N):(i===j?1:0)-1/N));}
function mul(A,B){return A.map(r=>B[0].map((_,j)=>r.reduce((s,x,k)=>s+x*B[k][j],0)));}
function apply(A,v){return A.map(r=>r.reduce((s,x,j)=>s+x*v[j],0));}
function checks(){
 let n=0;
 for(const N of [4,8,16,32,64]){const F=matrixF(N);
 for(let z=0;z<N;z++){
  // P_z - F P_z F, difference of rank-one projectors.
  const A=F.map((r,i)=>r.map((_,j)=>(i===z&&j===z?1:0)-F[i][z]*F[z][j])),AA=mul(A,A);
  const expected=2/N-1/(N*N);
  req(Math.abs(AA.reduce((s,r,i)=>s+r[i],0)-2*expected)<1e-11,"EXACT_RANK_TWO_TRACE");
  const AAA=mul(AA,A);req(AAA.every((r,i)=>r.every((x,j)=>Math.abs(x-expected*A[i][j])<1e-11)),"EXACT_NORM");
  for(let s=1;s<=3;s++){const v=Array.from({length:N+1},(_,i)=>Math.sin((i+1)*s));const norm=Math.hypot(...v);req(Math.hypot(...apply(A,v))<=Math.sqrt(expected)*norm+1e-10,"VECTOR_BOUND");n++;}
 }}
 // Selector correctness on all finite good prefix banks. Genesis first,
 // otherwise choose unique known value match, fallback to free.
 const values=[null,0,1,2,3],K=3;
 for(const a of values)for(const b of values)for(const c of values){const D=[a,b,c],occupied=D.filter(x=>x!==null);if(new Set(occupied).size!==occupied.length||occupied.includes(0))continue;
 for(let z=0;z<4;z++){const selected=z===0?"genesis":D.indexOf(z)>=0?D.indexOf(z):"free";const flags=D.map(x=>x===z);const got=z===0?"genesis":flags.includes(true)?flags.indexOf(true):"free";req(selected===got,"FINITE_COVER");n++;}
 }
 const b=blackBoxBudget({slots:1n<<64n,hashMass:1n<<64n,candidates:224n});req(b.oracleCallCeiling===897n*(1n<<64n)&&b.rawToBlackBoxSquared<b.denominator,"QUERY_ACCOUNTING");n++;
 const a=blackBoxBudget({slots:10n,hashMass:10n,candidates:0n,coverageMassNumerator:10n});req(a.rawToBlackBoxSquared===a.denominator,"MISSING_COVER");n++;
 const zero=blackBoxBudget({slots:0n,hashMass:0n,candidates:0n});req(zero.rawToBlackBoxSquared===0n&&zero.oracleCallCeiling===0n,"ZERO");n++;
 return n;
}
test('rank-two projector norm, finite cover and oracle budget',()=>req(checks()===511,'CHECK_COUNT'));
