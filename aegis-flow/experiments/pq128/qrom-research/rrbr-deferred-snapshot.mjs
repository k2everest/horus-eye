// Research-only passive immutable snapshot deferral. Not general BCS restoration.
function req(b,e){if(!b)throw Error(e);}
function isqrt(n){req(typeof n==="bigint"&&n>=0n,"SQRT");if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){const y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function ceilSqrt(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function deferredSnapshotBudget({hashQueries,rootCeiling,digestBits=512,forwardHashes=0n}){
 for(const v of [hashQueries,rootCeiling,forwardHashes])req(typeof v==="bigint"&&v>=0n,"BUDGET_INPUT");
 req(Number.isSafeInteger(digestBits)&&digestBits>=1&&digestBits<=4096,"DIGEST_BITS");
 const Q=hashQueries+2n*forwardHashes,M=1n<<BigInt(digestBits),scale=1n<<BigInt(2*digestBits+64);
 const sq=scale*scale;
 const sqrtFrac=(n,d)=>ceilSqrt(ceilDiv(n*sq,d));
 const min=(a,b)=>a<b?a:b;
 let eta=0n;
 if(Q&&rootCeiling){
  const S=Q*(rootCeiling+Q-1n);
  const a=sqrtFrac(12n*Q*S,M);
  const b=sqrtFrac(4n*(rootCeiling+2n*Q)**3n,3n*M);
  eta=min(scale,min(a,b)+ceilDiv(6n*S*scale,M));
 }
 const offline=min(scale,sqrtFrac(8n*Q**3n+6n*forwardHashes,3n*M));
 const joint=min(scale,eta+offline);
 return Object.freeze({totalHashQueries:Q,amplitudeDenominator:scale,restoreAmplitudeNumerator:eta,
  offlineAmplitudeNumerator:offline,combinedAmplitudeNumerator:joint,
  squaredDenominator:sq,restoreSquaredNumerator:eta*eta,combinedSquaredNumerator:joint*joint,
  passiveImmutableRecordsOnly:true,adaptiveRecordReadProved:false,fullQromProved:false,pq128Demonstrated:false});
}
export {deferredSnapshotBudget};
