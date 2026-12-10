// Selective physical compression of the main domain; virtual full-D proof.
function req(v,e){if(!v)throw Error(e);}
function lg(n){req(typeof n==="bigint"&&n>0n,"POSITIVE");return n===1n?0n:BigInt((n-1n).toString(2).length);}
function mainBudget({Q,qMain,reserve=1n<<127n,addressBits=2048n,valueBits=512n}){
 for(const x of [Q,qMain,reserve,addressBits,valueBits])req(typeof x==="bigint"&&x>=0n,"INPUT");
 req(Q<=1n<<128n&&qMain<=Q&&addressBits>=2048n&&valueBits===512n,"PROFILE");
 const h=lg(qMain+2n),w=1n+addressBits+valueBits;
 const gates=4096n*(w+h+1n)*qMain*(qMain+1n)/2n+4096n*(valueBits+1n)*qMain;
 return {Q,qMain,addressBits,valueBits,rankBits:h,mainSimulationGates:gates,mainLogicalQubits:qMain*w+8n*(w+h+1n),fitsReserve:gates<=reserve,
 scheduleBoundRequired:true,externalCallsAndDispatchCharged:false,fullGateCertificate:false,pq128Demonstrated:false};
}
function maxMain(Q,reserve=1n<<127n){let lo=0n,hi=Q+1n;while(hi-lo>1n){const m=(hi+lo)/2n;if(mainBudget({Q,qMain:m,reserve}).fitsReserve)lo=m;else hi=m;}return lo;}
function loss({Q,B,L,N=1n<<26n,K=7n*N/32n,queries=768n}) {
 for(const x of [Q,B,L,N,K,queries])req(typeof x==="bigint"&&x>=0n,"INPUT");
 req(Q<=1n<<128n&&L<=Q&&N>K+1n&&queries>0n,"SHAPE");
 // This is the same conditional global compiler bound, not a new M&R loss.
 const c=(B>2n?B:2n)+1n,M=1n<<512n,den=N**queries*M;
 const rr=6n*Q*Q*(N-K-1n)**queries*M;
 const collision=3n*c*Q*Q*(Q>0n?Q-1n:0n)*N**queries;
 const terminal=2n*L*N**queries;
 const num=rr+collision+terminal;
 return {numerator:num>den?den:num,denominator:den,isolatedResidualPass:(num<<128n)<=den,conditionalOnFullNativeState:true,additionalMainMarginalError:0n,pq128Demonstrated:false};
}
function terminalDichotomy(states,turns,extracted){
 req(Array.isArray(states)&&states.length===turns.length+1&&states[0]===0&&states.every(x=>x===0||x===1)&&turns.every(x=>["critical","verifier","prover"].includes(x)),"STATE");
 req(turns.filter(x=>x==="critical").length===1,"CRITICAL");
 if(states.at(-1)!==1||extracted)return {failure:false,transition:null};
 for(let i=0;i<turns.length;i++)if(states[i]===0&&states[i+1]===1){
  if(turns[i]==="prover")return {failure:true,transition:"prover_violation"};
  return {failure:true,transition:turns[i],index:i};
 }
 throw Error("MISSING_TRANSITION");
}
export {mainBudget,maxMain,loss,terminalDichotomy};
