// Native read-label structural screen and gap-free relative factorization budget.
function req(v,e){if(!v)throw Error(e);}
function partitionDefect(A,labels){const n=labels.length;req(n>0&&A.length===n&&A.every((row,i)=>row.length===n&&row.every((v,j)=>Number.isFinite(v)&&Math.abs(v-A[j][i])<1e-12)),"MATRIX");
 // Gram of ((I⊗A)V-VA); label is a classical output basis index.
 return Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>A.reduce((s,row,k)=>s+row[i]*row[j]*((labels[i]===labels[j]?1:0)-(labels[i]===labels[k]?1:0)-(labels[k]===labels[j]?1:0)+1),0)));
}
function uniformRead(labels){req(labels.length>0,"EMPTY");const n=labels.length,counts=new Map();for(const x of labels)counts.set(x,(counts.get(x)??0)+1);
 const n2=BigInt(n)**2n,retained=[...counts.values()].reduce((s,c)=>s+BigInt(c)**2n,0n);
 return {retainedNumerator:retained,denominator:n2,leakageNumerator:n2-retained,allDistinct:counts.size===n};
}
function relativeBudget({attempts=1n<<32n,reads=141283n,thresholdBits=164n,factorNormBits=0n,residualBits=null,targetBits=130n}={}){
 for(let v of [attempts,reads,thresholdBits,factorNormBits,targetBits])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(attempts>0n&&attempts<=1n<<32n&&reads>0n&&thresholdBits<=4096n&&factorNormBits<=4096n&&targetBits<=4096n,"PROFILE");
 if(residualBits!==null)req(typeof residualBits==="bigint"&&residualBits>=0n&&residualBits<=4096n,"RESIDUAL");
 // Whole schedule assumed to factor through original PC. Use (x+y)^2 <=2x²+2y².
 // threshold a, norm K=2^factorNormBits, absolute amplitude residual <=2^-residualBits.
 const scale=1n<<(thresholdBits+2n*(residualBits??0n));
 const baseline=2n*attempts*(1n<<(2n*(factorNormBits+(residualBits??0n))));
 const error=residualBits===null?0n:2n*attempts*(1n<<thresholdBits);
 return {attempts,reads,thresholdBits,factorNormBits,residualBits,upperNumerator:residualBits===null?null:baseline+error,upperDenominator:residualBits===null?null:scale,
 conditionalPass:residualBits!==null&&((baseline+error)<<targetBits)<=scale,
 factorizationScope:"whole_read_schedule",nativeFactorizationProved:false,pq128Demonstrated:false};
}
export {partitionDefect,uniformRead,relativeBudget};
