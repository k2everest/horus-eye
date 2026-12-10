import test from 'node:test';
import {routingBudget,graphGood,rooted,encode,route,exceptional,allowed} from './rrbr-coherent-target-routing.mjs';
function req(v,e){if(!v)throw Error(e);}
function mat(N){const c=Array.from({length:N},(_,i)=>i%2?1:-1),Q=Array.from({length:N+1},()=>Array(N+1).fill(0));for(let i=0;i<N;i++){Q[i][N]=Q[N][i]=c[i]/Math.sqrt(N);for(let j=0;j<N;j++)Q[i][j]=(i===j?c[i]:0)+(1-c[i]-c[j])/N;}return Q;}
function mul(A,B){return A.map(r=>B[0].map((_,j)=>r.reduce((s,x,k)=>s+x*B[k][j],0)));}
function protectedMatrix(N,E){
 const Q=mat(N),J=Array.from({length:N+1},(_,i)=>i).filter(i=>!E.has(i));let A=J.map(i=>J.map(j=>Q[i][j]));
 for(let i=0;i<24;i++){const cube=mul(mul(A,A),A);A=A.map((r,j)=>r.map((x,k)=>(3*x-cube[j][k])/2));}
 const B=Q.map(r=>r.map(()=>0));for(const i of E)B[i][i]=i%2?1:-1;
 for(let i=0;i<J.length;i++)for(let j=0;j<J.length;j++)B[J[i]][J[j]]=A[i][j];
 return {Q,B};
}
function checks(){
 let n=0;
 // Exhaust all good toy graphs on 5 addresses and 4 outputs, including
 // free components, multiple descendants, genesis candidates, erasure.
 const N=4,prefix=[0,1,2,3,1],G=new Set([0]),len=prefix.length;
 for(let a=0;a<(N+1)**len;a++){let v=a;const D=Array.from({length:len},()=>{const y=v%(N+1)-1;v=Math.floor(v/(N+1));return y;});if(!graphGood(D,prefix,G))continue;
  const B=encode(D,prefix,G);
  for(let x=0;x<len;x++){const bank=route(x,B.R,prefix,G),E=exceptional(x,D,prefix,G);
   req(bank===(rooted(x,D,prefix,G)?"R":"F"),"ROUTE_IDENTITY");req(B[bank][x]===D[x],"OCCUPIED_BANK");req(B[bank==="R"?"F":"R"][x]===-1,"OTHER_BANK_EMPTY");
   for(let z=-1;z<N;z++){if(!allowed(D[x],z,E))continue;let D2=D.slice();D2[x]=z;req(graphGood(D2,prefix,G),"GRAPH_INVARIANCE");
    const B2=encode(D2,prefix,G);const expected={R:B.R.slice(),F:B.F.slice()};expected[bank][x]=z;req(JSON.stringify(B2)===JSON.stringify(expected),"EXACT_EMBEDDING");n++;
   }
  }
 }
 // Explicit free-start, erase, then legitimate root creation.
 let D=[-1,2,-1,-1,-1];const B=encode(D,prefix,G);req(B.F[1]===2,"FREE_BANK");
 req(!allowed(-1,1,exceptional(0,D,prefix,G)),"LATE_ROOT_BLOCKED");D[1]=-1;req(allowed(-1,1,exceptional(0,D,prefix,G)),"AFTER_RELEASE");D[0]=1;req(route(1,encode(D,prefix,G).R,prefix,G)==="R","FRESH_ROOT_BANK");n+=4;
 // Numerical polar matrices in gapped examples: support and norm tests.
 for(const N of [16,32,64])for(let m=1;m<=N/16;m*=2){const E=new Set(Array.from({length:m},(_,i)=>i*2)),{Q,B}=protectedMatrix(N,E),BB=mul(B,B);
 for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){req(Math.abs(BB[i][j]-(i===j?1:0))<1e-10,"UNITARY");if((E.has(i)||E.has(j))&&i!==j)req(B[i][j]===0,"SUPPORT");}
 for(let seed=1;seed<=16;seed++){let v=Array.from({length:N+1},(_,i)=>Math.sin((i+1)*seed)),a=Math.hypot(...v);v=v.map(x=>x/a);const delta=Q.map((r,i)=>r.reduce((s,x,j)=>s+(x-B[i][j])*v[j],0));req(Math.hypot(...delta)<=Math.sqrt(6*m/N)+6*m/N+1e-10,"POLAR_NORM");n++;}
 }
 // Permanent copy of a superposed query address changes acceptance under
 // projection onto its original uniform state: 1 versus 1/d.
 for(const d of [2,4,8,16,32]){const v=Array(d).fill(1/Math.sqrt(d));const after=v.reduce((s,x)=>s+x*x*x*x,0);req(Math.abs(after-1/d)<1e-12,"COPY_OBSTRUCTION");n++;}
 const b=routingBudget({slots:1n<<64n,hashMass:1n<<64n});req(b.genesisSetSize===1n<<32n&&b.squaredNumerator<b.squaredDenominator,"BUDGET");n++;
 req(routingBudget({slots:0n,hashMass:0n}).squaredNumerator===0n,"ZERO");n++;
 return n;
}
test('coherent routing support, release, polar norm and exact budget',()=>req(checks()===515,'CHECK_COUNT'));
