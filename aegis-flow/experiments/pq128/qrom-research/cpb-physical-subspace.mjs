// Physical-subspace CPB refinement candidate. Ideal QROM only; not PQ128 certification.
export function character(k,y){let b=k&y,p=0;while(b){p^=b&1;b>>=1;}return p?-1n:1n;}

export function checkPhysicalLocalRecurrence(){
 let tests=0,saturation=0,projectionFailures=0;
 for(const N of [2,4,8,16]){
   const n=BigInt(N);
   for(let k=1;k<N;k++){
     const chi=Array.from({length:N},(_,i)=>character(k,i));
     // v_bottom = sqrt(N)*b, ordinary coordinates integral, sum zero.
     const vectors=[];
     for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){
       const v=Array(N).fill(0n);v[i]=1n;v[j]=-1n;vectors.push({v,b:1n},{v,b:-1n},{v,b:0n});
     }
     // Exact saturating vector for any monochromatic exceptional set:
     // v = chi, bottom = +/-sqrt(N).
     vectors.push({v:chi,b:1n},{v:chi,b:-1n});
     const subsets=N<=8?Array.from({length:(1<<N)-1},(_,i)=>i+1):[...Array.from({length:N},(_,i)=>1<<i),...Array.from({length:2},(_,i)=>chi.reduce((m,c,j)=>c===(i?1n:-1n)?m|(1<<j):m,0)),(1<<N)-1];
     for(const {v,b} of vectors){
       const sum=v.reduce((a,x)=>a+x,0n);
       if(sum!==0n)throw Error("NONPHYSICAL_TEST");
       const w=v.reduce((a,x,i)=>a+x*chi[i],0n);
       const norm=n*b*b+v.reduce((a,x)=>a+x*x,0n);
       // Compare physical formula to full FVF via explicit matrix entries.
       const full=v.map((x,i)=>n*chi[i]*b+v.reduce((a,z,j)=>a+z*((i===j?n*chi[i]:0n)+1n-chi[i]-chi[j]),0n));
       const result=v.map((x,i)=>n*chi[i]*x+n*chi[i]*b-w);
       if(full.some((x,i)=>x!==result[i]))throw Error("PHYSICAL_FORMULA");
       if(result.reduce((a,x)=>a+x,0n)!==0n)throw Error("PHYSICAL_NOT_INVARIANT");
       for(const mask of subsets){
         let m=0n,energy=0n,projectedSum=0n;
         for(let i=0;i<N;i++)if(mask&(1<<i)){
           m++;const e=result[i]-n*chi[i]*v[i];energy+=e*e;projectedSum+=v[i];
         }
         const upper=2n*m*n*norm;
         if(energy>upper)throw Error("PHYSICAL_NORM");
         if(energy===upper&&norm>0n)saturation++;
         if(projectedSum!==0n)projectionFailures++;
         tests++;
       }
     }
   }
 }
 return {tests,saturation,projectionFailures};
}

export function ceilSqrt(n){
 if(typeof n!=='bigint'||n<0n)throw Error('SQRT_INPUT');
 if(n<2n)return n;
 let lo=0n,hi=1n<<BigInt(Math.ceil(n.toString(2).length/2)+1);
 while(hi-lo>1n){const m=(hi+lo)>>1n;if(m*m>=n)hi=m;else lo=m;}
 return hi;
}

export function physicalSectorBudget({adversaryQueries,callsPerExtractor,pathHashes,digestBits=512,targetAdvantageBits=128,uses=1n}){
 if(typeof adversaryQueries!=='bigint'||adversaryQueries<0n||typeof callsPerExtractor!=='bigint'||callsPerExtractor<1n||
 !Number.isInteger(pathHashes)||pathHashes<1||BigInt(pathHashes)>callsPerExtractor||
 !Number.isInteger(digestBits)||digestBits<1||digestBits>4096||!Number.isInteger(targetAdvantageBits)||targetAdvantageBits<1||targetAdvantageBits>4096||
 typeof uses!=='bigint'||uses<1n)throw Error('BUDGET_INPUT');
 const N=1n<<BigInt(digestBits),d=BigInt(pathHashes),overhead=2n*callsPerExtractor+4n,q=adversaryQueries+overhead;
 const residual=4n*ceilSqrt(2n*d*N);
 // Use prior all-regime 144/25 bound when q<64d. The refined
 // coefficient is 8/9 only in its proved sufficient regime.
 const bound=t=>{const high=t>=64n*d;const coeff=high?8n:144n,mul=high?9n:25n;
 return {numerator:uses*(coeff*t**3n+mul*residual),denominator:mul*N,coefficientNumerator:coeff,coefficientDenominator:mul};};
 const pass=t=>{const r=bound(t);return (r.numerator<<BigInt(targetAdvantageBits))<=r.denominator;};
 let maxTotal=null;
 for(const [start,end] of [[overhead,64n*d-1n],[overhead>64n*d?overhead:64n*d,1n<<BigInt(digestBits+1)]]){
   if(end<start||!pass(start))continue;
   let lo=start,hi=end+1n;
   while(hi-lo>1n){const mid=(hi+lo)>>1n;if(pass(mid))lo=mid;else hi=mid;}
   if(maxTotal===null||lo>maxTotal)maxTotal=lo;
 }
 const r=bound(q),log=n=>{const b=n.toString(2),k=Math.max(0,b.length-53);return Math.log2(Number(n>>BigInt(k)))+k;};
 const absorbed=q>=64n*d&&q**3n>=9n*residual;
 return {...r,totalQueries:q,overhead,residualNumerator:residual,advantageBits:Math.max(0,log(r.denominator)-log(r.numerator)),
 idealNumericScreenPassed:pass(q),maxAdversaryQueries:maxTotal===null?null:maxTotal-overhead,
 maxAdversaryLog2:maxTotal!==null&&maxTotal>overhead?log(maxTotal-overhead):null,
 residualAbsorbedIntoUnitCoefficient:absorbed,
 absorbedNumerator:absorbed?uses*q**3n:null,conditionalTheoremCandidate:true,independentReviewPending:true,
 nativeAcceptanceEquivalence:false,concreteSha512CollapsingProved:false,pq128Demonstrated:false};
}
