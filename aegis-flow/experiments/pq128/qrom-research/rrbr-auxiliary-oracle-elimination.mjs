// Research-only auxiliary independence resource ledger and raw-coin alternative.
function req(v,e){if(!v)throw Error(e);}
function gfMul(a,b,m,poly){let z=0n,mask=(1n<<BigInt(m))-1n;for(let i=0;i<m;i++){if(b&1n)z^=a;b>>=1n;const hi=a>>BigInt(m-1);a=(a<<1n)&mask;if(hi)a^=poly;}return z;}
function evaluate(coeff,x,m,poly){let y=0n;for(let i=coeff.length-1;i>=0;i--)y=gfMul(y,x,m,poly)^coeff[i];return y;}
function independenceBudget({rawSlots,auxiliaryEvaluations,domainBits,outputBits=2560n,otherGates=0n,otherCalls=0n}){
 for(const v of [rawSlots,auxiliaryEvaluations,domainBits,outputBits,otherGates,otherCalls])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(auxiliaryEvaluations>=rawSlots&&outputBits>0n&&domainBits>0n,"BOUND");
 const m=domainBits>outputBits?domainBits:outputBits;
 const k=2n*auxiliaryEvaluations,degree=k===0n?0n:k-1n;
 // Dense polynomial implementation, with explicit coefficient randomness;
 // fixed irreducible field polynomial and injective fixed-width key assumed.
 // <= 16 m^2 gates per multiply including reduction and reversible cleanup;
 // use a deliberately looser 64 m^2 per Horner step plus coefficient xors.
 const perEval=64n*degree*m*m+4n*k*m+2n*outputBits;
 const gates=auxiliaryEvaluations*perEval+otherGates;
 return {fieldBits:m,independence:k,degree,seedBits:k*m,perEvalGateUpper:perEval,totalGateUpper:gates,challengeCalls:2n*rawSlots+otherCalls,
 gateCapPass:gates<=1n<<128n,queryResidualCapPass:2n*rawSlots+otherCalls<=1n<<64n,
 exactQueryDistribution:true,fieldConstructionAndKeyEncodingRequired:true,completeNativeGateBudgetProved:false,pq128Demonstrated:false};
}
function rawCoinBudget({rawSlots,otherCalls=0n,maxVectorBits=163840n,parserGateUpper,otherGates=0n}){
 for(const v of [rawSlots,otherCalls,maxVectorBits,parserGateUpper,otherGates])req(typeof v==="bigint"&&v>=0n,"INPUT");
 // A simple indexed XOR selection via linear scan over <=320 blocks,
 // equality tests and controlled XOR, plus reversible cleanup. 
 const gateUpper=rawSlots*(2n*parserGateUpper+32n*maxVectorBits)+otherGates;
 return {challengeCalls:2n*rawSlots+otherCalls,selectionAndParserGateUpper:gateUpper,auxiliaryPreimageCalls:0n,rawVectorFactorizationError:0n,
 residualQueryCapPass:2n*rawSlots+otherCalls<=1n<<64n,gateCapPass:gateUpper<=1n<<128n,
 malformedFallbackEliminated:false,semanticBcsEquivalenceProved:false,pq128Demonstrated:false};
}
export {gfMul,evaluate,independenceBudget,rawCoinBudget};
