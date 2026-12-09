// Research-only amplitude-weighted shared-oracle Split budget.
export function ceilSqrt(n){
 if(n<0n)throw Error("SQRT");if(n<2n)return n;
 let lo=0n,hi=1n<<BigInt(Math.ceil(n.toString(2).length/2)+1);
 while(hi-lo>1n){const m=(hi+lo)>>1n;if(m*m>=n)hi=m;else lo=m;}return hi;
}

export function sumJ(lo,hi){return hi<lo?0n:(lo+hi)*(hi-lo+1n)/2n;}

export function sumJ2(lo,hi){
 const f=n=>n<0n?0n:n*(n+1n)*(2n*n+1n)/6n;
 return hi<lo?0n:f(hi)-f(lo-1n);
}

export function ceilDiv(a,b){if(a<0n||b<=0n)throw Error("DIV");return (a+b-1n)/b;}

export function dualWeights(bins=64,den=1024){
 if(!Number.isInteger(bins)||bins<1||bins>1024||!Number.isSafeInteger(den)||den<1)throw Error("WEIGHTS");
 return Array.from({length:bins},(_,i)=>BigInt(Math.max(0,Math.min(den,Math.round(den*(1+Math.log((i+.5)/bins)))))));
}

export function dualMoment({t,a,weights=dualWeights(),den=1024n}){
 if(typeof t!=="bigint"||t<0n||typeof a!=="bigint"||a<2n||typeof den!=="bigint"||den<1n||
 !weights.length||weights.some(x=>typeof x!=="bigint"||x<0n||x>den))throw Error("DUAL");
 const B=BigInt(weights.length),c=a-2n;
 let suffix=0n,total=0n;
 for(let i=weights.length-1;i>=0;i--){
   const lo=ceilDiv(BigInt(i)*t,B),hi=ceilDiv(BigInt(i+1)*t,B)-1n,l=weights[i];
   if(hi<lo)continue;
   // R coefficient: c*(suffix+l*(hi-j)); H: (a*den-c*l)*j.
   const cut=ceilDiv(c*(suffix+l*hi),a*den);
   const endR=hi<cut-1n?hi:cut-1n;
   if(endR>=lo)total+=c*((suffix+l*hi)*(endR-lo+1n)-l*sumJ(lo,endR));
   const startH=lo>cut?lo:cut;
   if(startH<=hi)total+=(a*den-c*l)*sumJ(startH,hi);
   suffix+=l*(hi-lo+1n);
 }
 return {numerator:total,denominator:den,upper:ceilDiv(total,den)};
}

export function amplitudeBudget({t,a,hashUpper=t,recordUpper=t,digestBits=512}){
 if([t,a,hashUpper,recordUpper].some(v=>typeof v!=="bigint"||v<0n)||a<2n||hashUpper>t||recordUpper>t||
 !Number.isInteger(digestBits)||digestBits<1||digestBits>4096)throw Error("BUDGET");
 const N=1n<<BigInt(digestBits);
 if(t===0n||hashUpper===0n||recordUpper===0n)return {numerator:0n,denominator:N*N,bits:Infinity,screenPassed:true,firstMoment:0n,secondMoment:0n,pq128Demonstrated:false};
 const R=recordUpper,H=hashUpper,J=t-1n;
 const dual=dualMoment({t,a});
 const hMoment=H*(2n*t-H-1n)/2n;
 const rMoment=sumJ(0n,R-1n)+R*(t-R);
 // With A empty Split is identity. m <= (a+2j) A.
 const rOnly=a*rMoment+2n*(sumJ2(0n,R-1n)+R*sumJ(R,J));
 const candidates=[dual.upper,a*hMoment,2n*hMoment+(a-2n)*rMoment,rOnly];
 const B1=candidates.reduce((x,y)=>x<y?x:y);
 const B2=a*J*B1;
 // Pointwise amplitude bound; Cauchy across t slots. Also preserve
 // prior conditional-hash-mass bound to never worsen the estimate.
 const weighted=ceilSqrt(18n*t*B1*N)+6n*ceilSqrt(t*B2);
 const old=ceilSqrt(18n*H*a*t*J/2n*N)+6n*ceilSqrt(H*a*a*t*J*(2n*t-1n)/6n);
 // Multiplications above divide only integer sums (t*J even and
 // t*J*(2t-1) divisible by 6), hence no downward rounding.
 const norm=weighted<old?weighted:old,num=norm*norm,den=N*N;
 const log=x=>{if(!x)return -Infinity;const k=Math.max(0,x.toString(2).length-53);return Math.log2(Number(x>>BigInt(k)))+k;};
 return {numerator:num<den?num:den,denominator:den,bits:Math.max(0,log(den)-log(num)),screenPassed:(num<<128n)<=den,
 firstMoment:B1,secondMoment:B2,dualNumerator:dual.numerator,dualDenominator:dual.denominator,recordUpper:R,hashUpper:H,physicalImprovementAssumed:false,pq128Demonstrated:false};
}

export function fixedSchedule({h,r,a,digestBits=512}){
 if([h,r,a].some(v=>typeof v!=="bigint"||v<0n)||a<2n||!Number.isInteger(digestBits)||digestBits<1||digestBits>4096)throw Error("FIXED");
 const N=1n<<BigInt(digestBits);
 if(!h||!r)return {numerator:0n,denominator:N*N,bits:Infinity,pq128Demonstrated:false};
 const R=a*r,S=h*(R+h-1n);
 const integral=ceilSqrt(2n*(R+2n*h)**3n*N); // dropping lower endpoint
 const cs=ceilSqrt(18n*h*S*N);
 const norm=(cs<integral?cs:integral)+6n*S;
 const log=x=>{if(!x)return -Infinity;const k=Math.max(0,x.toString(2).length-53);return Math.log2(Number(x>>BigInt(k)))+k;};
 return {numerator:norm*norm>N*N?N*N:norm*norm,denominator:N*N,bits:Math.max(0,log(N*N)-log(norm*norm)),pq128Demonstrated:false};
}

export function checkDual(){
 // Exhaust all classical interface schedules on small t; also test
 // fractional masses and arbitrary allowed joint correlations via a
 // grid of feasible x_j = min(Rpast,j h_j). This is stronger than
 // independent-product tests, but not an enumeration of quantum states.
 let schedules=0,fractional=0,dualExact=0;
 for(let t=1;t<=8;t++){
   for(const a of [2n,8n,224n]){
     const den=1024n,weights=dualWeights(),D=dualMoment({t:BigInt(t),a,weights,den});
     const l=Array.from({length:t},(_,j)=>weights[Math.floor(j*weights.length/t)]);
     let exact=0n;for(let j=0;j<t;j++){
       const H=(a*den-(a-2n)*l[j])*BigInt(j);
       const R=(a-2n)*l.slice(j+1).reduce((s,x)=>s+x,0n);
       exact+=H>R?H:R;
     }
     if(exact!==D.numerator)throw Error("DUAL_BLOCK");dualExact++;
     for(let mask=0;mask<2**t;mask++){
       let R=0n,H=0n,M=0n;
       for(let j=0;j<t;j++){
         if(mask&(1<<j))R++;
         else{if(R)M+=a*R+2n*H;H++;}
       }
       const b=amplitudeBudget({t:BigInt(t),a,hashUpper:H,recordUpper:R,digestBits:16});
       if(M>b.firstMoment||M*den>D.numerator)throw Error("CLASSICAL_BOUND");schedules++;
     }
   }
 }
 for(let t=1;t<=6;t++){
   const a=8n,D=dualMoment({t:BigInt(t),a}),den=4n;
   // r in {0,1/4,1/2,3/4,1}, h=1-r. Scaled joint mass
   // x=min(Rpast,j*h), permitting arbitrary correlation.
   for(let code=0;code<5**t;code++){
     let R=0n,H=0n,M=0n,n=code;
     for(let j=0;j<t;j++){
       const r=BigInt(n%5);n=Math.floor(n/5);const h=den-r,jh=BigInt(j)*h,x=R<jh?R:jh;
       M+=2n*jh+(a-2n)*x;R+=r;H+=h;
     }
     if(M*D.denominator>D.numerator*den)throw Error("FRACTIONAL_BOUND");
     fractional++;
   }
 }
 return {schedules,fractional,dualExact};
}

export function physicalChecks(){
 // Work with real amplitudes in a 3-dimensional record excitation
 // register. Complex extension is analytic; this is a numerical check.
 let seed=173,tests=0,physicalWins=0,maxRatio=0;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296-.5;};
 const norm=v=>Math.sqrt(v.flat().reduce((s,x)=>s+x*x,0));
 const add=(a,b,s=1)=>a.map((r,i)=>r.map((x,j)=>x+s*b[i][j]));
 for(const N of [4,8,16,32])for(let trial=0;trial<256;trial++){
   const k=1+trial%(N-1),chi=y=>{let x=k&y,c=1;while(x){c=-c;x&=x-1;}return c;};
   const m=1+trial%(N-1),E=new Set(Array.from({length:m},(_,i)=>(i*3+trial)%N));
   // Odd multiplier makes each chosen coordinate distinct.
   const p=Array.from({length:N+1},()=>Array.from({length:3},rand));
   if(trial%2===0)for(let j=0;j<3;j++){const avg=p.slice(0,N).reduce((s,x)=>s+x[j],0)/N;for(let y=0;y<N;y++)p[y][j]-=avg;}
   const scale=norm(p);for(const row of p)for(let j=0;j<3;j++)row[j]/=scale;
   const W=v=>v.map((r,i)=>E.has(i)?[r[2],r[0],r[1]]:r.slice());
   const Q=v=>Array.from({length:N+1},(_,i)=>Array.from({length:3},(_,j)=>{
     let s=0;for(let y=0;y<=N;y++){
       const q=i===N&&y===N?0:i===N?chi(y)/Math.sqrt(N):y===N?chi(i)/Math.sqrt(N):
         (i===y?chi(i):0)+(1-chi(i)-chi(y))/N;
       s+=q*v[y][j];
     }return s;
   }));
   const e=Array.from({length:3},(_,j)=>p.slice(0,N).reduce((s,x)=>s+x[j],0)/Math.sqrt(N));
   const c=Array.from({length:3},(_,j)=>p.slice(0,N).reduce((s,x,i)=>s+x[j]*chi(i),0)/Math.sqrt(N));
   const b=p[N];
   const l=e.reduce((s,v,j)=>s+(v-c[j])**2+(b[j]-v)**2,0);
   const mass=p.reduce((s,r,i)=>s+(E.has(i)?r.reduce((a,x)=>a+x*x,0):0),0);
   const u=m/N,ref=Math.sqrt(18*u)+6*u;
   const refined=Math.hypot(Math.sqrt(6*u*l)+3*Math.sqrt(3)*u*Math.sqrt(mass),Math.sqrt(18*u*mass));
   const actual=norm(add(W(Q(p)),Q(W(p)),-1));
   const bound=Math.min(2,ref,refined);
   if(actual>bound+1e-10)throw Error("STATE_BOUND");
   if(refined<ref)physicalWins++;
   if(bound>0)maxRatio=Math.max(maxRatio,actual/bound);
   tests++;
 }
 // Database-dependent extraction destroys the zero-sum property:
 // (|0>-|1>)/sqrt(2) with a target bit copied only for y=0.
 const N=4,defectSquared=1/N;
 return {tests,physicalWins,maxRatio,extractionCounterexampleDefectSquared:defectSquared};
}
