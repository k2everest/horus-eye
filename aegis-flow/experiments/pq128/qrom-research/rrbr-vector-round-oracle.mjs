// Test-only vector oracle grouping and ideal rejection conditioning budget.
function req(v,e){if(!v)throw Error(e);}
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){let y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function ceilSqrt(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function vectorBudget({queries,coefficients=16n,sampleBits=128,modulus=2013265921n,retries=4n}){
 req(typeof queries==="bigint"&&queries>=0n&&typeof coefficients==="bigint"&&coefficients>=0n&&typeof modulus==="bigint"&&modulus>1n&&typeof retries==="bigint"&&retries>0n&&retries<=64n&&Number.isSafeInteger(sampleBits)&&sampleBits>=1&&sampleBits<=512,"INPUT");
 const M=1n<<BigInt(sampleBits);req(modulus<=M,"MODULUS");
 const pNum=coefficients*(M%modulus)**retries,pDen=M**retries,scale=1n<<2048n,sq=scale*scale;
 const v=4n*queries*queries*pNum;
 const n=v>=pDen?sq:ceilDiv(v*sq,pDen);
 return {threshold:M%modulus,badNumerator:pNum>pDen?pDen:pNum,badDenominator:pDen,squaredNumerator:n,squaredDenominator:sq,amplitudeNumerator:ceilSqrt(n),amplitudeDenominator:scale,
 rawVectorCalls:2n*queries,conditionalUniformFieldOracleProvedInDistribution:true,efficientAuxiliaryOracleSimulationProved:false,semanticBcsEquivalenceProved:false,pq128Demonstrated:false};
}
function coordinate(folds,n){const scalar=8*(5+folds);if(n>=scalar+320)return null;if(n>=scalar)return [4+folds,7,n-scalar,0];const d=Math.floor(n/8),k=n%8;return [...(d===0?[0,1,0]:d===1?[0,2,1]:d===2?[1,3,0]:d===3?[2,4,0]:d===4?[3,5,0]:[d-1,6,d-5]),k];}
export {vectorBudget,coordinate};
