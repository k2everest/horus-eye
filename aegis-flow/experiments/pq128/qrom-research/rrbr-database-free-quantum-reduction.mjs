// Database-free patch reference: external fixed ideal oracle, not a random-function simulator.
function req(v,e){if(!v)throw Error(e);}
function width(v,b){return typeof v==="bigint"&&v>=0n&&v<(1n<<BigInt(b));}
function makePatch(H,a,b){req(typeof H==="function"&&Number.isInteger(a)&&a>=1&&a<=1024&&Number.isInteger(b)&&b>=1&&b<=1024,"SHAPE");const patches=new Map();let reads=0;return {set(x,y){req(width(x,a)&&width(y,b),"WORD");if(!patches.has(x)){let old=H(x);req(width(old,b),"ORACLE");patches.set(x,{old,delta:old^y});reads++;}else{let p=patches.get(x);p.delta=p.old^y;}},xor(x,z){req(width(x,a)&&width(z,b),"WORD");let v=H(x);req(width(v,b),"ORACLE");return z^v^(patches.get(x)?.delta??0n);},delta(x){return patches.get(x)?.delta??0n;},reads(){return reads;},size(){return patches.size;}};}
function factorial(n){let f=1n;for(let i=2n;i<=BigInt(n);i++)f*=i;return f;}
function log2(n){req(typeof n==="bigint"&&n>0n,"LOG");let k=Math.max(0,n.toString(2).length-53);return Math.log2(Number(n>>BigInt(k)))+k;}
function patchBudget({q,r,a,b,reserve=1n<<127n}){for(let x of [q,r,a,b,reserve])req(typeof x==="bigint"&&x>=0n,"INPUT");req(q<=1n<<128n&&r<=q&&a>0n&&b>0n,"SHAPE");
 // Equality with fixed classical address: compute/uncompute AND chain.
 // Controlled XOR of constant delta; loose elementary gate envelope.
 const gates=q*r*(64n*a+4n*b+128n)+r*(64n*(a+b)+128n);
 return {gates,baseQueries:q+r,patchCount:r,patchBits:r*(a+b),fits:gates<=reserve,externalOracleCostIncluded:false,extractorConstructed:false};}
function mrScreen(q,r,N=1n<<26n,K=7n*N/32n,samples=768n){req(typeof q==="bigint"&&q>=0n&&Number.isInteger(r)&&r>=1&&r<=128&&N>K+1n&&samples>0n,"INPUT");const lossNumerator=(2n*q+BigInt(r)+1n)**BigInt(2*r),lossDenominator=factorial(r);
 const errorNumerator=(N-K-1n)**samples,errorDenominator=N**samples;
 const num=lossNumerator*errorNumerator,den=lossDenominator*errorDenominator;
 return {lossNumerator,lossDenominator,conditionalLossBits:log2(lossNumerator)-log2(lossDenominator),terminalBits:log2(errorDenominator)-log2(errorNumerator),residualBits:Math.max(0,log2(den)-log2(num)),isolatedPass:(num<<128n)<=den,additiveErrorExcluded:true,applicableToNativeProof:false};}
function completeToy(root,D){return D.has(root)?D.get(root):[0,0];}
export {makePatch,patchBudget,mrScreen,completeToy};
