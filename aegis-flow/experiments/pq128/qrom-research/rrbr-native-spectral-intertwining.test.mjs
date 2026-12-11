import test from 'node:test';
import {partitionDefect,uniformRead,relativeBudget} from './rrbr-native-spectral-intertwining.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){let n=0;
 for(let m=2;m<=8;m++){
  const A=Array.from({length:m},()=>Array(m).fill(1/m));
  for(let mask=0;mask<1<<m;mask++){
   const labels=Array.from({length:m},(_,i)=>(mask>>i)&1),G=partitionDefect(A,labels),v=uniformRead(labels);
   // Squared defect on |u> equals lost mass; exact partition formula.
   const actual=G.flat().reduce((s,x)=>s+x/m,0);
   req(Math.abs(actual-Number(v.leakageNumerator)/Number(v.denominator))<1e-10,"DEFECT");
   const cross=A.some((row,i)=>row.some((x,j)=>labels[i]!==labels[j]&&x!==0));
   req((G.every(row=>row.every(x=>Math.abs(x)<1e-12)))===!cross,"COMMUTE");
   n++;
  }
  const v=uniformRead(Array.from({length:m},(_,i)=>i));
  req(v.leakageNumerator===BigInt(m)*(BigInt(m)-1n),"UNIQUE");n++;
 }
 // Fixed classical position: one output label, no read disturbance.
 const A=[[.5,.5],[.5,.5]];req(partitionDefect(A,[0,0]).flat().every(x=>x===0),"FIXED");n++;
 const G=partitionDefect(A,[0,1]);req(G[0][0]===.5&&G[1][1]===.5&&G[0][1]===0,"COUNTEREXAMPLE");n++;
 // Explicit contraction factorization screen (2 terms each <=2^-131).
 const v=relativeBudget({residualBits:82n});req(v.conditionalPass,"BUDGET");n++;
 req(!relativeBudget({residualBits:null}).conditionalPass,"MISSING");n++;
 req(!relativeBudget({residualBits:81n}).conditionalPass,"BOUNDARY");n++;
 return n;
}
test('read partition defect, conditional exact conservation and relative budget',()=>req(checks()===520,"COUNT"));
