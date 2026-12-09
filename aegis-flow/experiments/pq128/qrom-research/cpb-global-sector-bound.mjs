// Research-only: conditional global sector proof candidate, exact arithmetic.
export function classifyLocalSectors({domain,outputs,cap,plan,decode}){
 let comparisons=0,blocks=0,completeBlocks=0,missingBlocks=0,collisionBlocks=0;
 const key=r=>JSON.stringify([r.domain,r.payload]);
 const unique=db=>new Set(db.map(r=>r.output)).size===db.length;
 const args={cap,plan,digestBytes:1,answerOffset:0,answerBytes:1};
 for(let mask=0;mask<(outputs.length+1)**domain.length;mask++){
   const db=domain.map((r,i)=>({...r,output:[null,...outputs][Math.floor(mask/(outputs.length+1)**i)%(outputs.length+1)]})).filter(r=>r.output!==null);
   for(const x of domain){
     const rest=db.filter(r=>key(r)!==key(x));
     const before=unique(rest)?decode({...args,records:rest}).answer:null;
     const variants=[null,...outputs].map(y=>{
       const records=y===null?rest:[...rest,{...x,output:y}];
       return {y,good:unique(records),answer:decode({...args,records}).answer};
     }).map(v=>({...v,good:v.good&&v.answer!==null}));
     const good=variants.filter(v=>v.good);
     if(!unique(rest)){
       if(good.length)throw Error('COLLIDING_REST_HAS_GOOD');
       collisionBlocks++;
     }else if(before!==null){
       if(!variants[0].good||good.some(v=>v.answer!==before))throw Error('COMPLETE_REST_SECTOR');
       const bad=variants.filter(v=>!v.good);
       if(bad.length>rest.length||bad.some(v=>v.y===null||!rest.some(r=>r.output===v.y)))throw Error('COMPLETE_REST_BAD_SET');
       completeBlocks++;
     }else{
       if(variants[0].good||good.length>1)throw Error('INCOMPLETE_REST_SECTOR');
       const trace=decode({...args,records:rest}).trace;
       if(good.some(v=>v.y!==trace.at(-1)))throw Error('MISSING_OUTPUT_NOT_FIXED');
       missingBlocks++;
     }
     for(const a of good)for(const b of good){if(a.answer!==b.answer)throw Error('CROSS_GOOD_SECTOR');comparisons++;}
     blocks++;
   }
 }
 return {blocks,comparisons,completeBlocks,missingBlocks,collisionBlocks};
}

export function projectedSectorBound({beta,eta,steps}){
 if(!Number.isFinite(beta)||beta<0||!Number.isFinite(eta)||eta<0||!Number.isInteger(steps)||steps<0)throw Error('SECTOR_BOUND_INPUT');
 const bad=beta+steps*eta;
 const excursion=steps*eta*beta+eta*eta*steps*(steps-1)/2;
 // Each game's good-output error <=2 excursion; difference of two
 // nonnegative bad contributions <=max bad probability, not their sum.
 return {badAmplitudeUpper:bad,goodAmplitudeErrorUpper:excursion,advantageUpper:Math.min(1,4*excursion+bad*bad)};
}

export function ceilSqrt(n){
 if(typeof n!=='bigint'||n<0n)throw Error('SQRT_INPUT');
 if(n<2n)return n;
 let lo=0n,hi=1n<<BigInt(Math.ceil(n.toString(2).length/2)+1);
 while(hi-lo>1n){const m=(hi+lo)>>1n;if(m*m>=n)hi=m;else lo=m;}
 return hi;
}

export function globalSectorBudget({adversaryQueries,callsPerExtractor,pathHashes,digestBits=512,targetAdvantageBits=128,uses=1n}){
 if(typeof adversaryQueries!=='bigint'||adversaryQueries<0n||typeof callsPerExtractor!=='bigint'||callsPerExtractor<1n||
 !Number.isInteger(pathHashes)||pathHashes<1||BigInt(pathHashes)>callsPerExtractor||
 !Number.isInteger(digestBits)||digestBits<1||digestBits>4096||
 !Number.isInteger(targetAdvantageBits)||targetAdvantageBits<1||targetAdvantageBits>4096||
 typeof uses!=='bigint'||uses<1n)throw Error('GLOBAL_SECTOR_INPUT');
 const N=1n<<BigInt(digestBits);
 // Pad pre-challenge to >=4 queries if necessary. Four extra queries
 // sufficient; no uncounted oracle-dependent setup.
 const overhead=2n*callsPerExtractor+4n,q=adversaryQueries+overhead;
 // 400 q^3/N + 4 sqrt(2d/N). Round UP in exact rational arithmetic.
 const residual=4n*ceilSqrt(2n*BigInt(pathHashes)*N);
 const numerator=uses*(400n*q**3n+residual);
 const pass=(n)=>(n<<BigInt(targetAdvantageBits))<=N;
 let threshold=null;
 if(pass(uses*(400n*overhead**3n+residual))){
   let lo=0n,hi=1n<<BigInt(digestBits+1);
   while(hi-lo>1n){const mid=(hi+lo)>>1n;
     if(pass(uses*(400n*(mid+overhead)**3n+residual)))lo=mid;else hi=mid;}
   threshold=lo;
 }
 const log=n=>{const b=n.toString(2),k=Math.max(0,b.length-53);return Math.log2(Number(n>>BigInt(k)))+k;};
 return {numerator,denominator:N,totalQueries:q,overhead,residualNumerator:residual,
  advantageBits:Math.max(0,digestBits-log(numerator)),idealNumericScreenPassed:pass(numerator),
  maxAdversaryQueries:threshold,maxAdversaryLog2:threshold!==null&&threshold>0n?log(threshold):null,
  conditionalTheoremCandidate:true,independentReviewPending:true,
  cubicCollisionLoss:true,residualConsistencySquareRoot:true,explicitDepthMultiplierRemoved:true,
  concreteSha512CollapsingProved:false,pq128Demonstrated:false};
}
