// Research-only finite-cover ordinary-oracle simulation; not unrestricted BCS.
function req(v,e){if(!v)throw Error(e);}
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){let y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function ceilSqrt(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function blackBoxBudget({slots,hashMass,candidates,coverageMassNumerator=0n,coverageMassDenominator=1n,digestBits=512,fixedGenesisBits=480,otherOracleCalls=0n}){
 for(const v of [slots,hashMass,candidates,coverageMassNumerator,coverageMassDenominator,otherOracleCalls])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(hashMass<=slots&&coverageMassDenominator>0n&&coverageMassNumerator<=hashMass*coverageMassDenominator&&Number.isSafeInteger(digestBits)&&digestBits>=1&&digestBits<=4096&&Number.isSafeInteger(fixedGenesisBits)&&fixedGenesisBits>=0&&fixedGenesisBits<=digestBits,"INPUT");
 const M=1n<<BigInt(digestBits),g=1n<<BigInt(digestBits-fixedGenesisBits),scale=1n<<BigInt(2*digestBits+64),sq=scale*scale,T=slots,S1=T*(g+T+1n),S2=T*(g+2n)**2n+2n*(g+2n)*T*(T-1n)+2n*T*(T-1n)*(2n*T-1n)/3n;
 const root=(a,b)=>ceilSqrt(ceilDiv(a*sq,b)),min=(a,b)=>a<b?a:b;
 const a=root(6n*hashMass*S1,M)+ceilDiv(6n*ceilSqrt(hashMass*S2)*scale,M);
 const selector=4n*candidates*root(2n*M-1n,M*M)*ceilSqrt(T*hashMass);
 const coverage=2n*root(T*coverageMassNumerator,coverageMassDenominator);
 const eta=min(scale,2n*a+selector+coverage);
 const calls=otherOracleCalls+T*(4n*candidates+1n);
 return {scale,denominator:sq,protectedHybridAmplitude:min(scale,a),selectorAmplitude:min(scale,selector),coverageAmplitude:min(scale,coverage),rawToBlackBoxSquared:eta*eta,oracleCallCeiling:calls,
 finiteCoverBlackBoxComparisonProved:true,unrestrictedCoverProved:false,semanticBcsEquivalenceProved:false,pq128Demonstrated:false};
}
export {blackBoxBudget};
