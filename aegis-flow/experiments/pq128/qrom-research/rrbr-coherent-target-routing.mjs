// Research only: coherent routing of an ideal compressed FS oracle.
function req(v,e){if(!v)throw Error(e);}
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){let y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function ceilSqrt(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function routingBudget({slots,hashMass,digestBits=512,fixedGenesisBits=480}){
 for(const v of [slots,hashMass])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(hashMass<=slots&&Number.isSafeInteger(digestBits)&&digestBits>=1&&digestBits<=4096&&Number.isSafeInteger(fixedGenesisBits)&&fixedGenesisBits>=0&&fixedGenesisBits<=digestBits,"INPUT");
 const M=1n<<BigInt(digestBits),g=1n<<BigInt(digestBits-fixedGenesisBits),scale=1n<<BigInt(2*digestBits+64),sq=scale*scale;
 // m_j <= g+2j+1, j=0..T-1. Both hybrids are charged.
 const T=slots,S1=T*(g+T),S2=T*(g+1n)**2n+2n*(g+1n)*T*(T-1n)+2n*T*(T-1n)*(2n*T-1n)/3n;
 const a=ceilSqrt(ceilDiv(6n*hashMass*S1*sq,M))+ceilDiv(6n*ceilSqrt(hashMass*S2)*scale,M);
 const min=(x,y)=>x<y?x:y,eta=min(scale,2n*a);
 return {slots:T,hashMass,genesisSetSize:g,amplitudeNumerator:eta,amplitudeDenominator:scale,squaredNumerator:eta*eta,squaredDenominator:sq,
  coherentTwoBankRoutingProvedInIdealModel:true,unrestrictedTargetSelectionProved:false,independentPrefixOracleProved:false,nativeBcsEquivalenceProved:false,pq128Demonstrated:false};
}
function graphGood(D,prefix,G){
 const inv=new Map();for(let x=0;x<D.length;x++)if(D[x]!==-1){if(G.has(D[x])||inv.has(D[x]))return false;inv.set(D[x],x);}
 for(let x=0;x<D.length;x++)if(D[x]!==-1){let u=x;const seen=new Set();while(u!==undefined){if(seen.has(u))return false;seen.add(u);u=inv.get(prefix[u]);}}
 return true;
}
function rooted(x,D,prefix,G){
 const seen=new Set(),inv=new Map();
 for(let i=0;i<D.length;i++)if(i!==x&&D[i]!==-1){req(!inv.has(D[i]),"COLLISION");inv.set(D[i],i);}
 let u=x;while(u!==undefined){if(seen.has(u))return false;seen.add(u);if(G.has(prefix[u]))return true;u=inv.get(prefix[u]);}return false;
}
function encode(D,prefix,G){
 req(graphGood(D,prefix,G),"BAD_GRAPH");
 const R=D.map((y,x)=>y!==-1&&rooted(x,D,prefix,G)?y:-1),F=D.map((y,x)=>y!==-1&&!rooted(x,D,prefix,G)?y:-1);
 return {R,F};
}
function route(x,R,prefix,G){return G.has(prefix[x])||R.some((y,i)=>i!==x&&y!==-1&&y===prefix[x])?"R":"F";}
function exceptional(x,D,prefix,G){
 const E=new Set(G);if(prefix[x]!==-1)E.add(prefix[x]);
 for(let i=0;i<D.length;i++)if(i!==x&&D[i]!==-1){E.add(D[i]);if(prefix[i]!==-1)E.add(prefix[i]);}
 return E;
}
function allowed(y,z,E){return y===z||(!E.has(y)&&!E.has(z));}
export {routingBudget,graphGood,rooted,encode,route,exceptional,allowed};
