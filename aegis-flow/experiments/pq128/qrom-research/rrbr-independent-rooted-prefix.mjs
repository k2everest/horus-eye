// Research-only byte-prefix coordinate transport, not a black-box BCS simulator.
function req(v,e){if(!v)throw Error(e);}
function key(p){return JSON.stringify(p);}
function splitAddress(x,w){return x.length>=w?[x.slice(0,w),x.slice(w)]:[null,null];}
function canonical(entries){return entries.slice().sort((a,b)=>JSON.stringify(a[0]).localeCompare(JSON.stringify(b[0])));}
function toPrefix({rooted,free,width,genesis}){
 const g=new Set(genesis),byOut=new Map(),byIn=new Map();
 for(const [x,y] of [...rooted,...free]){req(typeof x==="string"&&typeof y==="string"&&y.length===width&&!byIn.has(x)&&!byOut.has(y)&&!g.has(y),"BAD_GRAPH");byOut.set(y,x);byIn.set(x,y);}
 const roots=new Set(rooted.map(a=>a[0])),memo=new Map(),stack=new Set();
 function trace(x){if(memo.has(x))return memo.get(x);req(!stack.has(x),"CYCLE");stack.add(x);const [p,s]=splitAddress(x,width);let label=null;
 if(g.has(p))label=[x];else if(byOut.has(p)){const parent=trace(byOut.get(p));if(parent)label=[...parent,s];}
 stack.delete(x);memo.set(x,label);return label;}
 for(const x of byIn.keys())req(Boolean(trace(x))===roots.has(x),"BANK_CLASS");
 return {prefix:canonical(rooted.map(([x,y])=>[trace(x),y])),free:canonical(free)};
}
function fromPrefix({prefix,free,width,genesis}){
 const g=new Set(genesis),map=new Map(),raw=new Map(),out=new Set(),ordered=prefix.slice().sort((a,b)=>a[0].length-b[0].length);
 for(const [p,y] of ordered){req(Array.isArray(p)&&p.length>0&&p.every(s=>typeof s==="string")&&typeof y==="string"&&y.length===width&&!g.has(y)&&!out.has(y)&&!map.has(key(p)),"PREFIX");
 let x;if(p.length===1){x=p[0];req(g.has(splitAddress(x,width)[0]),"GENESIS");}else{const parent=map.get(key(p.slice(0,-1)));req(parent,"ORPHAN");x=parent.y+p[p.length-1];}
 req(!raw.has(x),"RAW_ALIAS");map.set(key(p),{x,y});raw.set(x,y);out.add(y);}
 for(const [x,y] of free){req(!raw.has(x)&&!out.has(y)&&!g.has(y)&&y.length===width,"FREE");raw.set(x,y);out.add(y);}
 const rooted=canonical([...map.values()].map(({x,y})=>[x,y]));const checked=toPrefix({rooted,free,width,genesis});req(JSON.stringify(checked.prefix)===JSON.stringify(canonical(prefix)),"ROUNDTRIP");return {rooted,free:canonical(free)};
}
function routePrefix({address,prefix,width,genesis}){
 const [p,s]=splitAddress(address,width),g=new Set(genesis);if(g.has(p))return {bank:"prefix",label:[address]};
 const valid=new Map(),candidates=[];
 // Defined on arbitrary finite tables by ignoring orphaned entries, sorting
 // by depth and key, and using a deterministic candidate. On good support unique.
 for(const [label,y] of prefix.slice().sort((a,b)=>a[0].length-b[0].length||key(a[0]).localeCompare(key(b[0])))){
  if(!Array.isArray(label)||!label.length)continue;
  let x;if(label.length===1){x=label[0];if(!g.has(splitAddress(x,width)[0]))continue;}else{const parent=valid.get(key(label.slice(0,-1)));if(!parent)continue;x=parent.y+label.at(-1);}
  valid.set(key(label),{x,y});if(x!==address&&y===p)candidates.push([...label,s]);
 }
 candidates.sort((a,b)=>key(a).localeCompare(key(b)));return candidates.length?{bank:"prefix",label:candidates[0]}:{bank:"free",label:address};
}
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){let y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function ceilSqrt(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function prefixSimulationBudget({slots,hashMass,digestBits=512,fixedGenesisBits=480}){
 for(const v of [slots,hashMass])req(typeof v==="bigint"&&v>=0n,"BUDGET");
 req(hashMass<=slots&&Number.isSafeInteger(digestBits)&&digestBits>=1&&digestBits<=4096&&Number.isSafeInteger(fixedGenesisBits)&&fixedGenesisBits>=0&&fixedGenesisBits<=digestBits,"BITS");
 const M=1n<<BigInt(digestBits),g=1n<<BigInt(digestBits-fixedGenesisBits),scale=1n<<BigInt(2*digestBits+64),sq=scale*scale,T=slots,S1=T*(g+T),S2=T*(g+1n)**2n+2n*(g+1n)*T*(T-1n)+2n*T*(T-1n)*(2n*T-1n)/3n;
 const a=ceilSqrt(ceilDiv(6n*hashMass*S1*sq,M))+ceilDiv(6n*ceilSqrt(hashMass*S2)*scale,M);
 const min=(x,y)=>x<y?x:y;
 return {scale,denominator:sq,oneHybridAmplitude:min(scale,a),routedToPrefixSquared:min(scale,2n*a)**2n,rawToPrefixSquared:min(scale,2n*a)**2n,
 naiveSerialSquared:min(scale,4n*a)**2n,protectedPrefixIntertwiningProved:true,compressedDatabaseAccessRequired:true,
 independentBlackBoxPrefixOracleProved:false,semanticBcsEquivalenceProved:false,pq128Demonstrated:false};
}
export {toPrefix,fromPrefix,routePrefix,prefixSimulationBudget};
