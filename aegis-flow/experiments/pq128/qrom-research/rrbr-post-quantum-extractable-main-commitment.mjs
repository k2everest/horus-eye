// Research-only architecture ledger. Toy mode functions explicitly insecure; never production.
function req(v,e){if(!v)throw Error(e);}
function witnessSize({inputs=1n,outputs=1n,depth=0n}={}){
 for(const x of [inputs,outputs,depth])req(typeof x==="bigint"&&x>=0n,"INPUT");
 req(inputs>0n&&outputs>0n&&depth<=32n,"GEOMETRY");
 const bytes=inputs*(204n+64n*depth)+136n*outputs;
 return {bytes,bits:8n*bytes,includesSpendSecret:true,fullTraceEncryptionRequired:false};
}
function privacyBoundary({correctnessNumerator,correctnessDenominator}){
 req(typeof correctnessNumerator==="bigint"&&typeof correctnessDenominator==="bigint"&&correctnessDenominator>0n&&correctnessNumerator>=0n&&correctnessNumerator<=correctnessDenominator,"PROB");
 // Balanced challenge bit, two distinct valid private messages, same public data.
 // Guess using extraction; on no match choose uniform bit.
 const num=2n*correctnessNumerator-correctnessDenominator;
 return {advantageNumerator:num>0n?num:0n,advantageDenominator:2n*correctnessDenominator,convention:"success-minus-one-half",requiresDistinguishableExtractedMessages:true};
}
function assess({setupModeSwitch=null,augmentedSoundness=null,extractionConsistency=null,productionHiding=null,augmentedZk=null,gateTotal=null,queryTotal=null,scope=null,productionHasTrapdoor=false}={}){
 const terms={setupModeSwitch,augmentedSoundness,extractionConsistency,productionHiding,augmentedZk};
 req([null,"whole_lifetime"].includes(scope)&&typeof productionHasTrapdoor==="boolean","SCOPE");
 const denominator=1n<<512n,missing=[];
 const scaled=(name)=>{let v=terms[name];if(v===null){missing.push(name);return null;}
 req(typeof v==="bigint"&&v>=0n&&v<=denominator,"BOUND");return v;};
 let a=scaled("setupModeSwitch"),b=scaled("augmentedSoundness"),c=scaled("extractionConsistency"),d=scaled("productionHiding"),z=scaled("augmentedZk");
 for(const [name,v] of [["gateTotal",gateTotal],["queryTotal",queryTotal]]){if(v===null)missing.push(name);else req(typeof v==="bigint"&&v>=0n,"RESOURCE");}
 if(scope===null)missing.push("scope");
 const ext=a===null||b===null||c===null?null:a+b+c;
 // Two hybrids from real proof to simulated proof for each witness.
 const priv=d===null||z===null?null:d+2n*z;
 const resourcePass=gateTotal!==null&&queryTotal!==null&&gateTotal<=1n<<128n&&queryTotal<=1n<<64n;
 return {denominator,alternateSetupKnowledgeNumerator:ext,publicPrivacyNumerator:priv,missing,resourcePass,
 conditionalNumericPass:!productionHasTrapdoor&&!missing.length&&resourcePass&&(ext<<128n)<=denominator&&(priv<<128n)<=denominator,
 sameRealSetupExtractionProved:false,productionApproved:false,pq128Demonstrated:false};
}
function toyAugmented({w,r,c,mode,valid}){return valid(w)&&c===toyCommit(mode,w,r);}
function toyCommit(mode,w,r){req((mode==="hide"||mode==="extract")&&[0,1].includes(w)&&[0,1].includes(r),"TOY");return mode==="hide"?w^r:w;}
export {witnessSize,privacyBoundary,assess,toyAugmented,toyCommit};
