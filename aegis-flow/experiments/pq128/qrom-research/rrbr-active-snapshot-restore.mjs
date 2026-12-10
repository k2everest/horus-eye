// Research-only read-only active snapshot comparison; not full BCS restoration.
function req(x,e){if(!x)throw Error(e);}
function isqrt(n){req(typeof n==="bigint"&&n>=0n,"SQRT");if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){let y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function ceilSqrt(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function activeSnapshotBudget({hashQueries,rootCeiling,readSlots,forwardHashes=0n,digestBits=512}){
 for(const x of [hashQueries,rootCeiling,readSlots,forwardHashes])req(typeof x==="bigint"&&x>=0n,"BUDGET_INPUT");
 req(Number.isSafeInteger(digestBits)&&digestBits>=1&&digestBits<=4096,"DIGEST_BITS");
 const h=hashQueries,Q=h+2n*forwardHashes,M=1n<<BigInt(digestBits),scale=1n<<BigInt(2*digestBits+64),sq=scale*scale;
 const min=(a,b)=>a<b?a:b,root=(n,d)=>ceilSqrt(ceilDiv(n*sq,d));
 let eta=0n;
 if(Q&&rootCeiling){const S=Q*(rootCeiling+Q-1n);eta=min(scale,min(root(12n*Q*S,M),root(4n*(rootCeiling+2n*Q)**3n,3n*M))+ceilDiv(6n*S*scale,M));}
 const defect=rootCeiling?min(scale,2n*readSlots*root(h*(rootCeiling+2n*h),M)):0n;
 const missing=min(scale,root(2n*forwardHashes,M)+defect);
 const collision=min(sq,ceilDiv(8n*Q**3n*sq,3n*M));
 const offline=min(scale,ceilSqrt(min(sq,collision+missing*missing)));
 const joint=min(scale,eta+offline);
 return Object.freeze({totalHashQueries:Q,scale,squaredDenominator:sq,restoreAmplitude:eta,physicalDefectAmplitude:defect,missingAmplitude:missing,collisionSquared:collision,offlineAmplitude:offline,jointSquared:joint*joint,readonlyActiveAccess:true,unrestrictedBcsRestorationProved:false,fullQromProved:false,pq128Demonstrated:false});
}
export {activeSnapshotBudget};
