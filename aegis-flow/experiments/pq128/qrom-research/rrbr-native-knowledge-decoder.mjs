// Research-only exact Gao-style base-field decoder, bounded reference profile.
function mod(x){return (x%P+P)%P;}
function pow(x,k){let r=1n;for(x=mod(x);k>0n;k>>=1n,x=mod(x*x))if(k&1n)r=mod(r*x);return r;}
function inv(x){req(x!==0n,"DIV_ZERO");return pow(x,P-2n);}
function trim(a){while(a.length&&a.at(-1)===0n)a.pop();return a;}
function sub(a,b){return trim(Array.from({length:Math.max(a.length,b.length)},(_,i)=>mod((a[i]||0n)-(b[i]||0n))));}
function mul(a,b){if(!a.length||!b.length)return [];const c=Array(a.length+b.length-1).fill(0n);for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)c[i+j]=mod(c[i+j]+a[i]*b[j]);return trim(c);}
function div(a,b){req(b.length>0,"DIV_ZERO_POLY");let r=a.slice(),q=Array(Math.max(0,a.length-b.length+1)).fill(0n),v=inv(b.at(-1));while(r.length>=b.length){const i=r.length-b.length,k=mod(r.at(-1)*v);q[i]=k;for(let j=0;j<b.length;j++)r[i+j]=mod(r[i+j]-k*b[j]);trim(r);}return [trim(q),r];}
function rev(i,h){let r=0;for(let j=0;j<h;j++){r=2*r+(i&1);i>>=1;}return r;}
function ntt(a,inverse=false){const N=a.length,h=Math.log2(N);req(Number.isInteger(h)&&h<=18,"NTT_CAPACITY");a=a.slice();for(let i=0;i<N;i++){let j=rev(i,h);if(i<j)[a[i],a[j]]=[a[j],a[i]];}for(let m=2;m<=N;m*=2){let w=pow(G,(P-1n)/BigInt(m));if(inverse)w=inv(w);for(let i=0;i<N;i+=m){let v=1n;for(let j=0;j<m/2;j++){const x=a[i+j],y=mod(v*a[i+j+m/2]);a[i+j]=mod(x+y);a[i+j+m/2]=mod(x-y);v=mod(v*w);}}}if(inverse){const z=inv(BigInt(N));a=a.map(x=>mod(x*z));}return a;}
function evalWord(poly,N,shift=G){req(poly.length<=N,"DEGREE");let v=1n;const a=Array(N).fill(0n);for(let i=0;i<poly.length;i++){a[i]=mod(poly[i]*v);v=mod(v*shift);}const e=ntt(a),h=Math.log2(N);return Array.from({length:N},(_,i)=>e[rev(i,h)]);}
function field(x){req(Number.isSafeInteger(x)&&x>=0&&x<Number(P),"NONCANONICAL");return BigInt(x);}
function decodeCoset(word,d,t){
 const N=word.length,h=Math.log2(N);
 req(Number.isInteger(h)&&N<=4096&&Number.isSafeInteger(d)&&d>=1&&Number.isSafeInteger(t)&&t>=0&&d+2*t<=N,"REFERENCE_DECODE_CAPACITY");
 const w=word.map(field);
 const check=p=>p.length<=d&&evalWord(p,N).filter((x,i)=>x!==w[i]).length<=t;
 if(w.every(x=>x===0n))return [];
 // Interpolate on coset in native bit-reversed row order.
 const natural=Array.from({length:N},(_,i)=>w[rev(i,h)]);
 const R=ntt(natural,true);let v=1n,z=inv(G);for(let i=0;i<N;i++){R[i]=mod(R[i]*v);v=mod(v*z);}trim(R);
 const M=Array(N+1).fill(0n);M[0]=mod(-pow(G,BigInt(N)));M[N]=1n;
 let r0=M,r1=R,b0=[],b1=[1n];const stop=Math.ceil((N+d)/2);
 while(r1.length>stop){const [q,r]=div(r0,r1);[r0,r1]=[r1,r];[b0,b1]=[b1,sub(b0,mul(q,b1))];}
 if(!b1.length||b1.length-1>Math.floor((N-d)/2))return null;
 const [p,rem]=div(r1,b1);return !rem.length&&check(p)?p.map(Number):null;
}
function traceEval(c,n){let a=Array(n).fill(0n);for(let i=0;i<c.length;i++)a[i%n]=mod(a[i%n]+field(c[i]));return ntt(a).map(Number);}
function decodeMain({snapshot,n}){
 req(Number.isInteger(Math.log2(n))&&n>=1&&n<=256&&snapshot.length===16*n,"REFERENCE_MAIN_CAPACITY");
 const N=16*n,K=7*N/32;
 req(Number.isInteger(K),"COVERAGE");
 const w=snapshot.map(r=>{if(r===null)return [0,0];req(Array.isArray(r)&&r.length===2,"ROW");r.forEach(field);return r.slice();});
 const polys=[0,1].map(c=>decodeCoset(w.map(r=>r[c]),2*n+1,K));
 if(polys.some(p=>p===null))return {kind:"no_candidate"};
 const ev=polys.map(p=>evalWord(p.map(field),N));let count=0;for(let i=0;i<N;i++)if(ev[0][i]!==BigInt(w[i][0])||ev[1][i]!==BigInt(w[i][1]))count++;
 if(count>K)return {kind:"no_candidate"};
 const v=polys.map(p=>traceEval(p,n));
 return {kind:"candidate",rows:v[0].map((x,i)=>[x,v[1][i]]),coefficients:polys,coverage:count};
}
function lookupEscape({candidate,validWitness,pole,rationalZero}){req(typeof candidate==="boolean"&&typeof validWitness==="boolean"&&typeof pole==="boolean"&&typeof rationalZero==="boolean","STATE");return {before:0,after:Number(candidate&&(pole||rationalZero)),extractorSucceeds:candidate&&validWitness,chargeExceptional:candidate&&!validWitness&&(pole||rationalZero)};}
function proverMonotone(before,after){req([0,1].includes(before)&&[0,1].includes(after),"STATE");return !(before===0&&after===1);}
function req(x,e){if(!x)throw Error(e);}
const P=2013265921n,G=31n;
export {decodeCoset,decodeMain,lookupEscape,proverMonotone,evalWord};
