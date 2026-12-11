// Acceptance-weighted ideal amplitude acquisition screen, not native repair.
function req(v,e){if(!v)throw Error(e);}
function ceilLog(x){req(typeof x==="bigint"&&x>0n,"POS");return x===1n?0n:BigInt((x-1n).toString(2).length);}
function ceil(a,b){return (a+b-1n)/b;}
function weightedBudget({acceptanceBits=162n,failureBits=162n,batches=141283n,lifetimeAttempts=1n<<32n,continuationQueries=1n,continuationGates=1n}={}){
 for(const v of [acceptanceBits,failureBits,batches,lifetimeAttempts,continuationQueries,continuationGates])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(acceptanceBits<=4096n&&failureBits<=4096n&&batches>0n&&lifetimeAttempts<=1n<<32n&&continuationQueries>0n&&continuationGates>0n,"SHAPE");
 const L=1n<<ceil(acceptanceBits,2n);
 // Randomized Grover length plus direct attempt, success >=1/8 for p>=L^-2.
 // (7/8)^8<1/2. Each try <=2L+1 forward/inverse preparations.
 const repetitions=8n*(failureBits+ceilLog(batches));
 const calls=batches*repetitions*(2n*L+1n);
 return {L,repetitions,calls,oracleCalls:calls*continuationQueries,primitiveGates:calls*continuationGates,
 lifetimeCalls:lifetimeAttempts*calls,cutoffNumerator:lifetimeAttempts,cutoffDenominator:1n<<acceptanceBits,
 timeoutNumerator:lifetimeAttempts,timeoutDenominator:1n<<failureBits,
 perAttemptQueryCapPass:calls*continuationQueries<=1n<<64n,
 lifetimeGateCapPass:lifetimeAttempts*calls*continuationGates<=1n<<128n,
 conditionalOnResetAndReflections:true,preservesGoodComponent:true,actualQuantumRepairProved:false,pq128Demonstrated:false};
}
function grover(p,j){return Math.sin((2*j+1)*Math.asin(Math.sqrt(p)))**2;}
function average(p,L){if(p===0||p===1)return p;const theta=Math.asin(Math.sqrt(p));return .5-Math.sin(4*L*theta)/(4*L*Math.sin(2*theta));}
function mixture(p,L){return (p+average(p,L))/2;}
function independentSearchObstruction(T){
 req(typeof T==="bigint"&&T>=0n,"INPUT");
 const M=2n*(2n*T+1n)**2n;
 // original acceptance independent of the hidden target, p=1/M
 // Zalka bound <=(2T+1)^2/M on success after T queries.
 return {domain:M,acceptNumerator:1n,acceptDenominator:M,
 weightedFailureLowerNumerator:1n,weightedFailureLowerDenominator:2n*M,
 model:"independent-accepted-flag-and-unique-search-target",nativeLowerBound:false};
}
function expectedWeighted(p,c){req(Number.isFinite(p)&&p>0&&p<=1&&Number.isFinite(c)&&c>=0,"INPUT");return {classical:p*c/p,idealQuantum:p*c/Math.sqrt(p)};}
export {weightedBudget,grover,average,mixture,independentSearchObstruction,expectedWeighted};
