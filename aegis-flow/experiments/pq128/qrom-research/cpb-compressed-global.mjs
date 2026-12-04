// Research-only global compressed oracle CPB proof bookkeeping.
export function databasePath({records,cap,plan,digestBytes=64,answerOffset=0,answerBytes}){
 if(!Number.isInteger(digestBytes)||digestBytes<1||digestBytes>64||!Array.isArray(plan)||!plan.length||
 !Number.isInteger(answerOffset)||answerOffset<0||!Number.isInteger(answerBytes)||answerBytes<1)throw Error('DATABASE_PATH_SHAPE');
 const hex=(s,n)=>typeof s==='string'&&s.length===2*n&&/^[0-9a-f]+$/.test(s);
 if(!hex(cap,digestBytes)||!Array.isArray(records))throw Error('DATABASE_PATH_INPUT');
 const keys=new Set();
 const db=records.map(r=>{
   if(typeof r.domain!=='string'||typeof r.payload!=='string'||r.payload.length%2||!hex(r.payload,r.payload.length/2)||!hex(r.output,digestBytes))throw Error('DATABASE_RECORD');
   const key=JSON.stringify([r.domain,r.payload]);
   if(keys.has(key))throw Error('DUPLICATE_DATABASE_INPUT');keys.add(key);
   return {...r,key};
 }).sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
 let wanted=cap;const trace=[],preimages=[];
 for(let i=0;i<plan.length;i++){
   const step=plan[i];
   if(typeof step.domain!=='string'||!Number.isInteger(step.payloadBytes)||step.payloadBytes<1)throw Error('DATABASE_STEP');
   trace.push(wanted);
   const r=db.find(x=>x.domain===step.domain&&x.payload.length===step.payloadBytes*2&&x.output===wanted);
   if(!r)return {answer:null,trace,preimages};
   preimages.push(r.key);
   if(step.child===null){
     if(i!==plan.length-1||answerOffset+answerBytes>step.payloadBytes)throw Error('DATABASE_LEAF');
     return {answer:r.payload.slice(2*answerOffset,2*(answerOffset+answerBytes)),trace,preimages};
   }
   if(i===plan.length-1||![0,1].includes(step.child)||step.payloadBytes!==2*digestBytes)throw Error('DATABASE_NODE');
   wanted=r.payload.slice(2*digestBytes*step.child,2*digestBytes*(step.child+1));
 }
 throw Error('DATABASE_NO_LEAF');
}

export function globalCpbBudget({adversaryQueries,callsPerExtractor,pathHashes,digestBits=512,targetAdvantageBits=128}){
 if(typeof adversaryQueries!=='bigint'||adversaryQueries<0n||typeof callsPerExtractor!=='bigint'||callsPerExtractor<1n||
 !Number.isInteger(pathHashes)||pathHashes<1||BigInt(pathHashes)>callsPerExtractor||
 !Number.isInteger(digestBits)||digestBits<1||digestBits>4096||!Number.isInteger(targetAdvantageBits)||targetAdvantageBits<1||targetAdvantageBits>4096)throw Error('GLOBAL_BUDGET_INPUT');
 const overhead=2n*callsPerExtractor,q=adversaryQueries+overhead<4n?4n:adversaryQueries+overhead;
 // Uniform 40 sqrt(q^3/N) bound, q>=4, d<=q.
 const numeratorSquared=1600n*q**3n,denominator=1n<<BigInt(digestBits);
 const log=n=>{const b=n.toString(2),k=Math.max(0,b.length-53);return Math.log2(Number(n>>BigInt(k)))+k;};
 const target=BigInt(targetAdvantageBits);
 const pass=x=>(1600n*x**3n<<(2n*target))<=denominator;
 let maxAdversaryQueries=null;
 if(pass(overhead<4n?4n:overhead)){
   let lo=0n,hi=1n<<BigInt(digestBits+1);
   while(hi-lo>1n){const mid=(hi+lo)>>1n;if(pass(mid+overhead<4n?4n:mid+overhead))lo=mid;else hi=mid;}
   maxAdversaryQueries=lo;
 }
 return {overhead,totalQueries:q,numeratorSquared,denominator,
 advantageBits:Math.max(0,(digestBits-log(numeratorSquared))/2),
 idealNumericScreenPassed:(numeratorSquared<<(2n*target))<=denominator,
 maxAdversaryQueries,maxAdversaryLog2:maxAdversaryQueries!==null&&maxAdversaryQueries>0n?log(maxAdversaryQueries):null,
 conditionalIdealTheorem:true,explicitDepthFactorRemoved:true,squareRootLoss:true,
 nativeAcceptanceEquivalence:false,concreteSha512CollapsingProved:false,pq128Demonstrated:false};
}

export function checkLocalDatabase(){
 const domain=[...['0000','0001','0100','0101'].map(payload=>({domain:'node',payload})),...['00','01'].map(payload=>({domain:'leaf',payload}))];
 const values=[null,'00','01'];let comparisons=0,goodPaths=0;
 for(let mask=0;mask<3**domain.length;mask++){
   const db=domain.map((r,i)=>({...r,output:values[Math.floor(mask/3**i)%3]})).filter(r=>r.output!==null);
   for(const cap of ['00','01'])for(const child of [0,1]){
     const plan=[{domain:'node',payloadBytes:2,child},{domain:'leaf',payloadBytes:1,child:null}];
     const args={cap,plan,digestBytes:1,answerOffset:0,answerBytes:1};
     for(const x of domain){
       const rest=db.filter(r=>r.domain!==x.domain||r.payload!==x.payload);
       const base=databasePath({...args,records:rest});
       if(base.trace.length>plan.length)throw Error('TRACE_DEPTH');
       for(const y of ['00','01']){
         const after=databasePath({...args,records:[...rest,{...x,output:y}]});
         if(!base.trace.includes(y)&&after.answer!==base.answer)throw Error('EXCEPTION_SET_FAIL');
         comparisons++;
       }
     }
     const result=databasePath({...args,records:db});
     if(new Set(db.map(r=>r.output)).size===db.length&&result.answer!==null){
       if(result.preimages.length!==2)throw Error('PATH_FAIL');
       goodPaths++;
     }
   }
 }
 return {comparisons,goodPaths};
}
