// Uniform field-operation envelope and conditional resource allocation.
function req(x,e){if(!x)throw Error(e);}
function lg(n){req(typeof n==="bigint"&&n>0n,"POSITIVE");return n===1n?0n:BigInt((n-1n).toString(2).length);}
function max(a,b){return a>b?a:b;}
function ntt(n){req(n>0n&&(n&(n-1n))===0n,"NTT");let h=lg(n);return 2n*n*h+n+124n*h+62n;}
function product(L){return max(32n*L,3n*ntt(2n*L)+2n*L);}
function division(L){let b=62n;for(let m=2n;m<=L;m*=2n)b+=2n*product(m)+m+1n;return max(64n*L+62n,b+2n*product(L)+2n*L);}
function half(s){let L=4n*s,P=product(L),D=division(L);return s<=32n?32n*(D+2n*P+4n*L):2n*half(s/2n)+14n*P+D+16n*L;}
function scalar(N){req(N>=32n&&N<=1n<<26n&&(N&(N-1n))===0n,"DOMAIN");let L=4n*N;return half(N)+4n*product(L)+2n*division(L)+2n*ntt(N)+16n*L+512n;}
function budget(N,A){req(typeof A==="bigint"&&A>=0n&&A<=1n<<32n,"ATTEMPTS");let pair=2n*scalar(N)+2n*ntt(N)+2n*ntt(N/16n)+8n*N;return {scalar:scalar(N),pair,primitiveGates:1n<<23n,arithmeticPrimitiveGates:pair*(1n<<23n)*A};}
function join(N,A,R){req(typeof R==="bigint"&&R>=0n&&R<=1n<<128n,"RECORDS");req(N>=32n&&N<=1n<<26n&&(N&(N-1n))===0n&&A>=0n&&A<=1n<<32n,"GEOMETRY");let M=1n<<lg(max(1n,R+A*N)),h=lg(M),stages=lg(N)-2n,w=4096n,C=M*h*(h+1n)/4n;return {M,stages,comparators:C,gateEnvelope:64n*stages*(2n*C*32n*w+M*128n*w)};}
function allocation({N,A,R,adversary=null,verifier=null,oracle=null,other=null}){let a=budget(N,A),d=join(N,A,R),known=a.arithmeticPrimitiveGates+d.gateEnvelope,missing=[],total=known;for(let [k,v] of Object.entries({adversary,verifier,oracle,other})){if(v===null){missing.push(k);continue;}req(typeof v==="bigint"&&v>=0n,"GATES");total+=v;}return {a,d,known,knownFits:known<=1n<<128n,total:missing.length?null:total,missing,conditionalAllocationPass:!missing.length&&total<=1n<<128n,fullGateCertificate:false,pq128Demonstrated:false};}
export {ntt,product,division,half,scalar,budget,join,allocation};
