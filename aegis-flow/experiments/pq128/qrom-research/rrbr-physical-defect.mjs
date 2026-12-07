import {amplitudeBudget,ceilSqrt} from './rrbr-amplitude-weighted-online.mjs';
// Research-only plain Record reference and global defect bounds.
export function physicalDefectBudget({hashCalls,extractCalls,rootsPerExtract,digestBits=512}){
 if([hashCalls,extractCalls,rootsPerExtract].some(x=>typeof x!=="bigint"||x<0n)||!Number.isInteger(digestBits)||digestBits<1||digestBits>4096)throw Error("DEFECT");
 const N=1n<<BigInt(digestBits),h=hashCalls,e=extractCalls,a=rootsPerExtract;
 const num=4n*e*e*h*(a+2n*h);
 return {numerator:num>N?N:num,denominator:N,nontrivial:num<N,physicalDefectOnly:true,pq128Demonstrated:false};
}

export function plainBudget({t,a,hashUpper=t,recordUpper=t,digestBits=512},oldBudget,ceilSqrt){
 const N=1n<<BigInt(digestBits);
 const b=oldBudget({t,a,hashUpper,recordUpper,digestBits});
 const H=hashUpper,J=t? t-1n:0n;
 const weighted=ceilSqrt(12n*t*b.firstMoment*N)+6n*ceilSqrt(t*b.secondMoment);
 const old=ceilSqrt(12n*H*a*t*J/2n*N)+6n*ceilSqrt(H*a*a*t*J*(2n*t-1n)/6n);
 const norm=weighted<old?weighted:old,num=norm*norm,den=N*N;
 const log=x=>{if(!x)return -Infinity;const k=Math.max(0,x.toString(2).length-53);return Math.log2(Number(x>>BigInt(k)))+k;};
 return {numerator:num>den?den:num,denominator:den,bits:Math.max(0,log(den)-log(num)),screenPassed:(num<<128n)<=den,plainReferenceOnly:true,pq128Demonstrated:false};
}

export function testPhysical(){
 // One active record group: slot 0 plain, slot 1 bottom label,
 // slots 2,3 exceptional labels. W=S_bottom S_y maps plain
 // to a nonplain slot whenever the labels differ.
 let seed=87,tests=0,physicalTests=0,concentrated=0,maxRatio=0;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296-.5;};
 const norm=v=>Math.sqrt(v.flat().reduce((s,x)=>s+x*x,0));
 const swap=(r,i,j)=>{const t=r[i];r[i]=r[j];r[j]=t;};
 for(const N of [4,8,16,32])for(let tr=0;tr<256;tr++){
   const k=1+tr%(N-1),chi=y=>{let x=k&y,c=1;while(x){c=-c;x&=x-1;}return c;};
   const m=1+tr%(N-1),E=new Set(Array.from({length:m},(_,i)=>(i*3+tr)%N));
   const p=Array.from({length:N+1},()=>[rand(),0,0,0]);
   if(tr%4===0){for(let y=0;y<=N;y++)p[y][0]=y===tr%N?1:0;concentrated++;}
   if(tr%2===0){const avg=p.slice(0,N).reduce((s,x)=>s+x[0],0)/N;for(let y=0;y<N;y++)p[y][0]-=avg;physicalTests++;}
   const n=norm(p);p.forEach(r=>r[0]/=n);
   const W=v=>v.map((r,i)=>{r=r.slice();if(E.has(i)){swap(r,0,2+i%2);swap(r,0,1);}return r;});
   const Q=v=>Array.from({length:N+1},(_,i)=>Array.from({length:4},(_,j)=>{
     let s=0;for(let y=0;y<=N;y++){
       const q=i===N&&y===N?0:i===N?chi(y)/Math.sqrt(N):y===N?chi(i)/Math.sqrt(N):
         (i===y?chi(i):0)+(1-chi(i)-chi(y))/N;
       s+=q*v[y][j];
     }return s;
   }));
   const e=p.slice(0,N).reduce((s,r)=>s+r[0],0)/Math.sqrt(N),
     c=p.slice(0,N).reduce((s,r,i)=>s+chi(i)*r[0],0)/Math.sqrt(N),b=p[N][0];
   const ell=(e-c)**2+(b-e)**2,z=p.reduce((s,r,i)=>s+(E.has(i)?r[0]**2:0),0),u=m/N;
   const wp=W(Q(p)),qw=Q(W(p)),actual=norm(wp.map((r,i)=>r.map((x,j)=>x-qw[i][j])));
   const generic=Math.sqrt(12*u)+6*u;
   const refined=Math.hypot(Math.sqrt(4*u*ell)+3*Math.sqrt(2)*u*Math.sqrt(z),Math.sqrt(12*u*z));
   const bound=Math.min(2,generic,refined);
   if(actual>bound+1e-10)throw Error("PLAIN_BOUND");
   if(bound>0)maxRatio=Math.max(maxRatio,actual/bound);
   tests++;
 }
 // Known digest after an ordinary classical hash measurement:
 // F|y> = |y> - |e>/sqrt(N) + |bottom>/sqrt(N).
 // Recording y as a cap makes exceptional mass almost one.
 const concentration=[4,16,256,65536].map(N=>({N,z:(1-1/N)**2,physicalDefect:0}));
 // A controlled extraction can create uniform leakage; enumerate
 // physical real vectors and copy/XOR phase patterns on 1 coordinate.
 let leakageChecks=0;
 for(const N of [4,8,16,32])for(let m=1;m<N;m++)for(let tr=0;tr<32;tr++){
   const v=Array.from({length:N},rand),avg=v.reduce((s,x)=>s+x,0)/N;
   for(let i=0;i<N;i++)v[i]-=avg;
   const z=v.slice(0,m).reduce((s,x)=>s+x*x,0);
   // Fourier target eigenstate: phase flip on the exceptional subset.
   const defect=(v.reduce((s,x,i)=>s+(i<m?-x:x),0)/Math.sqrt(N))**2;
   if(defect>4*m*z/N+1e-12)throw Error("LEAKAGE");
   leakageChecks++;
 }
 return {tests,physicalTests,concentrated,maxRatio,leakageChecks,concentration};
}
export const budget=args=>plainBudget(args,amplitudeBudget,ceilSqrt);
