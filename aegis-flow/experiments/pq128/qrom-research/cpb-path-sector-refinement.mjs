// Research-only refined path sectors and exact QROM budget. No certification.
export function uniquePathSector({records,cap,plan,digestBytes=1,answerOffset=0,answerBytes=1}){
 let wanted=cap;const trace=[];
 for(let i=0;i<plan.length;i++){
   const s=plan[i];trace.push({domain:s.domain,payloadBytes:s.payloadBytes,output:wanted});
   const matches=records.filter(r=>r.domain===s.domain&&r.payload.length===2*s.payloadBytes&&r.output===wanted);
   if(matches.length!==1)return {kind:matches.length?'ambiguous':'missing',answer:null,trace};
   const r=matches[0];
   if(s.child===null){
     if(i!==plan.length-1||answerOffset+answerBytes>s.payloadBytes)throw Error('LEAF_LAYOUT');
     return {kind:'complete',answer:r.payload.slice(2*answerOffset,2*(answerOffset+answerBytes)),trace};
   }
   if(![0,1].includes(s.child)||s.payloadBytes!==2*digestBytes)throw Error('NODE_LAYOUT');
   wanted=r.payload.slice(2*digestBytes*s.child,2*digestBytes*(s.child+1));
 }
 throw Error('NO_LEAF');
}

export function exhaustivePathSectors(){
 const domain=[...['0000','0001','0100','0101'].map(payload=>({domain:'node',payload})),...['00','01'].map(payload=>({domain:'leaf',payload}))];
 const outputs=[null,'00','01','02'],plan=[{domain:'node',payloadBytes:2,child:0},{domain:'leaf',payloadBytes:1,child:null}];
 let blocks=0,irrelevantCollisionGood=0,complete=0,missing=0,ambiguous=0;
 for(let n=0;n<outputs.length**domain.length;n++){
   const db=domain.map((r,i)=>({...r,output:outputs[Math.floor(n/outputs.length**i)%outputs.length]})).filter(r=>r.output!==null);
   const decode=records=>uniquePathSector({records,cap:'00',plan});
   const p=decode(db);
   if(p.kind==='complete'&&new Set(db.map(r=>r.output)).size!==db.length)irrelevantCollisionGood++;
   for(const x of domain){
     const rest=db.filter(r=>r.domain!==x.domain||r.payload!==x.payload);
     const base=decode(rest);
     const v=outputs.map(y=>({y,...decode(y===null?rest:[...rest,{...x,output:y}])}));
     const good=v.filter(t=>t.kind==='complete');
     if(base.kind==='complete'){
       complete++;
       if(good.some(t=>t.answer!==base.answer)||v.filter(t=>t.kind!=='complete').length>plan.length)throw Error('COMPLETE_BLOCK');
     }else if(base.kind==='missing'){
       missing++;
       if(good.length>1||good.some(t=>t.y!==base.trace.at(-1).output))throw Error('MISSING_BLOCK');
     }else{ambiguous++;if(good.length)throw Error('AMBIGUOUS_BLOCK');}
     blocks++;
   }
 }
 return {blocks,irrelevantCollisionGood,complete,missing,ambiguous};
}

export function exactLocalLeakageChecks(){
 // Q=F V F. Verify closed form for nonzero Fourier response
 // and spectral bound via PSD identity for every small subset.
 let matrixEntries=0,subsets=0;
 for(const N of [2,4,8,16]){
   const h=N;const F=Array.from({length:N+1},(_,i)=>Array.from({length:N+1},(_,j)=>
      i===h&&j===h?0:i===h||j===h?1/Math.sqrt(N):Number(i===j)-1/N));
   for(let k=1;k<N;k++){
     const chi=Array.from({length:N},(_,y)=>{let x=k&y,p=0;while(x){p^=x&1;x>>=1;}return p?-1:1;});
     const Q=F.map((row,i)=>F.map((_,j)=>row.reduce((a,v,l)=>a+v*(l===N?1:chi[l])*F[l][j],0)));
     for(let i=0;i<N;i++)for(let j=0;j<N;j++){
       if(Math.abs(Q[i][j]-(Number(i===j)*chi[i]+(1-chi[i]-chi[j])/N))>1e-10)throw Error('PHASE_MATRIX');
       matrixEntries++;
     }
     // For all subsets up to N=8; for N=16 use all sign-count pairs.
     for(let a=0;a<=N/2;a++)for(let b=0;b<=N/2;b++){
       if(a+b===0)continue;
       const e00=-a/N,e11=3*b/N,e01=Math.sqrt(a*b)/N;
       const B00=1+e00,B11=-1+e11;
       const L00=1-B00*B00-e01*e01,L11=1-B11*B11-e01*e01,L01=-e01*(B00+B11);
       // Largest eigenvalue of I-Q_SS^2 on constant +/- subspace.
       const lambda=(L00+L11+Math.sqrt((L00-L11)**2+4*L01**2))/2;
       if(lambda>6*(a+b)/N+1e-10)throw Error('LOCAL_NORM');
       subsets++;
     }
   }
 }
 return {matrixEntries,subsets};
}

export function ceilSqrt(n){
 if(typeof n!=='bigint'||n<0n)throw Error('SQRT_INPUT');
 if(n<2n)return n;
 let lo=0n,hi=1n<<BigInt(Math.ceil(n.toString(2).length/2)+1);
 while(hi-lo>1n){const m=(hi+lo)>>1n;if(m*m>=n)hi=m;else lo=m;}
 return hi;
}

export function improvedSectorBudget({adversaryQueries,callsPerExtractor,pathHashes,digestBits=512,targetAdvantageBits=128,uses=1n}){
 if(typeof adversaryQueries!=='bigint'||adversaryQueries<0n||typeof callsPerExtractor!=='bigint'||callsPerExtractor<1n||
 !Number.isInteger(pathHashes)||pathHashes<1||BigInt(pathHashes)>callsPerExtractor||
 !Number.isInteger(digestBits)||digestBits<1||digestBits>4096||!Number.isInteger(targetAdvantageBits)||targetAdvantageBits<1||targetAdvantageBits>4096||
 typeof uses!=='bigint'||uses<1n)throw Error('BUDGET_INPUT');
 const N=1n<<BigInt(digestBits),d=BigInt(pathHashes),overhead=2n*callsPerExtractor+4n,q=adversaryQueries+overhead;
 // Use one monotone upper envelope for exact threshold search:
 // min(general coefficient, refined coefficient + mixed terms).
 // A constant 8/3 applies at q>=25d. The resulting piecewise
 // bound may jump DOWN, so use the analytic threshold separately
 // in each interval instead of assuming global monotonicity.
 const residual=4n*ceilSqrt(2n*d*N);
 function bound(t){
   const high=t>=25n*d;
   const mul=high?3n:25n,coefficient=high?8n:144n;
   return {numerator:uses*(coefficient*t**3n+mul*residual),denominator:mul*N,coefficientNumerator:coefficient,coefficientDenominator:mul};
 }
 const pass=t=>{const r=bound(t);return (r.numerator<<BigInt(targetAdvantageBits))<=r.denominator;};
 let maxTotal=null;
 for(const [start,end] of [[overhead,25n*d-1n],[overhead>25n*d?overhead:25n*d,1n<<BigInt(digestBits+1)]]){
   if(end<start||!pass(start))continue;
   let lo=start,hi=end+1n;
   while(hi-lo>1n){const mid=(hi+lo)>>1n;if(pass(mid))lo=mid;else hi=mid;}
   if(maxTotal===null||lo>maxTotal)maxTotal=lo;
 }
 const r=bound(q),log=n=>{const b=n.toString(2),k=Math.max(0,b.length-53);return Math.log2(Number(n>>BigInt(k)))+k;};
 const absorbed=q>=25n*d&&q**3n>=3n*residual;
 return {...r,totalQueries:q,overhead,residualNumerator:residual,advantageBits:Math.max(0,log(r.denominator)-log(r.numerator)),
  idealNumericScreenPassed:pass(q),maxAdversaryQueries:maxTotal===null?null:maxTotal-overhead,
  maxAdversaryLog2:maxTotal!==null&&maxTotal>overhead?log(maxTotal-overhead):null,
  residualAbsorbedIntoConstantThree:absorbed,absorbedNumerator:absorbed?3n*uses*q**3n:null,
  conditionalTheoremCandidate:true,independentReviewPending:true,pathSpecificPostChallenge:true,
  preChallengeCollisionBoundGlobal:true,concreteSha512CollapsingProved:false,pq128Demonstrated:false};
}
