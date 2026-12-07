import {makeField} from './rrbr-fri-fold.mjs';
// Exact small-field reference, no native extractor or PQ128 certification.
export function polynomialOps(F){
 const trim=a=>{a=a.map(F.mod);while(a.length&&a.at(-1)===0)a.pop();return a;};
 const add=(a,b)=>trim(Array.from({length:Math.max(a.length,b.length)},(_,i)=>(a[i]||0)+(b[i]||0)));
 const scale=(a,s)=>trim(a.map(x=>x*s));
 const sub=(a,b)=>add(a,scale(b,-1));
 const mul=(a,b)=>!a.length||!b.length?[]:trim(Array.from({length:a.length+b.length-1},(_,i)=>F.mod(a.reduce((v,x,j)=>F.mod(v+x*(b[i-j]||0)),0))));
 const div=(a,b)=>{a=trim(a);b=trim(b);if(!b.length)throw Error("DIV0");const q=Array(Math.max(0,a.length-b.length+1)).fill(0);while(a.length>=b.length){const k=a.length-b.length,s=F.mod(a.at(-1)*F.inv(b.at(-1)));q[k]=s;a=sub(a,[...Array(k).fill(0),...scale(b,s)]);}return [trim(q),a];};
 const gcd=(a,b)=>{while(b.length){[a,b]=[b,div(a,b)[1]];}return a.length?scale(a,F.inv(a.at(-1))):[];};
 const rat=(a,b=[1])=>{a=trim(a);b=trim(b);if(!b.length)throw Error("RAT0");if(!a.length)return {a:[],b:[1]};const g=gcd(a,b);a=div(a,g)[0];b=div(b,g)[0];const s=F.inv(b.at(-1));return {a:scale(a,s),b:scale(b,s)};};
 const ra=(x,y)=>rat(add(mul(x.a,y.b),mul(y.a,x.b)),mul(x.b,y.b));
 const rs=(x,y)=>rat(sub(mul(x.a,y.b),mul(y.a,x.b)),mul(x.b,y.b));
 const rm=(x,y)=>rat(mul(x.a,y.a),mul(x.b,y.b));
 const rd=(x,y)=>rat(mul(x.a,y.b),mul(x.b,y.a));
 const eq=(a,b)=>sub(a,b).length===0;
 const evalX=(cs,x)=>cs.reduceRight((a,c)=>add(scale(a,x),c),[]);
 return {trim,add,scale,sub,mul,div,rat,ra,rs,rm,rd,eq,evalX};
}

export function rankPivots(O,A){
 const a=A.map(r=>r.map(x=>O.rat(x))),rows=A.map((_,i)=>i),cols=[];
 let rank=0;
 for(let j=0;j<(A[0]?.length||0)&&rank<a.length;j++){
   const k=a.findIndex((r,i)=>i>=rank&&r[j].a.length);
   if(k<0)continue;
   [a[rank],a[k]]=[a[k],a[rank]];[rows[rank],rows[k]]=[rows[k],rows[rank]];
   for(let i=rank+1;i<a.length;i++)if(a[i][j].a.length){
     const f=O.rd(a[i][j],a[rank][j]);
     for(let l=j;l<a[i].length;l++)a[i][l]=O.rs(a[i][l],O.rm(f,a[rank][l]));
   }
   cols.push(j);rank++;
 }
 return {rows:rows.slice(0,rank),cols};
}

export function determinant(O,A){
 if(!A.length)return [1];
 const a=A.map(r=>r.map(v=>O.rat(v)));
 let d=O.rat([1]),sign=1;
 for(let j=0;j<a.length;j++){
   const k=a.findIndex((r,i)=>i>=j&&r[j].a.length);if(k<0)return [];
   if(k!==j){[a[j],a[k]]=[a[k],a[j]];sign=-sign;}
   d=O.rm(d,a[j][j]);
   for(let i=j+1;i<a.length;i++)if(a[i][j].a.length){
     const f=O.rd(a[i][j],a[j][j]);
     for(let l=j;l<a.length;l++)a[i][l]=O.rs(a[i][l],O.rm(f,a[j][l]));
   }
 }
 const [q,r]=O.div(O.scale(d.a,sign),d.b);if(r.length)throw Error("DET_NOT_POLY");return q;
}

export function genericCurve(F,xs,terms,d,t){
 const n=xs.length,M=terms.length,L=M-1;
 if(!Number.isInteger(d)||d<0||!Number.isInteger(t)||t<0||n<d+2*t||n===0||M<1||M>24||n>32||new Set(xs.map(F.mod)).size!==n||terms.some(w=>w.length!==n||w.some(v=>!Number.isInteger(v))))throw Error("GENERIC_SHAPE");
 const O=polynomialOps(F),pow=(x,k)=>{let v=1;for(let i=0;i<k;i++)v=F.mod(v*x);return v;};
 const w=xs.map((_,i)=>O.trim(terms.map(a=>a[i])));
 // Zero code (native constant-input DEEP zero condition).
 if(d===0){if(t!==0)throw Error("ZERO_CODE_USE_CONSTANT_SPECIAL");const bad=w.find(a=>a.length);return bad?{kind:"obstruction",certificate:bad,bound:L}:{kind:"curve",polys:terms.map(()=>[]),bound:0};}
 const A=xs.map((x,i)=>[...Array.from({length:d+t},(_,k)=>O.trim([pow(x,k)])),...Array.from({length:t},(_,k)=>O.scale(w[i],-pow(x,k)))]);
 const b=xs.map((x,i)=>O.scale(w[i],pow(x,t)));
 const piv=rankPivots(O,A),r=piv.cols.length;
 const S=piv.rows.map(i=>piv.cols.map(j=>A[i][j]));
 const D=determinant(O,S);if(!D.length)throw Error("PIVOT");
 const sol=Array(d+2*t).fill(null).map(()=>[]);
 for(let j=0;j<r;j++)sol[piv.cols[j]]=determinant(O,S.map((row,i)=>row.map((v,k)=>k===j?b[piv.rows[i]]:v)));
 const obstruction=(p,reason)=>{const cert=O.mul(D,p),bound=(d+2)*(d+2*t+1)*L;if(!cert.length||cert.length-1>bound)throw Error("CERT_DEGREE");return {kind:"obstruction",certificate:cert,bound,reason,rank:r};};
 for(let i=0;i<n;i++){
   const p=O.sub(A[i].reduce((s,a,j)=>O.add(s,O.mul(a,sol[j])),[]),O.mul(b[i],D));
   if(p.length)return obstruction(p,"inconsistent");
 }
 const Q=sol.slice(0,d+t),E=[...sol.slice(d+t),D];
 // Fixed information set from nonzero generic locator evaluations.
 const good=xs.map((x,i)=>O.evalX(E,x).length?i:-1).filter(i=>i>=0);
 if(good.length<n-t||good.length<d)throw Error("LOCATOR_ROOTS");
 const I=good.slice(0,d);
 const polys=terms.map(a=>F.interpolate(I.map(i=>xs[i]),I.map(i=>a[i])));
 const P=Array.from({length:d},(_,i)=>O.trim(polys.map(p=>p[i]||0)));
 const ep=Array(d+t).fill(null).map(()=>[]);
 E.forEach((a,i)=>P.forEach((b,j)=>{ep[i+j]=O.add(ep[i+j],O.mul(a,b));}));
 const diff=Q.map((q,i)=>O.sub(q,ep[i]));
 if(diff.some(a=>a.length)){
   // Monic-in-X pseudo division: Q/E polynomial iff remainder zero.
   // Each of d eliminations multiplies coefficient degree by adding <=rL.
   let R=Q.map(a=>a.slice());
   for(let k=d+t-1;k>=t;k--){
     const lead=R[k];
     R=R.map(a=>O.mul(a,D));
     for(let j=0;j<=t;j++)R[k-t+j]=O.sub(R[k-t+j],O.mul(lead,E[j]));
   }
   const rem=R.slice(0,t).find(a=>a.length);
   if(!rem)throw Error("GENERIC_DIVISIBLE_BUT_INTERPOLATION_DIFFERS");
   return obstruction(rem,"nonpolynomial");
 }
 // Common agreement for all coefficients, including every specialization.
 const mismatches=xs.map((x,i)=>terms.some((v,j)=>F.evalPoly(polys[j],x)!==F.mod(v[i]))?i:-1).filter(i=>i>=0);
 if(mismatches.length>t)throw Error("COMMON_AGREEMENT");
 return {kind:"curve",polys,mismatches,rank:r,bound:0};
}

export function uniqueDecode(F,xs,w,d,t){
 if(xs.length!==w.length||xs.length<d+2*t||d<1)throw Error("DECODE_SHAPE");
 const pow=(x,k)=>{let y=1;for(let i=0;i<k;i++)y=F.mod(y*x);return y;};
 const A=xs.map((x,i)=>[...Array.from({length:d+t},(_,j)=>pow(x,j)),...Array.from({length:t},(_,j)=>F.mod(-w[i]*pow(x,j))),F.mod(w[i]*pow(x,t))]);
 const m=d+2*t,piv=[];let r=0;
 for(let j=0;j<m&&r<A.length;j++){
   const k=A.findIndex((a,i)=>i>=r&&a[j]!==0);if(k<0)continue;
   [A[r],A[k]]=[A[k],A[r]];const inv=F.inv(A[r][j]);A[r]=A[r].map(v=>F.mod(v*inv));
   for(let i=0;i<A.length;i++)if(i!==r&&A[i][j]){const v=A[i][j];A[i]=A[i].map((x,k)=>F.mod(x-v*A[r][k]));}
   piv.push(j);r++;
 }
 if(A.some(a=>a.slice(0,m).every(x=>x===0)&&a[m]!==0))return null;
 const sol=Array(m).fill(0);piv.forEach((j,i)=>sol[j]=A[i][m]);
 const O=polynomialOps(F),[p,rem]=O.div(sol.slice(0,d+t),[...sol.slice(d+t),1]);
 if(rem.length||p.length>d||xs.filter((x,i)=>F.evalPoly(p,x)!==F.mod(w[i])).length>t)return null;
 return p;
}

export function preparePartial(F,top,K,groups,initialBad){
 if(!Number.isInteger(top)||top<1||!Number.isInteger(K)||K<0||K>=top||initialBad.length!==top||!groups.length)throw Error("PARTIAL_SHAPE");
 const bad=initialBad.map(Boolean),lift=(h,i)=>{const stride=top/h;for(let j=i*stride;j<(i+1)*stride;j++)bad[j]=true;};
 for(const g of groups){
   const N=g.xs.length;if(!N||top%N||!g.claims.length||!Number.isInteger(g.d)||g.d<1||g.claims.some(c=>c.values.length!==N))throw Error("GROUP");
   for(let i=0;i<N;i++)if(g.claims.some(c=>c.values[i]===null||F.mod(c.z)===F.mod(g.xs[i])))lift(N,i);
 }
 const count=bad.filter(Boolean).length;
 if(count>K)return {kind:"overbudget",bad,count};
 const result=groups.map(g=>{
   const N=g.xs.length,stride=top/N;
   const erased=Array.from({length:N},(_,i)=>i).filter(i=>bad.slice(i*stride,(i+1)*stride).every(Boolean));
   const I=Array.from({length:N},(_,i)=>i).filter(i=>!erased.includes(i));
   const t=Math.floor(K/stride)-erased.length;
   if(t<0||I.length<g.d+2*t)throw Error("UNIQUE_REGIME");
   return {...g,I,t,stride,terms:g.claims.map(c=>I.map(i=>F.mod((c.values[i]-c.a)*F.inv(g.xs[i]-c.z))))};
 });
 return {kind:"prepared",bad,count,groups:result};
}

export function extractJoint(F,top,K,groups,initialBad){
 const pre=preparePartial(F,top,K,groups,initialBad);
 if(pre.kind!=="prepared")return pre;
 const O=polynomialOps(F),bad=pre.bad.slice(),witnesses=[];
 for(const g of pre.groups){
   // Ordinary unique decoder, independent of gamma and of successors.
   // Degree <=d for raw polynomials; quotient <d.
   if(g.I.length<g.d+1+2*g.t)throw Error("RAW_UNIQUE_REGIME");
   const qs=g.terms.map(v=>uniqueDecode(F,g.I.map(i=>g.xs[i]),v,g.d,g.t));
   if(qs.some(p=>p===null))return {kind:"no_witness",reason:"individual_decode"};
   const raw=qs.map((q,j)=>O.add(O.mul(q,[-g.claims[j].z,1]),[g.claims[j].a]));
   for(let j=0;j<raw.length;j++){
     if(F.evalPoly(raw[j],g.claims[j].z)!==F.mod(g.claims[j].a))throw Error("INVERSE");
     for(let i=0;i<g.xs.length;i++){
       const c=g.claims[j];
       if(c.values[i]===null||F.mod(g.xs[i])===F.mod(c.z)||F.evalPoly(raw[j],g.xs[i])!==F.mod(c.values[i]))
         for(let x=i*g.stride;x<(i+1)*g.stride;x++)bad[x]=true;
     }
     for(let k=0;k<j;k++)if(g.claims[k].id===g.claims[j].id&&!O.eq(raw[k],raw[j]))return {kind:"no_witness",reason:"repeated_column"};
   }
   witnesses.push({raw,quotients:qs});
 }
 const count=bad.filter(Boolean).length;
 return count<=K?{kind:"witness",count,bad,witnesses}:{kind:"no_witness",reason:"joint_coverage",count};
}

export function budget({top,K,heights,fieldSize}){
 if(typeof top!=="bigint"||top<1n||typeof K!=="bigint"||K<0n||K>=top||typeof fieldSize!=="bigint"||fieldSize<2n||!heights.length)throw Error("BUDGET");
 let maxCert=0n,L=0n;
 for(const {N,d,M} of heights){
   if([N,d,M].some(x=>typeof x!=="bigint"||x<1n)||top%N)throw Error("GEOMETRY");
   const t=K*N/top;if(N<d+1n+2n*t)throw Error("UNIQUE_REGIME");
   const l=M-1n,c=(d+2n)*(d+2n*t+1n)*l;if(c>maxCert)maxCert=c;if(l>L)L=l;
 }
 const union=L*(K+1n),num=maxCert>union?maxCert:union;
 const log=n=>{if(!n)return -Infinity;const k=Math.max(0,n.toString(2).length-53);return Math.log2(Number(n>>BigInt(k)))+k;};
 return {numerator:num,denominator:fieldSize,certificateBound:maxCert,coverageBound:union,bits:Math.max(0,log(fieldSize)-log(num)),fixedPartialOraclesAssumed:true,nativeQuantumExtractionProved:false,pq128Demonstrated:false};
}

export function checks(F){
 const xs=[1,2,3,4,5,6,7,8],ev=p=>xs.map(x=>F.evalPoly(p,x));
 let trials=0,certRoots=0,curves=0,obstructions=0;
 const cases=[
   [ev([3,5]),ev([2,4]),ev([7,6])],
   [ev([3,5]).map((x,i)=>i===0?F.mod(x+2):x),ev([2,4]).map((x,i)=>i===0?F.mod(x+3):x),ev([7,6])],
   [xs.map(x=>F.inv(x-10)),xs.map(x=>F.inv(x-10))],
   [ev([3,5]).map((x,i)=>i===0?F.mod(x+2):x),ev([2,4]).map((x,i)=>i===1?F.mod(x+3):x)],
   [ev([3,5]),ev([2,4]),ev([7,6]).map((x,i)=>i<3?F.mod(x+i+1):x)]
 ];
 for(const terms of cases){
   const g=genericCurve(F,xs,terms,2,1);
   if(g.kind==="curve")curves++;else obstructions++;
   for(let b=0;b<F.p;b++){
     const w=xs.map((_,i)=>F.evalPoly(terms.map(a=>a[i]),b)),p=uniqueDecode(F,xs,w,2,1);
     if(g.kind==="obstruction"&&p!==null){if(F.evalPoly(g.certificate,b)!==0)throw Error("CERT_MISSED");certRoots++;}
     if(g.kind==="curve"){
       const expected=Array.from({length:2},(_,i)=>F.evalPoly(g.polys.map(a=>a[i]||0),b));
       if(p===null||!polynomialOps(F).eq(p,expected))throw Error("CURVE_SPECIALIZATION");
     }
     trials++;
   }
 }
 const raw=[3,4,2],vals=ev(raw),z=10,a=F.evalPoly(raw,z),g={xs,d:2,claims:[{id:"p",z,a,values:vals},{id:"p",z:11,a:F.evalPoly(raw,11),values:vals.map((v,i)=>i===0?null:v)}]};
 const result=extractJoint(F,8,1,[g],Array(8).fill(false));
 if(result.kind!=="witness"||result.count!==1||!polynomialOps(F).eq(result.witnesses[0].raw[0],raw))throw Error("PARTIAL_EXTRACTION");
 const falseGroup={...g,claims:[{...g.claims[0],a:F.mod(a+1)}]};
 if(extractJoint(F,8,1,[falseGroup],Array(8).fill(false)).kind==="witness")throw Error("FALSE_CLAIM");
 if(extractJoint(F,8,0,[g],Array(8).fill(false)).kind!=="overbudget")throw Error("ERASURE_BUDGET");
 return {trials,certRoots,curves,obstructions,partialExtraction:true};
}
