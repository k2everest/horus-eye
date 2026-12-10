import test from 'node:test';
import {targetBudget} from './rrbr-protected-target-persistence.mjs';
function req(v,e){if(!v)throw Error(e);}
function mat(N){const c=Array.from({length:N},(_,i)=>i%2?1:-1),Q=Array.from({length:N+1},()=>Array(N+1).fill(0)),F=Q.map(r=>r.slice());for(let i=0;i<N;i++){Q[i][N]=Q[N][i]=c[i]/Math.sqrt(N);F[i][N]=F[N][i]=1/Math.sqrt(N);for(let j=0;j<N;j++){Q[i][j]=(i===j?c[i]:0)+(1-c[i]-c[j])/N;F[i][j]=(i===j?1:0)-1/N;}}return {Q,F};}
function mul(A,B){return A.map(r=>B[0].map((_,j)=>r.reduce((s,x,k)=>s+x*B[k][j],0)));}
function apply(A,v){return A.map(r=>r.reduce((s,x,i)=>s+x*v[i],0));}
function norm(v){return Math.hypot(...v);}
function checks(){
 let count=0;
 for(const N of [4,8,16,32,64]){const {Q,F}=mat(N),FF=mul(F,F);for(let i=0;i<=N;i++)for(let j=0;j<=N;j++)req(Math.abs(FF[i][j]-(i===j?1:0))<1e-12,"COMPRESSION_UNITARY");
 for(let k=1;k<=N;k*=2){const S=new Set(Array.from({length:k},(_,i)=>i));
 const g=Array.from({length:N+1},(_,i)=>i===N?1:S.has(i)?0:1),s=g.map(x=>1-x);
 // Exact rank-one cross block F_{S,Sbar} norm squared.
 const cross=F.reduce((a,r,i)=>a+(s[i]?r.reduce((b,x,j)=>b+g[j]*x*x,0):0),0);
 req(Math.abs(cross-(2*k/N-k*k/(N*N)))<1e-12,"EXACT_TERMINAL_NORM");count++;
 for(let seed=1;seed<=12;seed++){let v=g.map((x,i)=>x*Math.sin((i+1)*seed));const n=norm(v);v=v.map(x=>x/n);
 req(norm(apply(Q,v).map((x,i)=>x*s[i]))<=Math.sqrt(6*k/N)+1e-12,"TRANSITION");
 req(norm(apply(F,v).map((x,i)=>x*s[i]))<=Math.sqrt(cross)+1e-12,"TERMINAL_TEST");
 // Arbitrary interleavings of label-preserving phase gates and queries.
 let w=v;for(let j=1;j<=4;j++){w=apply(Q,w).map((x,i)=>x*(i%j===0?-1:1));const valid=norm(apply(F,w).map((x,i)=>x*s[i]));req(valid<=Math.min(1,j*Math.sqrt(6*k/N)+Math.sqrt(cross))+1e-12,"FUTURE_CHECK");count++;}
 count++;
 }}}
 // Ordinary oracle transcript with a borrowed record copied and erased,
 // leaving the accessible answer. Acceptance is identically one.
 for(let N=2;N<=32;N*=2)for(let y=0;y<N;y++){let answer=0,record=0;answer^=y;record^=answer;record^=answer;req(record===0&&answer===y,"NO_PERSISTENCE_COUNTEREXAMPLE");count++;}
 const b=targetBudget({futureQueries:1n<<64n});req(b.squaredNumerator<b.squaredDenominator,"BUDGET");count++;
 const z=targetBudget({futureQueries:0n,targetCount:0n});req(z.squaredNumerator===0n,"EMPTY_TARGET");count++;
 const a=targetBudget({futureQueries:0n,initialHitNumerator:1n});req(a.squaredNumerator===a.squaredDenominator,"INITIAL_HIT");count++;
 return count;
}
test('terminal projection, future hit bound and no-persistence counterexample',()=>req(checks()===1590,'CHECK_COUNT'));
