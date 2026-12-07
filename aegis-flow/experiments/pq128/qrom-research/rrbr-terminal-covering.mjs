import {makeField,foldWord} from './rrbr-fri-fold.mjs';
// Research reference; not a native quantum extractor.
export function coverage(top,bad,words,polys,F){
 if(!Number.isSafeInteger(top)||top<1||bad.length!==top||words.length!==polys.length)throw Error("COVER_SHAPE");
 const out=bad.map(Boolean);
 for(let k=0;k<words.length;k++){
   const {xs,values,degree}=words[k],p=polys[k];
   if(!xs.length||top%xs.length||values.length!==xs.length||p.length>degree||new Set(xs.map(F.mod)).size!==xs.length)throw Error("WORD_SHAPE");
   const stride=top/xs.length;
   for(let j=0;j<xs.length;j++)if(values[j]===null||F.evalPoly(p,xs[j])!==F.mod(values[j]))
      for(let a=j*stride;a<(j+1)*stride;a++)out[a]=true;
 }
 return {bad:out,count:out.filter(Boolean).length};
}

export function commitUpdate(top,bad,incoming,committed){
 if(bad.length!==top||!incoming.length||incoming.length!==committed.length||top%incoming.length)throw Error("COMMIT_SHAPE");
 const out=bad.map(Boolean),stride=top/incoming.length;
 for(let j=0;j<incoming.length;j++)if(incoming[j]===null||committed[j]===null||incoming[j]!==committed[j])
    for(let a=j*stride;a<(j+1)*stride;a++)out[a]=true;
 return out;
}

export function allPolys(F,k){
 if(!Number.isInteger(k)||k<1||F.p**k>100000)throw Error("REFERENCE_CAP");
 return Array.from({length:F.p**k},(_,i)=>Array.from({length:k},(_,j)=>Math.floor(i/F.p**j)%F.p));
}

export function coveringWitness(F,top,bad,words,K){
 if(!Number.isInteger(K)||K<0||K>=top)throw Error("K");
 // Reference enumeration only; the proof uses unique decoding of each
 // component when K/top is below half the relative RS distance.
 let best=null;
 const walk=(i,ps)=>{
   if(i===words.length){
     const v=coverage(top,bad,words,ps,F);
     if(v.count<=K){if(best)throw Error("NONUNIQUE_WITNESS");best=ps.map(p=>p.slice());}return;
   }
   for(const p of allPolys(F,words[i].degree))walk(i+1,[...ps,p]);
 };
 walk(0,[]);return best;
}

export function foldBudget({top,K,arities,fieldSize,queries}){
 if(typeof top!=="bigint"||top<2n||(top&(top-1n))!==0n||typeof K!=="bigint"||K<0n||K>=top||
 !Array.isArray(arities)||!arities.length||arities.some(r=>r!==2&&r!==3)||typeof fieldSize!=="bigint"||fieldSize<=2n||
 !Number.isInteger(queries)||queries<1||queries>4096)throw Error("BUDGET");
 let N=top;
 for(const r of arities){
   N>>=1n;if(N<8n||N%8n!==0n)throw Error("RATE");
   // Strict uniqueness condition for r chosen branches plus one.
   if(BigInt(r+1)*K*N >= (N-N/8n+1n)*top)throw Error("PROXIMITY_REGIME");
 }
 const foldNum=arities.reduce((s,r)=>s+BigInt(r-1)*(K+1n),0n);
 const terminalNum=(top-K-1n)**BigInt(queries),terminalDen=top**BigInt(queries);
 const log=n=>{if(n===0n)return -Infinity;const k=Math.max(0,n.toString(2).length-53);return Math.log2(Number(n>>BigInt(k)))+k;};
 const numerator=foldNum*terminalDen+terminalNum*fieldSize,denominator=fieldSize*terminalDen;
 return {foldNum,fieldSize,terminalNum,terminalDen,numerator,denominator,
 foldBits:log(fieldSize)-log(foldNum),terminalBits:log(terminalDen)-log(terminalNum),
 combinedBits:log(denominator)-log(numerator),rounds:arities.length,
 fullFixedOraclesAssumed:true,deepProximityCompositionProved:false,quantumExtractionProved:false,pq128Demonstrated:false};
}

export function relaxedDegrees({rows,chunks,symbolicDegree}){
 for(const x of [rows,chunks,symbolicDegree])if(typeof x!=="bigint"||x<1n)throw Error("DEGREE");
 const max=(a,b)=>a>b?a:b;
 return {inputDegree:2n*rows,foldedDegree:2n*rows*symbolicDegree,recomposedDegree:(chunks+1n)*rows,
 identityDegree:max(2n*rows*symbolicDegree,(chunks+2n)*rows),
 previousIdentityDegree:max((2n*rows-1n)*symbolicDegree,(chunks+2n)*rows-1n),
 changesProtocol:false};
}

export function referenceChecks(F,foldWord){
 // F5, length four, rate 1/2 at this toy fold: degree <2 -> <1.
 // K=1, r=3 uniqueness holds since (r+1)K*2 < d_min*4 is false
 // at equality; test r=2 K=1 (3<4), and r=3 K=0.
 const xs=[1,4,2,3],roots=[1,2],ys=[1,4],top=4;
 let cases=0,escapes=0,proverCases=0,terminalCases=0;
 for(let a=0;a<625;a++){
   const w=Array.from({length:4},(_,i)=>Math.floor(a/5**i)%5);
   for(let mask=0;mask<16;mask++){
     const bad=Array.from({length:4},(_,i)=>Boolean(mask&(1<<i)));
     const K=1;
     if(bad.filter(Boolean).length>K)continue;
     const pre=coveringWitness(F,top,bad,[{xs,values:w,degree:2}],K);
     let good=0;
     for(let beta=0;beta<5;beta++){
       const f=foldWord(F,roots,w,beta);
       if(coveringWitness(F,top,bad,[{xs:ys,values:f,degree:1}],K))good++;
     }
     if(!pre){if(good>K-bad.filter(Boolean).length+1)throw Error("WEIGHTED_LINEAR_BOUND");escapes+=good;}
     cases++;
     // Changing a committed value can only add persistent bad paths.
     const altered=w.slice();altered[a%4]=(altered[a%4]+1)%5;
     const next=commitUpdate(top,bad,w,altered);
     const after=coveringWitness(F,top,next,[{xs,values:altered,degree:2}],K);
     if(!pre&&after)throw Error("PROVER_REVIVAL");proverCases++;
   }
   for(let c=0;c<25;c++){
     const C=[c%5,Math.floor(c/5)],bad=[false,false,false,false],K=0;
     const pre=coveringWitness(F,top,bad,[{xs,values:w,degree:2},{xs:ys,values:C,degree:1}],K);
     let good=0;
     for(let beta=0;beta<5;beta++)if(coveringWitness(F,top,bad,[{xs:ys,values:foldWord(F,roots,w,beta,C),degree:1}],K))good++;
     if(!pre&&good>2)throw Error("WEIGHTED_QUADRATIC_BOUND");
     cases++;
   }
 }
 // Explicit same-path coverage: one bad root charged once despite
 // repeated failure, and projection to shorter domain charges fiber.
 const B=[true,false,false,false];
 const c=coverage(top,B,[{xs,values:[1,0,0,0],degree:1}],[ [0] ],F);
 if(c.count!==1)throw Error("DOUBLE_CHARGE");
 for(let mask=0;mask<16;mask++){
   const good=Array.from({length:4},(_,i)=>!(mask&(1<<i)));
   const n=good.filter(Boolean).length;
   let accepts=0;for(let a=0;a<4;a++)for(let b=0;b<4;b++)if(good[a]&&good[b])accepts++;
   if(accepts!==n*n)throw Error("TERMINAL_COUNT");terminalCases++;
 }
 return {cases,escapes,proverCases,terminalCases};
}
