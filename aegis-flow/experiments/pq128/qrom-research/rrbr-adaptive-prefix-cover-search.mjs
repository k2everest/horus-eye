// Research-only exact unique-mark search and conditional prefix-cover budget.
function req(v,e){if(!v)throw Error(e);}
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){let y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function ceilSqrt(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function groverPlan(K){req(typeof K==="bigint"&&K>=0n,"K");const r=ceilSqrt(K);return {iterations:r,predicates:K===0n?0n:2n*(r+1n),queries:K===0n?1n:4n*(r+1n)+1n};}
function adaptiveBudget({slots,hashMass,candidates,coverageNumerator,coverageDenominator=1n,synthesisNumerator=0n,synthesisDenominator=1n,digestBits=512,fixedGenesisBits=480,otherOracleCalls=0n}){
 for(const v of [slots,hashMass,candidates,coverageNumerator,coverageDenominator,synthesisNumerator,synthesisDenominator,otherOracleCalls])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(hashMass<=slots&&coverageDenominator>0n&&coverageNumerator<=hashMass*coverageDenominator&&synthesisDenominator>0n&&Number.isSafeInteger(digestBits)&&digestBits>=1&&digestBits<=4096&&Number.isSafeInteger(fixedGenesisBits)&&fixedGenesisBits>=0&&fixedGenesisBits<=digestBits,"INPUT");
 const M=1n<<BigInt(digestBits),g=1n<<BigInt(digestBits-fixedGenesisBits),scale=1n<<BigInt(2*digestBits+64),sq=scale*scale,T=slots,S1=T*(g+T+1n),S2=T*(g+2n)**2n+2n*(g+2n)*T*(T-1n)+2n*T*(T-1n)*(2n*T-1n)/3n;
 const root=(a,b)=>ceilSqrt(ceilDiv(a*sq,b)),min=(a,b)=>a<b?a:b;
 const a=root(6n*hashMass*S1,M)+ceilDiv(6n*ceilSqrt(hashMass*S2)*scale,M);
 const plan=groverPlan(candidates),selector=2n*plan.predicates*root(2n*M-1n,M*M)*ceilSqrt(T*hashMass);
 const cover=2n*root(T*coverageNumerator,coverageDenominator);
 // synthesisNumerator/Denominator = per whole FS slot norm error; no hidden exact gate assumption.
 const synthesis=ceilDiv(synthesisNumerator*scale*ceilSqrt(T*hashMass),synthesisDenominator);
 const eta=min(scale,2n*a+selector+cover+synthesis);
 return {scale,denominator:sq,protectedAmplitude:min(scale,a),selectorAmplitude:min(scale,selector),coverageAmplitude:min(scale,cover),synthesisAmplitude:min(scale,synthesis),jointSquared:eta*eta,oracleCallCeiling:otherOracleCalls+T*plan.queries,plan,
 conditionalCoverOnly:true,unrestrictedCoverProved:false,semanticBcsEquivalenceProved:false,pq128Demonstrated:false};
}
function exhaustiveCoverSize({genesisCount,suffixCount,depth}){
 for(const v of [genesisCount,suffixCount,depth])req(typeof v==="bigint"&&v>=0n,"INPUT");req(depth<=10000n,"REFERENCE_DEPTH");
 let total=0n,layer=genesisCount;for(let i=0n;i<depth;i++){total+=layer;layer*=suffixCount;}return total;
}
export {groverPlan,adaptiveBudget,exhaustiveCoverSize};
