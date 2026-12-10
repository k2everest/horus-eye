// Research-only accepted-defect and observable comparison budgets.
function req(v,e){if(!v)throw Error(e);}
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){let y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function ceilSqrt(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function acceptanceBudget({slots,defectNumerator,defectDenominator=1n,multiplicity=slots,baseAmplitudeNumerator=0n,baseAmplitudeDenominator=1n,precisionBits=1100}){
 for(const v of [slots,defectNumerator,defectDenominator,multiplicity,baseAmplitudeNumerator,baseAmplitudeDenominator])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(defectDenominator>0n&&baseAmplitudeDenominator>0n&&multiplicity<=slots&&defectNumerator<=4n*slots*defectDenominator&&Number.isSafeInteger(precisionBits)&&precisionBits>=128&&precisionBits<=8192,"BUDGET");
 req((slots!==0n&&multiplicity!==0n)||defectNumerator===0n,"ZERO_SLOTS");
 const scale=1n<<BigInt(precisionBits),sq=scale*scale;
 const cov=ceilSqrt(ceilDiv(multiplicity*defectNumerator*sq,defectDenominator));
 const base=ceilDiv(baseAmplitudeNumerator*scale,baseAmplitudeDenominator),eta=base+cov>scale?scale:base+cov;
 return {scale,denominator:sq,coverageAmplitude:cov>scale?scale:cov,totalSquared:eta*eta,
 certifiedDefectMassRequired:true,certifiedMultiplicityRequired:true,unrestrictedNativeCoverageProved:false,semanticBcsEquivalenceProved:false,pq128Demonstrated:false};
}
function probabilityBudget({baseAmplitudeNumerator=0n,baseAmplitudeDenominator=1n,commutatorNumerator,commutatorDenominator=1n,precisionBits=1100}){
 for(const v of [baseAmplitudeNumerator,baseAmplitudeDenominator,commutatorNumerator,commutatorDenominator])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(baseAmplitudeDenominator>0n&&commutatorDenominator>0n&&Number.isSafeInteger(precisionBits)&&precisionBits>=128&&precisionBits<=8192,"INPUT");
 const scale=1n<<BigInt(precisionBits),sq=scale*scale;
 const cov=ceilSqrt(ceilDiv(commutatorNumerator*sq,commutatorDenominator)),base=ceilDiv(baseAmplitudeNumerator*scale,baseAmplitudeDenominator);
 const eta=base+cov>scale?scale:base+cov;return {scale,denominator:sq,coverageAmplitude:cov>scale?scale:cov,totalSquared:eta*eta,certifiedCommutatorSumRequired:true,pq128Demonstrated:false};
}
export {acceptanceBudget,probabilityBudget};
