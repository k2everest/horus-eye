// Research-only fixed-database covering state and exact RRBR resource screen.
function req(v,e){if(!v)throw Error(e);}
function fixedWord(values){req(Array.isArray(values)&&values.length>0,"WORD");return Object.freeze(values.map(x=>x===null?0:x));}
function lift(mask,N,i){const stride=mask.length/N;for(let j=i*stride;j<(i+1)*stride;j++)mask[j]=true;}
function jointState(F,{top,K,words,bad,decode}){
 req(Number.isSafeInteger(top)&&top>0&&Number.isSafeInteger(K)&&K>=0&&K<top&&bad.length===top&&typeof decode==="function","SHAPE");
 const cover=bad.map(Boolean),polys=[];
 for(const w of words){
  const N=w.values.length;req(N>0&&top%N===0&&w.xs.length===N&&w.degree>0&&w.degree<=N,"GEOMETRY");
  const t=Math.floor(K*N/top);req(N>=w.degree+2*t,"UNIQUE");
  const values=fixedWord(w.values),p=decode(F,w.xs,values,w.degree,t);
  if(p===null)return {state:0,reason:"no individual candidate"};
  req(p.length<=w.degree,"DECODER_DEGREE");
  let errors=0;
  for(let i=0;i<N;i++)if(F.evalPoly(p,w.xs[i])!==F.mod(values[i])){errors++;lift(cover,N,i);}
  req(errors<=t,"DECODER_DISTANCE");polys.push(p);
 }
 const count=cover.filter(Boolean).length;
 return {state:Number(count<=K),cover,count,polys};
}
function commitStep(bad,incoming,committed){
 req(incoming.length===committed.length&&incoming.length>0&&bad.length%incoming.length===0,"COMMIT");
 const b=bad.map(Boolean),a=fixedWord(incoming),c=fixedWord(committed);
 for(let i=0;i<a.length;i++)if(a[i]!==c[i])lift(b,a.length,i);
 return b;
}
function terminalPass(bad,indices){
 req(indices.every(i=>Number.isSafeInteger(i)&&i>=0&&i<bad.length),"INDICES");
 return indices.every(i=>!bad[i]);
}
function gcd(a,b){while(b){[a,b]=[b,a%b];}return a;}
function ratio(n,d){req(n>=0n&&d>0n,"RATIO");const g=gcd(n,d);return {n:n/g,d:d/g};}
function add(a,b){return ratio(a.n*b.d+b.n*a.d,a.d*b.d);}
function max(a,b){return a.n*b.d>=b.n*a.d?a:b;}
function cap(a){return a.n>a.d?{n:1n,d:1n}:a;}
function rrbrScreen({top,extension,queries,folds,lookupNumerator,aliNumerator,oodNumerator,gammaNumerator,queryExponent=64,targetBits=128}){
 for(const x of [top,lookupNumerator,aliNumerator,oodNumerator,gammaNumerator])req(typeof x==="bigint"&&x>=0n,"INPUT");
 req(top>=32n&&(top&(top-1n))===0n&&Number.isSafeInteger(extension)&&extension>=1&&extension<=32&&Number.isSafeInteger(queries)&&queries>=1&&queries<=4096&&Number.isSafeInteger(folds)&&folds>=1&&folds<=27&&Number.isSafeInteger(queryExponent)&&queryExponent>=0&&queryExponent<=128&&Number.isSafeInteger(targetBits)&&targetBits>=1&&targetBits<=512,"PROFILE");
 const K=7n*top/32n,field=2013265921n**BigInt(extension),Q=1n<<BigInt(queryExponent);
 const terms={lookup:cap(ratio(lookupNumerator,field)),ali:cap(ratio(aliNumerator,field)),ood:cap(ratio(oodNumerator,field)),gamma:cap(ratio(gammaNumerator,field)),fold:cap(ratio(2n*(K+1n),field)),terminal:ratio((top-K-1n)**BigInt(queries),top**BigInt(queries))};
 let worst={n:0n,d:1n},union=worst;
 for(const [k,v] of Object.entries(terms)){worst=max(worst,v);for(let i=0;i<(k==="fold"?folds:1);i++)union=add(union,v);}
 const amplified=cap(ratio(6n*Q*Q*worst.n,worst.d)),amplifiedUnion=cap(ratio(6n*Q*Q*union.n,union.d));
 const pass=amplified.n*(1n<<BigInt(targetBits))<=amplified.d;
 return {K,field,terms,worst,union:cap(union),amplified,amplifiedUnion,componentPass:pass,nativeRoundBindingProved:false,nativeRrbrProved:false,pq128Demonstrated:false};
}
function minimumTerminalQueries(top,queryExponent,targetBits){
 req(typeof top==="bigint"&&top>=32n&&(top&(top-1n))===0n&&Number.isSafeInteger(queryExponent)&&queryExponent>=0&&queryExponent<=128&&Number.isSafeInteger(targetBits)&&targetBits>=1&&targetBits<=512,"PROFILE");
 const K=7n*top/32n,factor=6n*(1n<<BigInt(2*queryExponent+targetBits));
 let a=1n,b=1n;for(let j=1;j<=4096;j++){a*=top-K-1n;b*=top;if(factor*a<=b)return j;}throw Error("QUERY_CAP");
}
export {fixedWord,jointState,commitStep,terminalPass,rrbrScreen,minimumTerminalQueries};
