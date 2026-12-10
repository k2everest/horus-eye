// Research only: exact mixed-radix conditional preimages and finite-bit auxiliary coupling.
function req(v,e){if(!v)throw Error(e);}
function geometry(M,p,R){
 req(typeof M==="bigint"&&typeof p==="bigint"&&M>=p&&p>=2n&&Number.isSafeInteger(R)&&R>=1&&R<=16,"INPUT");
 const tau=M%p,L=(M-tau)/p,A=(M**BigInt(R)-tau**BigInt(R))/p;
 const weights=Array.from({length:R},(_,t)=>tau**BigInt(t)*L*M**BigInt(R-1-t));
 req(weights.reduce((s,w)=>s+w,0n)===A,"PARTITION");return {M,p,R,tau,L,A,weights};
}
function decodeRank(g,c,rank){
 req(typeof c==="bigint"&&c>=0n&&c<g.p&&typeof rank==="bigint"&&rank>=0n&&rank<g.A,"RANK");
 let t=0;while(rank>=g.weights[t]){rank-=g.weights[t++];}
 let x=rank;const words=[];
 for(let i=0;i<g.R;i++){
  const radix=i<t?g.tau:i===t?g.L:g.M;
  const d=x%radix;x/=radix;
  words.push(i===t?g.tau+(c+g.p-g.tau%g.p)%g.p+g.p*d:d);
 }
 req(x===0n,"LEFTOVER");return {words,retry:t};
}
function encodeRank(g,c,words){
 req(Array.isArray(words)&&words.length===g.R&&words.every(x=>typeof x==="bigint"&&x>=0n&&x<g.M),"WORDS");
 let t=words.findIndex(x=>x>=g.tau);req(t>=0&&words[t]%g.p===c,"RESIDUE");
 let rank=0n,mul=1n;
 for(let i=0;i<g.R;i++){const radix=i<t?g.tau:i===t?g.L:g.M;
 const d=i===t?(words[i]-g.tau-(c+g.p-g.tau%g.p)%g.p)/g.p:words[i];
 req(d>=0n&&d<radix,"DIGIT");rank+=mul*d;mul*=radix;}
 for(let i=0;i<t;i++)rank+=g.weights[i];return rank;
}
function rankFromSeed(g,seed,seedBits=1024){
 req(Number.isSafeInteger(seedBits)&&seedBits>=1&&seedBits<=4096,"BITS");const U=1n<<BigInt(seedBits);
 req(U>=g.A&&typeof seed==="bigint"&&seed>=0n&&seed<U,"SEED");
 const threshold=U%g.A;return {rank:seed<threshold?0n:seed%g.A,usedFallback:seed<threshold,threshold};
}
function fieldBlocks(c,seed,tails){
 const g=geometry(1n<<128n,2013265921n,4);req(Array.isArray(tails)&&tails.length===4&&tails.every(x=>typeof x==="bigint"&&x>=0n&&x<1n<<384n),"TAILS");
 const {rank,usedFallback}=rankFromSeed(g,seed),d=decodeRank(g,c,rank);
 return {blocks:d.words.map((x,i)=>(x<<384n)|tails[i]),retry:d.retry,usedFallback};
}
function bitBlock(c,aux,bits){
 req(Number.isSafeInteger(bits)&&bits>=0&&bits<=30&&typeof c==="bigint"&&c>=0n&&c<(1n<<BigInt(bits))&&typeof aux==="bigint"&&aux>=0n&&aux<(1n<<BigInt(512-bits)),"BITS");
 const low=aux&((1n<<480n)-1n),high=aux>>480n;
 return (high<<BigInt(480+bits))|(c<<480n)|low;
}
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){let y=(x+n/x)>>1n;if(y>=x)return x;x=y;}}
function ceilDiv(a,b){return (a+b-1n)/b;}
function ceilSqrt(n){const x=isqrt(n);return x*x===n?x:x+1n;}
function conditionalBudget({rawSlots,otherCalls=0n,seedBits=1024}){
 req(typeof rawSlots==="bigint"&&rawSlots>=0n&&typeof otherCalls==="bigint"&&otherCalls>=0n&&Number.isSafeInteger(seedBits)&&seedBits>=512&&seedBits<=4096,"INPUT");
 const g=geometry(1n<<128n,2013265921n,4),U=1n<<BigInt(seedBits),delta=U%g.A;
 const scale=1n<<4096n,sq=scale*scale;
 const n=4n*rawSlots*rawSlots*delta;
 const v=n>=U?sq:ceilDiv(n*sq,U);
 return {rankCardinality:g.A,rankSeedFailureNumerator:delta,rankSeedFailureDenominator:U,amplitudeNumerator:ceilSqrt(v),amplitudeDenominator:scale,squaredNumerator:v,squaredDenominator:sq,
 challengeCalls:2n*rawSlots,auxiliaryCalls:2n*rawSlots,totalCallsCeiling:4n*rawSlots+otherCalls,auxiliaryWordBits:BigInt(seedBits+1536),exactMixedRadixDistribution:true,finiteBitAuxiliaryApproximationProved:true,
 auxiliaryOracleEliminationProved:false,semanticBcsEquivalenceProved:false,pq128Demonstrated:false};
}
export {geometry,decodeRank,encodeRank,rankFromSeed,fieldBlocks,bitBlock,conditionalBudget};
