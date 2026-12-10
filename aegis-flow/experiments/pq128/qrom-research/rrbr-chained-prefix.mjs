// Research only: raw transcript chain reconstruction in a fixed finite database.
function req(v,e){if(!v)throw Error(e);}
function hex(v){return typeof v==="string"&&v.length%2===0&&/^[0-9a-f]*$/.test(v);}
function canonicalHistory({address,records,seed,digestBytes,maxDepth}){
 req(hex(address)&&hex(seed)&&seed.length>0&&Number.isSafeInteger(digestBytes)&&digestBytes>0&&Number.isSafeInteger(maxDepth)&&maxDepth>=1,"SHAPE");
 const width=2*digestBytes,keys=new Set(),inverse=new Map();
 for(const r of records){req(hex(r.input)&&hex(r.output)&&r.output.length===width&&!keys.has(r.input),"DATABASE");keys.add(r.input);const old=inverse.get(r.output);if(old===undefined||r.input<old)inverse.set(r.output,r.input);}
 const candidates=[],seen=new Set(),reverse=[];
 let current=address,stop="depth";
 for(let i=0;i<maxDepth;i++){
  if(seen.has(current)){stop="cycle";break;}
  seen.add(current);reverse.push(current);
  if(current.startsWith(seed))candidates.push(reverse.slice().reverse());
  if(current.length<width){stop="short";break;}
  const prev=inverse.get(current.slice(0,width));
  if(prev===undefined){stop="missing";break;}
  current=prev;
 }
 return {candidates,stop,reverse};
}
function exceptionalOutputs({addresses,records,digestBytes}){
 req(Number.isSafeInteger(digestBytes)&&digestBytes>0,"WIDTH");const width=2*digestBytes,out=new Set();
 for(const x of [...addresses,...records.map(r=>r.input)]){req(hex(x),"INPUT");if(x.length>=width)out.add(x.slice(0,width));}
 return [...out].sort();
}
function validateKnownHistory({addresses,records,seed,digestBytes,maxDepth}){
 req(Array.isArray(addresses)&&addresses.length>=1&&addresses.length<=maxDepth&&addresses[0].startsWith(seed),"HISTORY");
 const byInput=new Map(records.map(r=>[r.input,r.output]));
 for(let i=1;i<addresses.length;i++){const y=byInput.get(addresses[i-1]);if(y===undefined||!addresses[i].startsWith(y))return false;}
 const outputs=records.map(r=>r.output);
 if(new Set(outputs).size!==outputs.length||new Set(addresses).size!==addresses.length)return false;
 return canonicalHistory({address:addresses[addresses.length-1],records,seed,digestBytes,maxDepth}).candidates.some(c=>c.length===addresses.length&&c.every((x,i)=>x===addresses[i]));
}
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){const y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function sqrtCeil(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function chainBudget({slots,hashMass,digestBits=512}){
 req(typeof slots==="bigint"&&slots>=0n&&typeof hashMass==="bigint"&&hashMass>=0n&&hashMass<=slots&&Number.isSafeInteger(digestBits)&&digestBits>0&&digestBits<=4096,"BUDGET");
 const M=1n<<BigInt(digestBits),scale=1n<<BigInt(2*digestBits+64),sq=scale*scale;
 // FS local m<=#active raw addresses + #other FS entries <=j.
 const S1=slots*(slots-1n)/2n,S2=slots*(slots-1n)*(2n*slots-1n)/6n;
 const a=sqrtCeil(ceilDiv(12n*hashMass*S1*sq,M))+ceilDiv(6n*sqrtCeil(hashMass*S2)*scale,M);
 const v=a>scale?scale:a;
 return {amplitudeNumerator:v,amplitudeDenominator:scale,squaredNumerator:v*v,squaredDenominator:sq,
  rawAddressRecordComparisonOnly:true,uniqueSemanticPrefixProved:false,nativeBcsEquivalenceProved:false,pq128Demonstrated:false};
}
export {canonicalHistory,exceptionalOutputs,validateKnownHistory,chainBudget};
