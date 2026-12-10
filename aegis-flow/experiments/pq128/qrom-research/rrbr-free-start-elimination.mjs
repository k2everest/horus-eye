// Research-only protected transcript query and persistent Record budget.
function req(v,e){if(!v)throw Error(e);}
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){const y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function ceilSqrt(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function freeStartBudget({slots,hashMass,digestBits=512}){
 for(const v of [slots,hashMass])req(typeof v==="bigint"&&v>=0n,"BUDGET");
 req(hashMass<=slots&&Number.isSafeInteger(digestBits)&&digestBits>=1&&digestBits<=4096,"BUDGET");
 const M=1n<<BigInt(digestBits),scale=1n<<BigInt(2*digestBits+64),sq=scale*scale;
 const s1=slots*(slots+1n)/2n,s2=slots*(slots+1n)*(2n*slots+1n)/6n;
 const a=ceilSqrt(ceilDiv(6n*hashMass*s1*sq,M))+ceilDiv(6n*ceilSqrt(hashMass*s2)*scale,M);
 const v=a>scale?scale:a;
 return Object.freeze({amplitudeNumerator:v,amplitudeDenominator:scale,squaredNumerator:v*v,squaredDenominator:sq,
 persistentActiveRecordFreeStartBound:true,arbitraryUnrecordedQueryHistoryBound:false,nativeBcsEquivalenceProved:false,pq128Demonstrated:false});
}
function exceptional({address,active,records,width}){
 req(Number.isSafeInteger(width)&&width>0,"WIDTH");
 const out=new Set();for(const x of [address,...active,...records.map(r=>r.input)]){req(typeof x==="string"&&x.length%2===0&&/^[0-9a-f]*$/.test(x),"ADDRESS");if(x.length>=2*width)out.add(x.slice(0,2*width));}return out;
}
function allowedTransition(a,b,E){return a===b||(!E.has(a)&&!E.has(b));}
export {freeStartBudget,exceptional,allowedTransition};
