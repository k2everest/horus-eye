// Exact digit-randomness hiding/correctness sizing plus explicitly heuristic GSA screen.
function req(v,e){if(!v)throw Error(e);}
function ceil(a,b){return (a+b-1n)/b;}
function digitProfile({n=2048n,l=2720n,k=24n,b=1n,B=32n,h=200n,A=1n<<32n}={}){
 for(let v of [n,l,k,b,B,h,A])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(n>0n&&l>0n&&k>=2n&&k<=40n&&b>=1n&&b<=k&&B>0n&&h>0n&&h<=4096n,"SHAPE");
 const D=n+l,q=1n<<k,R=1n<<b;
 // E chi² <= sum_{j=1}^{b-1}2^{-j(m-D)} + 2^{kD-bm}.
 // Each of first b-1 terms <=2^{-(m-D)}; allocate half to sum
 // and half to diagonal. For b=1 no off-diagonal correction.
 const slack=2n*h+(b===1n?0n:1n);
 const logb=BigInt((b-1n).toString(2).length);
 const m0=ceil(k*D+slack,b),m1=b===1n?0n:D+slack+logb;
 const m=m0>m1?m0:m1;
 const noise=m*(R-1n)*B; // nonnegative digits, adversarial choice
 return {n,l,k,b,B,h,m,q,noise,correct:4n*noise<q,keyBits:m*D*k,ctBits:D*k,randomBits:m*b,terms:m*D,
  pairHidingBoundBits:h,lifetimeHidingBoundBits:h-BigInt((A-1n).toString(2).length),concreteHardnessCertified:false,pq128Demonstrated:false};
}
function grid(){let arr=[];for(let k=20n;k<=32n;k++)for(let b=1n;b<=12n;b++)for(let B of [8n,16n,32n,64n,128n,256n]){let x=digitProfile({k,b,B});if(x.correct)arr.push(x);}return arr.sort((a,b)=>a.keyBits<b.keyBits?-1:a.keyBits>b.keyBits?1:0);}
function dualScreen({n,q,B,m}){
 // GSA heuristic: dual lattice of dimension d and det q^n, conditional full row rank mod q.
 // Gaussian approximation to first BKZ vector length delta^d q^(n/d).
 // A fixed vector of norm <=q/(2*pi*sigma) has approximate Fourier bias exp(-1/2)
 // if all centered entries small; no claim BKZ achieves it or of attack runtime.
 const N=Number(n),Q=Number(q),M=Number(m),sigma=Math.sqrt(Number(B)/2),target=Math.log2(Q/(2*Math.PI*sigma));
 let best=null;
 for(let beta=40;beta<=Math.min(M,4096);beta++){
  const deltaLog=(Math.log2(beta/(2*Math.PI*Math.E))+Math.log2(Math.PI*beta)/beta)/(2*(beta-1));
  const d=Math.max(N+1,beta,Math.min(M,Math.round(Math.sqrt(N*Math.log2(Q)/deltaLog))));
  const pred=d*deltaLog+N*Math.log2(Q)/d;
  if(pred<=target){best={beta,d,rootHermiteLog2:deltaLog,predictedLog2Norm:pred,targetLog2Norm:target,coreSvpQuantumExponent:.265*beta,coreSvpClassicalExponent:.292*beta};break;}
 }
 return {heuristicOnly:true,notAttackLowerBound:true,fullEstimatorExecuted:false,best};
}
function negacyclic(a,b,q){let d=a.length,r=Array(d).fill(0);for(let i=0;i<d;i++)for(let j=0;j<d;j++){let k=i+j;r[k%d]=(r[k%d]+(k<d?1:-1)*a[i]*b[j]+q*q)%q;}return r;}
export {digitProfile,grid,dualScreen,negacyclic};
