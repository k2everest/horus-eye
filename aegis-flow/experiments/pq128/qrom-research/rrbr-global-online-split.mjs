// Shared-database Split reference and exact conservative online metric budgets.
export function ceilSqrt(n){
 if(n<0n)throw Error("SQRT");if(n<2n)return n;
 let lo=0n,hi=1n<<BigInt(Math.ceil(n.toString(2).length/2)+1);
 while(hi-lo>1n){const m=(lo+hi)>>1n;if(m*m>=n)hi=m;else lo=m;}return hi;
}

export function fixedScheduleBudget({q,R,digestBits=512,targetBits=128}){
 if(typeof q!=="bigint"||q<0n||typeof R!=="bigint"||R<0n||!Number.isInteger(digestBits)||digestBits<1||digestBits>4096||!Number.isInteger(targetBits)||targetBits<1||targetBits>4096)throw Error("BUDGET");
 const N=1n<<BigInt(digestBits);
 // Norm sum <= sqrt(18 q sum m/N) + 6 sum m/N;
 // alternate integral bounds sum sqrt(18m/N).
 const S=q*(R+q-1n);
 const a=ceilSqrt(18n*q*S*N),b=q?ceilSqrt(2n*(R+2n*q)**3n*N):0n;
 const normNum=(a<b?a:b)+6n*S;
 const den=N*N,num=normNum*normNum;
 const log=x=>{if(x===0n)return -Infinity;const k=Math.max(0,x.toString(2).length-53);return Math.log2(Number(x>>BigInt(k)))+k;};
 return {numerator:num>den?den:num,denominator:den,bits:Math.max(0,log(den)-log(num)),screenPassed:(num<<BigInt(targetBits))<=den,
 metric:"squared_difference_of_event_square_roots",fixedHashSchedule:true,uniformActiveRootBoundAssumed:true,fullBcsCompositionProved:false,pq128Demonstrated:false};
}

export function superpositionBudget({t,w,rootsPerKey,digestBits=512,targetBits=128}){
 if(typeof t!=="bigint"||t<0n||typeof w!=="bigint"||w<0n||w>t||typeof rootsPerKey!=="bigint"||rootsPerKey<0n||!Number.isInteger(digestBits)||digestBits<1||digestBits>4096||!Number.isInteger(targetBits)||targetBits<1||targetBits>4096)throw Error("BUDGET");
 const N=1n<<BigInt(digestBits),a=rootsPerKey+2n;
 // At slot j, m_j <= a*j (active keys and database entries <=j).
 // Total hash query mass <= w. Cauchy-Schwarz separately on the
 // sqrt and linear terms, counting Record and Extract slots in t.
 const S=a*t*(t-1n)/2n,S2=a*a*t*(t-1n)*(2n*t-1n)/6n;
 const normNum=ceilSqrt(18n*w*S*N)+6n*ceilSqrt(w*S2);
 const den=N*N,num=normNum*normNum;
 const log=x=>{if(x===0n)return -Infinity;const k=Math.max(0,x.toString(2).length-53);return Math.log2(Number(x>>BigInt(k)))+k;};
 return {numerator:num>den?den:num,denominator:den,bits:Math.max(0,log(den)-log(num)),screenPassed:(num<<BigInt(targetBits))<=den,
 metric:"squared_difference_of_event_square_roots",allSlots:t,totalHashMass:w,rootsPerKey,fullBcsCompositionProved:false,pq128Demonstrated:false};
}

export function swapBits(v,a,b){
 return ((v>>a)&1)===((v>>b)&1)?v:v^((1<<a)|(1<<b));
}

export function split(v,labels){
 for(let k=0;k<labels.length;k++)v=swapBits(v,4*k,4*k+1+labels[k]);return v;
}

export function record(v,key,label,bit){
 // A reversible CNOT from accessible bit to selected record.
 return bit?v^(1<<(4*key+(label===null?0:1+label))):v;
}

export function splitChecks(){
 const labels=Array.from({length:9},(_,i)=>[i%3,Math.floor(i/3)]);
 let conjugations=0,cubes=0,involutions=0;
 for(let v=0;v<256;v++)for(const a of labels){
  if(split(split(v,a),a)!==v)throw Error("INVOLUTION");involutions++;
  for(let key=0;key<2;key++)for(let bit=0;bit<2;bit++){
   if(split(record(split(v,a),key,null,bit),a)!==record(v,key,a[key],bit))throw Error("RECORD_CONJUGATION");
   conjugations++;
  }
  for(const b of labels){
   let y=v;for(let k=0;k<3;k++)y=split(split(y,a),b);
   if(y!==v)throw Error("ORDER_THREE");cubes++;
  }
 }
 // Exact scaled FVF matrix entries, N square power of two.
 // Check all basis transitions, including bottom and nontrivial Fourier
 // characters. Test the support of the commutator, not its spectral norm.
 let entries=0,nonzero=0;
 for(const N of [4,16])for(let k=1;k<N;k++){
  const sign=y=>{let n=k&y,s=1;while(n){s=-s;n&=n-1;}return s;};
  for(const m of [1,2,N/2]){
   const ls=Array.from({length:N+1},(_,i)=>i<m?[1+i%2,2]:[0,0]);
   for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){
    const coeff=i===N&&j===N?0:i===N?Math.sqrt(N)*sign(j):j===N?Math.sqrt(N)*sign(i):
      (i===j?N*sign(i):0)+1-sign(i)-sign(j);
    for(const v of [0,1,2,3,7,15,42,85,128,255]){
     const lhs=split(v,ls[i]),rhs=split(v,ls[j]);
     if(coeff&&lhs!==rhs){nonzero++;if(i>=m&&j>=m||i===j)throw Error("COMMUTATOR_SUPPORT");}
     entries++;
    }
   }
  }
 }
 return {involutions,conjugations,cubes,entries,nonzero};
}
