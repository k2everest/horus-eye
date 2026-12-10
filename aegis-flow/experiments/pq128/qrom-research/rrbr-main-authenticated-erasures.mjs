// Known-position error/erasure opening acquisition screen (not a quantum extractor).
function req(v,e){if(!v)throw Error(e);}
function ceilDiv(a,b){return (a+b-1n)/b;}
function openingBudget({N=1n<<26n,n=N/16n,t=7n*N/32n,queries=768n,attempts=1n<<32n}={}){
 for(let v of [N,n,t,queries,attempts])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(N===16n*n&&n>=2n&&(N&(N-1n))===0n&&queries>0n&&attempts<=1n<<32n,"SHAPE");
 const d=2n*n+1n,m=d+2n*t;
 req(m<=N,"RADIUS");
 const depth=BigInt(N.toString(2).length-1)-3n;
 return {exclusiveDegree:d,knownErrors:t,minimumDistinct:m,minimumBatches:ceilDiv(m,queries),singlePathHashCalls:m*(depth+1n),lifetimePathCalls:attempts*m*(depth+1n),actualOpeningAcquisitionProved:false,pq128Demonstrated:false};
}
export {openingBudget};
