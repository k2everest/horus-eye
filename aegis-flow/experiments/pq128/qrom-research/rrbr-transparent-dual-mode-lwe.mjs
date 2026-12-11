// Actual multi-message Regev algebra, small experiment cap. Caller RNG must be independent uniform; test RNG insecure. NOT production.
function req(v,e){if(!v)throw Error(e);}
function params(p){const {n,l,m,q,B}=p;req([n,l,m,q,B].every(Number.isSafeInteger)&&n>0&&l>0&&m>0&&B>=1&&q>=4&&q<=2**24&&Number.isInteger(Math.log2(q))&&m*B<q/4,"PARAMS");req(m*(n+l)<=200000,"EXPERIMENT_CAP");return p;}
function mod(x,q){return ((x%q)+q)%q;}
function sample(rng,q){let x=rng(q);req(Number.isSafeInteger(x)&&x>=0&&x<q,"RNG");return x;}
function matrix(r,c,q,rng){return Array.from({length:r},()=>Array.from({length:c},()=>sample(rng,q)));}
function validMatrix(M,r,c,q){return Array.isArray(M)&&M.length===r&&M.every(x=>Array.isArray(x)&&x.length===c&&x.every(v=>Number.isSafeInteger(v)&&v>=0&&v<q));}
function publicKey(p,M){params(p);req(validMatrix(M,p.m,p.n+p.l,p.q),"PUBLIC_KEY");return M.map(r=>r.slice());}
function hideSetup(p,rng){params(p);return publicKey(p,matrix(p.m,p.n+p.l,p.q,rng));}
function extractSetup(p,rng){params(p);const {n,l,m,q,B}=p,A=matrix(m,n,q,rng),S=matrix(n,l,q,rng);const M=A.map(row=>[...row,...Array.from({length:l},(_,j)=>{let z=0;for(let k=0;k<n;k++)z=mod(z+row[k]*S[k][j],q);let e=0;for(let k=0;k<B;k++)e+=sample(rng,2)-sample(rng,2);return mod(z+e,q);})]);return {pp:publicKey(p,M),td:S};}
function bits(v,n){return Array.isArray(v)&&v.length===n&&v.every(x=>x===0||x===1);}
function commit(p,M,w,r){params(p);const {n,l,m,q}=p;req(validMatrix(M,m,n+l,q)&&bits(w,l)&&bits(r,m),"OPENING");let c=Array(n+l).fill(0);for(let i=0;i<m;i++)if(r[i])for(let j=0;j<n+l;j++)c[j]=mod(c[j]+M[i][j],q);for(let j=0;j<l;j++)c[n+j]=mod(c[n+j]+w[j]*q/2,q);return c;}
function openingValid(p,M,c,w,r){try{return Array.isArray(c)&&c.length===p.n+p.l&&commit(p,M,w,r).every((v,i)=>v===c[i]);}catch{return false;}}
function extract(p,S,c){params(p);const {n,l,q}=p;req(validMatrix(S,n,l,q)&&Array.isArray(c)&&c.length===n+l&&c.every(v=>Number.isSafeInteger(v)&&v>=0&&v<q),"CIPHERTEXT");return Array.from({length:l},(_,j)=>{let d=c[n+j];for(let k=0;k<n;k++)d=mod(d-c[k]*S[k][j],q);return d>q/4&&d<3*q/4?1:0;});}
function sizing({n=2048n,l=2720n,logq=24n,noise=32n,entropySlack=400n,witnessBits=2720n,transactions=1n<<32n}={}){
for(let v of [n,l,logq,noise,entropySlack,witnessBits,transactions])req(typeof v==="bigint"&&v>=0n,"INPUT");
req(n>0n&&l>0n&&logq>=2n&&logq<=24n&&noise>0n&&entropySlack%2n===0n&&witnessBits>0n&&transactions>0n&&transactions<=1n<<32n,"SHAPE");
const q=1n<<logq,m=(n+l)*logq+entropySlack,blocks=(witnessBits+l-1n)/l;
return {n,l,q,m,noise,entropySlack,blocks,keyBits:m*(n+l)*logq,ctBits:blocks*(n+l)*logq,randomBits:blocks*m,subsetSumTerms:blocks*m*(n+l),correctForAllBinaryOpenings:m*noise<q/4n,hidingDistancePerMessageBits:1n+entropySlack/2n,chosenMessagePairDistanceBits:entropySlack/2n,lifetimeHidingNumerator:transactions*blocks,lifetimeHidingDenominator:1n<<(entropySlack/2n),lweColumnHybridMultiplier:l,hardnessCertified:false,setupTranscriptCertified:false,pq128Demonstrated:false};}
export {hideSetup,extractSetup,publicKey,commit,openingValid,extract,sizing,validMatrix,mod};
