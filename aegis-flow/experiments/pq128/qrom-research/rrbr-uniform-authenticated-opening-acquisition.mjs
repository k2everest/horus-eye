function req(v,e){if(!v)throw Error(e);}
function ceil(a,b){return (a+b-1n)/b;}
function lg(x){req(x>0n,"POS");return x===1n?0n:BigInt((x-1n).toString(2).length);}
function coverage({N=1n<<26n,m=37748737n,k=768n,pBits=162n,failureBits=162n}={}){
 for(const x of [N,m,k,pBits,failureBits])req(typeof x==="bigint"&&x>=0n,"INPUT");
 req(m>1n&&m<=N&&k>0n&&k<=4096n&&pBits<=4096n&&failureBits<=4096n,"GEOMETRY");
 const num=(m-1n)**k*(1n<<pBits),den=N**k;
 // floor(log2(den/num)), exact even around powers of two
 let rate=BigInt(den.toString(2).length-num.toString(2).length);
 if(rate<0n||num>den)return {positiveRate:false,batches:null};
 if((num<<rate)>den)rate--;
 if(rate<=0n)return {positiveRate:false,batches:null};
 // at most 2^N subsets of size m-1, no independence assumption
 const batches=ceil(N+failureBits,rate);
 return {positiveRate:true,rate,batches,queryPositions:batches*k,coverageExponent:batches*rate-N,
   conditionalOnRestoredUniformProposal:true,acquisitionProved:false,pq128Demonstrated:false};
}
function attempts({batches,pBits,failureBits}){
 for(const v of [batches,pBits,failureBits])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(batches>0n&&pBits<=4096n&&failureBits<=4096n,"SHAPE");
 // T p >= 8(B+f), multiplicative Chernoff lower tail exp(-mu/8)
 const trials=8n*(batches+failureBits)*(1n<<pBits);
 return {trials,log2TrialCeiling:lg(trials),conditional:true};
}
function cutoff({attempts=1n<<32n,pBits=162n}){req(attempts>=0n&&pBits>=0n&&pBits<=4096n,"INPUT");return {numerator:attempts,denominator:1n<<pBits};}
function makeCollector(cap,N,maxRows,maxBatches,verify){
 req(typeof cap==="string"&&Number.isSafeInteger(N)&&N>0&&Number.isSafeInteger(maxRows)&&maxRows<=N&&maxRows>0&&Number.isSafeInteger(maxBatches)&&maxBatches>0&&typeof verify==="function","SHAPE");
 const data=new Map();let batches=0;
 return {add(batch){
   req(batches<maxBatches&&batch.cap===cap&&Array.isArray(batch.rows)&&batch.rows.length>0,"CAP_OR_LIMIT");
   let next=new Map(data);
   for(const [i,a,b] of batch.rows){req(Number.isSafeInteger(i)&&i>=0&&i<N&&[a,b].every(x=>Number.isSafeInteger(x)&&x>=0&&x<2013265921),"ROW");let old=next.get(i);req(!old||old[0]===a&&old[1]===b,"CONFLICT");next.set(i,[a,b]);}
   req(next.size<=maxRows,"ROW_LIMIT");req(verify(batch)===true,"AUTHENTICATION");
   for(const [i,v] of next)data.set(i,v);batches++;
 },size(){return data.size;},batches(){return batches;},rows(){return [...data].sort((a,b)=>a[0]-b[0]).map(([i,v])=>[i,...v]);}};
}
export {coverage,attempts,cutoff,makeCollector};
