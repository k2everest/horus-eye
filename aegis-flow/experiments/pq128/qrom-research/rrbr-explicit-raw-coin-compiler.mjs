// Conditional compiler ledger: full raw-coin prefix, canonical indexed Merkle, ideal QROM.
function req(v,e){if(!v)throw Error(e);}
function compilerBudget({queries,terminalRecords,referenceBound,rrbrNumerator,rrbrDenominator=1n,digestBits=512}){
 for(const v of [queries,terminalRecords,referenceBound,rrbrNumerator,rrbrDenominator])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(rrbrDenominator>0n&&rrbrNumerator<=rrbrDenominator&&terminalRecords<=queries&&Number.isSafeInteger(digestBits)&&digestBits>=1&&digestBits<=4096,"PROFILE");
 const M=1n<<BigInt(digestBits),c=(referenceBound>2n?referenceBound:2n)+1n,den=M*rrbrDenominator;
 const rbr=6n*queries*queries*rrbrNumerator*M,collision=3n*c*queries*queries*(queries===0n?0n:queries-1n)*rrbrDenominator,terminal=2n*terminalRecords*rrbrDenominator;
 const total=rbr+collision+terminal;
 return {C1:6n,C2:3n*c,denominator:den,rbrNumerator:rbr,collisionNumerator:collision,terminalNumerator:terminal,totalNumerator:total<den?total:den,conditionalCompilerProved:true,nativeFullRawPrefixImplemented:false,nativeIndexedMmcsProved:false,nativeRrbrProved:false,pq128Demonstrated:false};
}
export {compilerBudget};
