// Research-only protected-target query bound; does not require a mutable Record.
function req(v,e){if(!v)throw Error(e);}
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){let y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function ceilSqrt(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function targetBudget({futureQueries,targetCount=1n,initialHitNumerator=0n,initialHitDenominator=1n,digestBits=512}){
 for(const x of [futureQueries,targetCount,initialHitNumerator,initialHitDenominator])req(typeof x==="bigint"&&x>=0n,"INPUT");
 req(Number.isSafeInteger(digestBits)&&digestBits>=1&&digestBits<=4096&&initialHitDenominator>0n&&initialHitNumerator<=initialHitDenominator,"INPUT");
 const M=1n<<BigInt(digestBits);req(targetCount<=M,"TARGET_COUNT");
 const scale=1n<<BigInt(2*digestBits+64),sq=scale*scale,min=(a,b)=>a<b?a:b;
 const root=(a,b)=>ceilSqrt(ceilDiv(a*sq,b));
 const hit=root(initialHitNumerator,initialHitDenominator);
 const transition=min(scale,root(6n*targetCount,M));
 const test=root(targetCount*(2n*M-targetCount),M*M);
 const eta=min(scale,hit+futureQueries*transition+test);
 return Object.freeze({amplitudeNumerator:eta,amplitudeDenominator:scale,squaredNumerator:eta*eta,squaredDenominator:sq,
  terminalMissingAmplitude:test,perQueryTransitionAmplitude:transition,protectedTargetOnly:true,persistentRecordRequired:false,
  arbitraryErasedQueryPersistenceProved:false,nativeBcsEquivalenceProved:false,pq128Demonstrated:false});
}
export {targetBudget};
