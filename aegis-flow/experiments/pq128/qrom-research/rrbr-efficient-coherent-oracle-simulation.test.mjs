import test from 'node:test';
import {simulationBudget,maxQueries,extractLocal,insertLocal,S,localPhase,encode,decode,transform,sparseUpdate} from './rrbr-efficient-coherent-oracle-simulation.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){
 let n=0,L=3,M=4,dim=(M+1)**L,eq=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-10);
 for(let i=0;i<dim;i++){let a=decode(i,L,M),D=a.flatMap((v,j)=>v===M?[]:[[j,v]]);for(let x=0;x<L;x++){let {rest,local}=extractLocal(D,x);req(JSON.stringify(insertLocal(rest,x,local))===JSON.stringify(D),"ROUTE");n++;for(let k=0;k<M;k++){let v=Array(dim).fill(0);v[i]=1;req(eq(sparseUpdate(v,x,k,L,M),transform(v,x,L,M,z=>localPhase(z,k,M))),"LOCAL");n++;}}}
 let uniform=Array(dim).fill(0);for(let i=0;i<dim;i++)if(decode(i,L,M).every(x=>x<M))uniform[i]=1/Math.sqrt(M**L);
 let start=Array(dim).fill(0);start[dim-1]=1;
 // superposed address branches; coherent interference via Hadamard mixing
 // of two branches after each controlled query. Compare uncompressed
 // phase queries + final S to sparse update throughout.
 let a=[uniform.map(v=>v/Math.sqrt(2)),uniform.map(v=>v/Math.sqrt(2))],b=[start.map(v=>v/Math.sqrt(2)),start.map(v=>v/Math.sqrt(2))];
 for(let [x,y,k] of [[0,1,1],[2,0,3],[1,2,2],[0,0,1],[2,1,0]]){
  for(let j=0;j<2;j++){let addr=j?y:x;a[j]=a[j].map((v,i)=>{let z=decode(i,L,M)[addr]&k,p=0;while(z){p^=z&1;z>>=1;}return p?-v:v;});b[j]=sparseUpdate(b[j],addr,k,L,M);}
  const mix=v=>[v[0].map((x,i)=>(x+v[1][i])/Math.sqrt(2)),v[0].map((x,i)=>(x-v[1][i])/Math.sqrt(2))];a=mix(a);b=mix(b);
  for(let j=0;j<2;j++){let z=a[j];for(let x=0;x<L;x++)z=transform(z,x,L,M,v=>S(v,M));req(eq(z,b[j]),"COHERENT");n++;}
 }
 for(let h of [32n,64n,128n]){let v=simulationBudget({Q:1n<<h});req(v.scanCells===(1n<<h)*((1n<<h)+1n)/2n,"COUNT");n++;}
 let t=maxQueries(1n<<28n,1n<<19n,1n<<127n);req(simulationBudget({Q:t}).fits&&!simulationBudget({Q:t+1n}).fits,"BOUNDARY");return n+1;
}
test('sorted-list local unitary and coherent superposition regression',()=>req(checks()===1889,"COUNT"));
