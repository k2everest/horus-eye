import test from 'node:test';
import {mainBudget,maxMain,loss,terminalDichotomy} from './rrbr-single-critical-transition.mjs';
import {S,localPhase,encode,decode,transform} from './rrbr-efficient-coherent-oracle-simulation.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){
 let count=0;
 // All binary state paths with four challenges (one critical) and prover moves.
 let turns=["prover","critical","prover","verifier","verifier","prover","verifier"];
 for(let z=0;z<128;z++){
  const s=[0,...Array.from({length:7},(_,i)=>(z>>i)&1)];
  if(turns.some((t,i)=>t==="prover"&&!s[i]&&s[i+1]))continue;
  for(let e of [false,true]){
   const x=terminalDichotomy(s,turns,e);
   req(x.failure===(!e&&s.at(-1)===1),"DICHOTOMY");
   if(x.failure)req(["critical","verifier"].includes(x.transition),"PROVER");
   count++;
  }
 }
 // Explicit suffix revival: first transition need not be the bad one.
 req(terminalDichotomy([0,0,0,0,1,1,1,1],turns,false).transition==="verifier","SUFFIX");count++;
 const Q=1n<<64n,t=maxMain(Q);req(mainBudget({Q,qMain:t}).fitsReserve&&!mainBudget({Q,qMain:t+1n}).fitsReserve,"BOUNDARY");count++;
 req(loss({Q,B:224n,L:Q}).isolatedResidualPass,"Q64");count++;
 req(!mainBudget({Q,qMain:Q}).fitsReserve,"FULL_MAIN");count++;
 return count;
}
test('critical extraction and global virtual suffix bound',()=>req(checks()===76,"COUNT"));
test('partial compression intertwines full compression, including superposed domain',()=>{
 const L=3,M=4,dim=(M+1)**L,eq=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-10);
 // Addresses 0,1 main; address 2 independent external oracle, purified only
 // for this test. Partial representation leaves that coordinate ordinary.
 const all=Array(dim).fill(0);all[dim-1]=1;
 const partial=transform(all,2,L,M,v=>S(v,M));
 let a=[all.map(x=>x/Math.sqrt(2)),all.map(x=>x/Math.sqrt(2))],
     b=[partial.map(x=>x/Math.sqrt(2)),partial.map(x=>x/Math.sqrt(2))];
 const ordinary=(v,k)=>v.map((x,y)=>{if(y===M)return x;let z=y&k,p=0;while(z){p^=z&1;z>>=1;}return p?-x:x;});
 const mix=v=>[v[0].map((x,i)=>(x+v[1][i])/Math.sqrt(2)),v[0].map((x,i)=>(x-v[1][i])/Math.sqrt(2))];
 for(const [x,y,k] of [[0,2,1],[2,1,3],[1,2,2],[0,1,1],[2,2,3]]){
  for(let j=0;j<2;j++){const addr=j?y:x;
   a[j]=transform(a[j],addr,L,M,v=>localPhase(v,k,M));
   b[j]=transform(b[j],addr,L,M,v=>addr===2?ordinary(v,k):localPhase(v,k,M));
  }
  a=mix(a);b=mix(b);
  for(let j=0;j<2;j++)req(eq(a[j],transform(b[j],2,L,M,v=>S(v,M))),"INTERTWINING");
  // Marginal joint distribution of accessible branch and main record.
  for(let j=0;j<2;j++)for(let i=0;i<(M+1)**2;i++){
   let u=0,v=0;for(let e=0;e<=M;e++){u+=a[j][i+e*(M+1)**2]**2;v+=b[j][i+e*(M+1)**2]**2;}
   req(Math.abs(u-v)<1e-10,"MARGINAL");
  }
 }
});
