// Research-only real-amplitude reference; analytic identities extend to auxiliary Hilbert vectors.
export function sectorMoments(v,labels,chi){
 const N=chi.length;if(N<2||v.length!==N+1||labels.length!==N+1||chi.some(x=>x!==1&&x!==-1)||chi.reduce((a,b)=>a+b,0)!==0||v.some(x=>!Number.isFinite(x)))throw Error("SHAPE");
 const groups=new Map(),base=labels[N],s=Math.sqrt(N);
 for(let i=0;i<=N;i++){const k=labels[i];if(!groups.has(k))groups.set(k,{n:0,sign:0,e:0,c:0,b:0});const g=groups.get(k);
   if(i===N)g.b=v[i];else{g.n++;g.sign+=chi[i];g.e+=v[i]/s;g.c+=chi[i]*v[i]/s;}
 }
 const global=[...groups.values()].reduce((a,g)=>({e:a.e+g.e,c:a.c+g.c,b:a.b+g.b}),{e:0,c:0,b:0});
 const u=(n,sg,a,b)=>Math.max(0,(n*(a*a+b*b)+2*sg*a*b)/N);
 let exact=0,fresh=0,erase=0,revisit=0,exceptionalMass=0,m=0;
 for(const [key,g] of groups){
  const a=g.e-g.c,bb=g.b-g.e,A=global.e-global.c-a,B=global.b-global.e-bb;
  const bottomInside=key===base;
  exact+=u(g.n,g.sign,A,B)+u(N-g.n,-g.sign,a,bb)+(bottomInside?(global.c-g.c)**2:g.c*g.c);
  const bf=bottomInside?0:global.b,of=bottomInside?global.b:0;
  fresh+=u(g.n,g.sign,0,bf)+u(N-g.n,-g.sign,0,of);
  erase+=bottomInside?(global.c-g.c)**2:g.c*g.c;
  revisit+=u(g.n,g.sign,A,B-bf)+u(N-g.n,-g.sign,a,bb-of);
  if(key!==base)m+=g.n;
 }
 for(let i=0;i<N;i++)if(labels[i]!==base)exceptionalMass+=v[i]**2;
 return {exact,fresh,erase,revisit,interference:exact-fresh-erase-revisit,m,exceptionalMass,defect:global.e**2,groups:groups.size};
}

export function direct(v,labels,chi){
 const N=chi.length,s=Math.sqrt(N),keys=[...new Set(labels)];
 const q=(i,j)=>i===N&&j===N?0:i===N?chi[j]/s:j===N?chi[i]/s:(i===j?chi[i]:0)+(1-chi[i]-chi[j])/N;
 let sum=0;
 for(const key of keys)for(let i=0;i<=N;i++){let a=0;for(let j=0;j<=N;j++)a+=q(i,j)*v[j]*(Number(labels[i]===key)-Number(labels[j]===key));sum+=a*a;}
 return sum;
}

export function knownOutput(N,m){
 if(!Number.isInteger(N)||N<2||N>1048576||(N&(N-1))||!Number.isInteger(m)||m<1||m>N/2)throw Error("GEOMETRY");
 const chi=Array.from({length:N},(_,i)=>i<N/2?-1:1),labels=Array.from({length:N+1},(_,i)=>i<m?1:0);
 const v=Array.from({length:N+1},(_,i)=>i===N?1/Math.sqrt(N):(i===0?1:0)-1/N);
 return sectorMoments(v,labels,chi);
}

export function worstPhysical(N,m){
 if(!Number.isInteger(N)||N<2||N>1048576||(N&(N-1))||!Number.isInteger(m)||m<1||m>N/2)throw Error("GEOMETRY");
 const chi=Array.from({length:N},(_,i)=>i<N/2?-1:1),labels=Array.from({length:N+1},(_,i)=>i<m?1:0);
 const u=m/N,s=Math.sqrt(m*(1-u));
 const v=Array.from({length:N+1},(_,i)=>i===N?0:((i<m?1:0)-u)/s);
 return sectorMoments(v,labels,chi);
}

export function checks(){
 let seed=23,tests=0,physical=0,maxDiff=0,knownTests=0,maxKnownScaled=0;
 const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(const N of [4,8,16,32,64])for(let j=0;j<256;j++){
   const chi=Array.from({length:N},(_,i)=>i<N/2?-1:1),labels=Array.from({length:N+1},(_,i)=>i===N?0:Math.floor(rng()*4));
   const v=Array.from({length:N+1},()=>rng()-.5);
   if(j%2===0){const avg=v.slice(0,N).reduce((a,b)=>a+b,0)/N;for(let i=0;i<N;i++)v[i]-=avg;physical++;}
   const norm=Math.hypot(...v);for(let i=0;i<=N;i++)v[i]/=norm;
   const a=sectorMoments(v,labels,chi),b=direct(v,labels,chi);
   maxDiff=Math.max(maxDiff,Math.abs(a.exact-b));if(Math.abs(a.exact-b)>1e-10)throw Error("EXACT");
   if(Math.abs(2*a.m/N*v[N]**2-a.fresh)>1e-10)throw Error("FRESH");
   if(Math.abs(a.interference)>2*Math.sqrt(a.fresh*a.revisit)+1e-10)throw Error("INTERFERENCE");
   if(a.exact>a.erase+(Math.sqrt(a.fresh)+Math.sqrt(a.revisit))**2+1e-10)throw Error("TRIANGLE");
   if(a.exact>(Math.sqrt(12*a.m/N)+6*a.m/N)**2+1e-10)throw Error("OLD");
   const y=j%N,k=Array.from({length:N+1},(_,i)=>i===N?1/Math.sqrt(N):(i===y?1:0)-1/N);
   const z=sectorMoments(k,labels,chi);
   if(z.exact>16/N-8/(N*N)+1e-10)throw Error("KNOWN_OUTPUT");
   maxKnownScaled=Math.max(maxKnownScaled,z.exact*N);knownTests++;tests++;
 }
 const examples=[256,4096,65536,1048576].map(N=>{const m=Math.floor(Math.sqrt(N)),k=knownOutput(N,m),w=worstPhysical(N,m),u=m/N;
   const expected=2*u*(1-u)*(6-9*u)+2*u*u*(2-3*u)**2/(1-u);
   if(Math.abs(w.exact-expected)>1e-10||Math.abs(k.defect)>1e-10||Math.abs(w.defect)>1e-10)throw Error("OBSTRUCTION");
   return {N,m,knownExact:k.exact,knownScaled:k.exact*N,knownExceptionalMass:k.exceptionalMass,worstExact:w.exact,worstCoefficient:w.exact/u};
 });
 return {tests,physical,maxDiff,knownTests,maxKnownScaled,examples};
}

export function conditionalBudget({slots,goodMass,badFirstMoment,badSecondMoment,den=1n,digestBits=512}){
 if([slots,goodMass,badFirstMoment,badSecondMoment,den].some(x=>typeof x!=="bigint"||x<0n)||den===0n||goodMass>slots*den||!Number.isInteger(digestBits)||digestBits<1||digestBits>4096)throw Error("BUDGET");
 const N=1n<<BigInt(digestBits);
 const sqrt=n=>{if(n<2n)return n;let l=0n,h=1n<<BigInt(Math.ceil(n.toString(2).length/2)+1);while(h-l>1n){const m=(l+h)>>1n;if(m*m>=n)h=m;else l=m;}return h;};
 // Cauchy-Schwarz across slots, with orthogonal block contributions:
 // sqrt(kappa)<=sqrt(t*(16G+12B1)/N)+6 sqrt(t B2)/N.
 const norm=sqrt((slots*(16n*goodMass+12n*badFirstMoment)*N+den-1n)/den)+6n*sqrt((slots*badSecondMoment+den-1n)/den);
 const num=norm*norm,D=N*N;
 const log=x=>{if(!x)return -Infinity;const k=Math.max(0,x.toString(2).length-53);return Math.log2(Number(x>>BigInt(k)))+k;};
 return {numerator:num>D?D:num,denominator:D,bits:Math.max(0,log(D)-log(num)),knownOutputFlagAssumed:true,pq128Demonstrated:false};
}
