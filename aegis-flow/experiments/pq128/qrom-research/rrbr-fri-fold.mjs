// Small-prime exact FRI reference, research only.
export function makeField(p){
 if(!Number.isSafeInteger(p)||p<3||p>65521||p%2===0)throw Error("FIELD");
 for(let d=3;d*d<=p;d+=2)if(p%d===0)throw Error("FIELD");
 const mod=x=>((x%p)+p)%p;
 const inv=x=>{x=mod(x);if(!x)throw Error("ZERO");let a=1,b=x,e=p-2;while(e){if(e%2)a=mod(a*b);b=mod(b*b);e=Math.floor(e/2);}return a;};
 const evalPoly=(a,x)=>a.reduceRight((s,c)=>mod(s*x+c),0);
 const add=(a,b)=>Array.from({length:Math.max(a.length,b.length)},(_,i)=>mod((a[i]||0)+(b[i]||0)));
 const mul=(a,b)=>{const c=Array(a.length+b.length-1).fill(0);a.forEach((v,i)=>b.forEach((w,j)=>c[i+j]=mod(c[i+j]+v*w)));return c;};
 const interpolate=(xs,ys)=>{if(xs.length!==ys.length||!xs.length||new Set(xs.map(mod)).size!==xs.length)throw Error("INTERPOLATE");let out=[0];xs.forEach((x,i)=>{let a=[1],den=1;xs.forEach((y,j)=>{if(j!==i){a=mul(a,[mod(-y),1]);den=mod(den*(x-y));}});out=add(out,a.map(v=>mod(v*ys[i]*inv(den))));});return out;};
 return {p,mod,inv,evalPoly,interpolate};
}

export function extractCurve(F,betas,polys){
 const r=betas.length;if(![2,3].includes(r)||polys.length!==r||new Set(betas.map(F.mod)).size!==r)throw Error("BRANCHES");
 const k=Math.max(...polys.map(p=>p.length));const out=Array.from({length:r},()=>Array(k).fill(0));
 for(let i=0;i<k;i++){const coeff=F.interpolate(betas,polys.map(p=>p[i]||0));for(let j=0;j<r;j++)out[j][i]=coeff[j]||0;}
 return out;
}

export function exactMembership(F,xs,word,k){
 if(k<1||k>xs.length||word.length!==xs.length)throw Error("SHAPE");
 const p=F.interpolate(xs.slice(0,k),word.slice(0,k));
 return xs.every((x,i)=>F.evalPoly(p,x)===F.mod(word[i]))?p:null;
}

export function foldWord(F,roots,word,beta,injected=null){
 if(word.length!==2*roots.length||(injected&&injected.length!==roots.length))throw Error("FOLD_SHAPE");
 return roots.map((s,i)=>F.mod((word[2*i]+word[2*i+1])*F.inv(2)+beta*F.mod((word[2*i]-word[2*i+1])*F.inv(2*s))+(injected?F.mod(beta*beta)*injected[i]:0)));
}

export function checkReference(){
 const F=makeField(17),roots=[1,4,2,8],xs=roots.map(x=>F.mod(x*x)),p=[3,5,7,9],inj=[4,2];
 const w=roots.flatMap(s=>[F.evalPoly(p,s),F.evalPoly(p,F.mod(-s))]),c=xs.map(x=>F.evalPoly(inj,x));
 let exact=0,corrupt=0,branchChecks=0;
 for(const injected of [null,c]){
 const r=injected?3:2;
 const good=Array.from({length:17},(_,b)=>exactMembership(F,xs,foldWord(F,roots,w,b,injected),2));
 if(good.some(x=>!x))throw Error("HONEST");
 const parts=extractCurve(F,Array.from({length:r},(_,i)=>i),good.slice(0,r));
 if(parts[0].join()!=="3,7"||parts[1].join()!=="5,9"||(injected&&parts[2].join()!=="4,2"))throw Error("EXTRACT");
 exact+=17;
 for(let pos=0;pos<w.length;pos++)for(let e=1;e<17;e++){
 const bad=w.slice();bad[pos]=F.mod(bad[pos]+e);
 const count=Array.from({length:17},(_,b)=>exactMembership(F,xs,foldWord(F,roots,bad,b,injected),2)).filter(Boolean).length;
 if(count>r-1)throw Error("ROOT_BOUND");corrupt++;branchChecks+=17;
 }
 }
 // Explicit RS_n slack example: p=X^n recovers as degree n,
 // with the correct point claim. It is not a degree <n witness.
 const z=3,n=4,q=[F.mod(z**3),F.mod(z*z),z,1];
 for(let x=0;x<17;x++)if(F.mod((x-z)*F.evalPoly(q,x)+z**n)!==F.mod(x**n))throw Error("DEGREE");
 // Exhaustively verify the correlated agreement counting lemma for
 // arbitrary per-coordinate degree-2 difference polynomials over F17.
 let rootCases=0;
 for(let a=0;a<17;a++)for(let b=0;b<17;b++)for(let c=0;c<17;c++){
 if(a===0&&b===0&&c===0)continue;
 let zeros=0;for(let t=0;t<17;t++)if(F.evalPoly([a,b,c],t)===0)zeros++;
 if(zeros>2)throw Error("ROOT");rootCases++;
 }
 return {exact,corrupt,branchChecks,rootCases};
}
