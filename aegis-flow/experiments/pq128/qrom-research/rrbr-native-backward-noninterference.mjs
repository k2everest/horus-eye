// Research-only consistency-gate obstruction for adaptive prefix cover.
function req(v,e){if(!v)throw Error(e);}
function consistencyExperiment(M){
 req(Number.isSafeInteger(M)&&M>=2&&(M&(M-1))===0,"POWER_OF_TWO");
 let equal=0,raw=0,norm=0;
 for(let a=0;a<M;a++)for(let b=0;b<M;b++){
  raw++;if(a===b)equal++;
  // In ordinary table basis, relative query XORs a^b into the answer.
  // Acceptance gate compares answer with retained first result a.
  for(let answer=0;answer<M;answer++){
   const p=Number(answer===a),q=Number((answer^(a^b))===a);
   norm=Math.max(norm,Math.abs(p-q));
  }
 }
 return {rawNumerator:raw,bbNumerator:equal,denominator:M*M,commutatorNorm:norm};
}
function gateBounds({digestBits=512,validProofFailureNumerator=0n,validProofFailureDenominator=1n,exceptionNumerator=0n,exceptionDenominator=1n}={}){
 req(Number.isSafeInteger(digestBits)&&digestBits>=1&&digestBits<=4096,"BITS");
 for(const v of [validProofFailureNumerator,validProofFailureDenominator,exceptionNumerator,exceptionDenominator])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(validProofFailureDenominator>0n&&exceptionDenominator>0n&&validProofFailureNumerator<=validProofFailureDenominator&&exceptionNumerator<=exceptionDenominator,"PROBABILITY");
 const M=1n<<BigInt(digestBits),den=M*validProofFailureDenominator*exceptionDenominator;
 const n=den-M*validProofFailureNumerator*exceptionDenominator-M*exceptionNumerator*validProofFailureDenominator-validProofFailureDenominator*exceptionDenominator;
 return {differenceLowerNumerator:n>0n?n:0n,differenceLowerDenominator:den,uniformAcceptanceNoninterferenceRefutedForInterface:true,nativeFinancialFraudDemonstrated:false,pq128Demonstrated:false};
}
function splitSoundness({acceptValid,acceptInvalid,acceptNoWitness}) {
 for(const x of [acceptValid,acceptInvalid,acceptNoWitness])req(typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1,"INPUT");
 req(acceptValid+acceptInvalid+acceptNoWitness<=1+1e-12,"DISJOINT");
 return {accept:acceptValid+acceptInvalid+acceptNoWitness,extractionFailure:acceptInvalid+acceptNoWitness};
}
export {consistencyExperiment,gateBounds,splitSoundness};
