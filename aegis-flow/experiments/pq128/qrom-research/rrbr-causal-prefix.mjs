// Research-only typed genesis mask, graph certificate and passive checkpoint budget.
function req(v,e){if(!v)throw Error(e);}
function le32(n){return Array.from({length:4},(_,i)=>Number((BigInt(n)>>BigInt(8*i))&255n));}
function genesisMask(){
 const p=2013265921n,R=(1n<<32n)%p,seed=Array.from("AEGIS_V4_P3_HIDING_EXT8_LAB_V1",c=>c.charCodeAt(0));
 const id=[1,...Array.from("p3-batch-stark",c=>c.charCodeAt(0))];while(id.length<63)id.push(0);id.push("p3-batch-stark".length);
 const packed=[];for(let i=0;i<id.length;i+=3){let a=0n;for(let j=0;j<3&&i+j<id.length;j++)a+=BigInt(id[i+j])<<BigInt(8*j);packed.push(...le32(a*R%p));}
 const bytes=[...seed,0,0,0,0,...packed].slice(0,64),mask=bytes.map((_,i)=>i>=30&&i<34?0:255);
 return {bytes,mask,fixedBits:mask.filter(x=>x===255).length*8};
}
function match(a,b){return a.length>=b.bytes.length&&b.bytes.every((x,i)=>(a[i]&b.mask[i])===(x&b.mask[i]));}
function badGraph(records,genesis,width){
 const toHex=a=>a.map(x=>x.toString(16).padStart(2,"0")).join(""),byIn=new Map(),byOut=new Map();
 for(const r of records){req(Array.isArray(r.input)&&Array.isArray(r.output)&&r.output.length===width&&[...r.input,...r.output].every(v=>Number.isInteger(v)&&v>=0&&v<=255),"RECORD");
 const k=toHex(r.input),y=toHex(r.output);req(!byIn.has(k),"DUPLICATE_KEY");byIn.set(k,r);if(byOut.has(y)||match(r.output,genesis))return true;byOut.set(y,k);}
 const done=new Set();
 for(const k of byIn.keys()){let a=k;const seen=new Set();while(a!==undefined&&!done.has(a)){if(seen.has(a))return true;seen.add(a);const r=byIn.get(a);a=r.input.length>=width?byOut.get(toHex(r.input.slice(0,width))):undefined;}for(const x of seen)done.add(x);}
 return false;
}
function certifiedPath({address,records,genesis,width,maxDepth}){
 if(badGraph(records,genesis,width))return null;
 const key=a=>a.join(","),byOut=new Map(records.map(r=>[key(r.output),r.input])),path=[];
 let x=address;
 for(let j=0;j<maxDepth;j++){path.push(x);if(match(x,genesis))return path.reverse();if(x.length<width)return null;x=byOut.get(key(x.slice(0,width)));if(!x)return null;}
 return null;
}
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){let y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function sqrtCeil(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function causalBudget({queries,checkpoints,forwardHashes=0n,digestBits=512,fixedGenesisBits=480}){
 for(const x of [queries,checkpoints,forwardHashes])req(typeof x==="bigint"&&x>=0n,"INPUT");
 req(Number.isSafeInteger(digestBits)&&digestBits>=1&&digestBits<=4096&&Number.isSafeInteger(fixedGenesisBits)&&fixedGenesisBits>=0&&fixedGenesisBits<=digestBits,"BITS");
 const Q=queries+2n*forwardHashes,M=1n<<BigInt(digestBits),g=1n<<BigInt(digestBits-fixedGenesisBits),scale=1n<<BigInt(2*digestBits+64),sq=scale*scale;
 const min=(a,b)=>a<b?a:b,root=n=>sqrtCeil(ceilDiv(n*sq,M));
 // Graph predicate: collision, genesis mask hit or directed cycle.
 const badGraphNumerator=min(sq,ceilDiv(6n*Q*Q*(g+Q)*sq,M));
 // Passive snapshot labels depend on active raw addresses and D_FS.
 const S=Q*checkpoints+Q*(Q-1n)/2n;
 const eta=checkpoints===0n?0n:min(scale,root(12n*Q*S)+ceilDiv(6n*S*scale,M));
 const offline=sqrtCeil(min(sq,badGraphNumerator+ceilDiv(2n*forwardHashes*sq,M)));
 const joint=min(scale,eta+offline);
 return {totalQueries:Q,genesisExceptionalValues:g,amplitudeDenominator:scale,squaredDenominator:sq,graphSquaredNumerator:badGraphNumerator,restoreSquaredNumerator:eta*eta,jointSquaredNumerator:joint*joint,passiveAuthenticatedCheckpointsOnly:true,arbitraryAdversaryCausalPrefixProved:false,nativeBcsEquivalenceProved:false,pq128Demonstrated:false};
}
export {genesisMask,match,badGraph,certifiedPath,causalBudget};
