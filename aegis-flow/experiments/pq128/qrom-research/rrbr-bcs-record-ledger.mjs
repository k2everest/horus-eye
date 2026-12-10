// Shared ideal-VC Record ledger. Not native BCS equivalence or a release certificate.
function req(x,e){if(!x)throw Error(e);}
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){let y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function sqrtCeil(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function recordLedger({t,wVC,wFS,wExtract,k,qV,qCR=0n,qCRprime=0n,rootsPerKey,digestBits=512}){
 for(const x of [t,wVC,wFS,wExtract,k,qV,qCR,qCRprime,rootsPerKey])req(typeof x==="bigint"&&x>=0n,"LEDGER_INPUT");
 req(wVC+wFS+wExtract<=t&&Number.isSafeInteger(digestBits)&&digestBits>0&&digestBits<=4096,"INVALID_LEDGER");
 const M=1n<<BigInt(digestBits),scale=1n<<BigInt(2*digestBits+64),sq=scale*scale;
 const min=(a,b)=>a<b?a:b,max=(a,b)=>a>b?a:b,root=(n,d)=>sqrtCeil(ceilDiv(n*sq,d));
 const T=t+1n+qV+k+qCR+qCRprime,H=wVC+qCR+qCRprime,R=wFS+k,E=wExtract+1n;
 // Definition 7.3 / Construction 11.11 masses; qV included in slots;
 // this conservative native scenario also counts VC checks in hash mass.
 const Hsafe=min(T,H+qV),b=max(rootsPerKey,2n);
 // support |A|+|D|<=j. No restriction on mutable Record payloads.
 const B1=b*T*(T-1n)/2n,B2=b*b*T*(T-1n)*(2n*T-1n)/6n;
 const etaOnline=R===0n||rootsPerKey===0n?0n:min(scale,root(12n*Hsafe*B1,M)+ceilDiv(6n*sqrtCeil(Hsafe*B2)*scale,M));
 const tCom=t+1n+k+qV;
 const m=min(M,rootsPerKey+2n*tCom);
 const etaCom=rootsPerKey===0n?0n:min(2n*scale,root(24n*m,M)+ceilDiv(6n*m*scale,M));
 const etaRestore=min(scale,etaOnline+qV*etaCom);
 return Object.freeze({totalSlots:T,hashMassCeiling:Hsafe,recordMassCeiling:R,extractMassCeiling:E,commutatorSupportSlots:tCom,
  scale,denominator:sq,onlineSquared:etaOnline**2n,commutatorSquared:etaCom**2n,restorationSquared:etaRestore**2n,
  nativeFsPrefixEmbeddingProved:false,sharedVcCommutatorBoundProvedInIdealModel:true,fullBcsEquivalenceProved:false,pq128Demonstrated:false});
}
export {recordLedger};
