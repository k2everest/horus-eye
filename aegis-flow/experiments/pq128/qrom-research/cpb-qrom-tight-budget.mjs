// Conditional tighter ideal-QROM bound; no concrete hash certification.
export function tightRational(q,d,m=1n){
 if(typeof q!=='bigint'||q<4n||!Number.isInteger(d)||d<1||d>55||typeof m!=='bigint'||m<1n)throw Error('INVALID_TIGHT_BUDGET');
 // Unruh revised eprint 2015/361 Eq (14), with 16*pi^2/3 < 53.
 // Embed all tagged inputs injectively in a finite common domain
 // of size at least 2^1024, including every possible node input.
 const a=(q+2n)**3n+(2n*q)**3n,b=q**3n+a;
 return {numerator:106n*BigInt(d)*m*(a+(b<<512n)),denominator:1n<<1024n};
}

export function exactThreshold(overhead,d,target,m=1n){
 if(typeof overhead!=='bigint'||overhead<0n||!Number.isInteger(target)||target<1||target>512)throw Error('INVALID_THRESHOLD');
 const good=q=>{const r=tightRational(q+overhead<4n?4n:q+overhead,d,m);return (r.numerator<<BigInt(target))<=r.denominator;};
 if(!good(0n))return null;
 let lo=0n,hi=1n<<172n;
 while(hi-lo>1n){const mid=(hi+lo)>>1n;if(good(mid))lo=mid;else hi=mid;}
 return lo;
}

export function log2Int(n){
 if(n<=0n)throw Error('INVALID_LOG');
 const len=n.toString(2).length,k=Math.max(0,len-53);
 return Math.log2(Number(n>>BigInt(k)))+k;
}

export function batchedBudget(g,adversaryQueries,target=128,m=1n){
 if(typeof adversaryQueries!=='bigint'||adversaryQueries<0n||!g||typeof g.callsPerExtractor!=='bigint'||g.callsPerExtractor<0n)throw Error('INVALID_INPUT');
 const overhead=4n*g.callsPerExtractor+4n,q=adversaryQueries+overhead<4n?4n:adversaryQueries+overhead;
 const r=tightRational(q,g.pathHashes,m),threshold=exactThreshold(overhead,g.pathHashes,target,m);
 const oldQ=adversaryQueries+g.reductionOverhead<4n?4n:adversaryQueries+g.reductionOverhead;
 const oldN=2502n*BigInt(g.pathHashes)*m*oldQ**3n;
 const oldBits=Math.max(0,512-log2Int(oldN)),bits=Math.max(0,1024-log2Int(r.numerator));
 // Strict gate only on exact integers; logs only for reporting.
 return {...r,overhead,totalQueries:q,oldOverhead:g.reductionOverhead,advantageBits:bits,oldAdvantageBits:oldBits,
  improvementBits:bits-oldBits,target,threshold,thresholdLog2:threshold!==null&&threshold>0n?log2Int(threshold):null,
  passesIdealNumericScreen:(r.numerator<<BigInt(target))<=r.denominator,
  batchedReductionConditional:true,depthLossEliminated:false,concreteSha512CollapsingProved:false,pq128Demonstrated:false};
}
