// Exact toy coherent routing and finite-domain linear-scan gate screen.
function req(v,e){if(!v)throw Error(e);}
function lg(x){req(typeof x==="bigint"&&x>0n,"POS");return x===1n?0n:BigInt((x-1n).toString(2).length);}
function simulationBudget({Q,addressBits=1n<<28n,valueBits=1n<<19n,reserve=1n<<127n}){
 for(const x of [Q,addressBits,valueBits,reserve])req(typeof x==="bigint"&&x>=0n,"INPUT");
 req(Q<=1n<<128n&&addressBits>=1n&&valueBits>=1n,"SHAPE");
 const rankBits=lg(Q+2n),recordBits=1n+addressBits+valueBits;
 // Per route, two compute/uncompute scans + swap/shift; both directions.
 // Padded fixed width. Count elementary Clifford+T, including Toffoli decomposition.
 const perCell=4096n*(recordBits+rankBits+1n);
 const local=4096n*(valueBits+1n);
 const scanCells=Q*(Q+1n)/2n;
 const gates=perCell*scanCells+Q*local;
 return {Q,rankBits,recordBits,perCell,local,scanCells,gates,qubits:Q*recordBits+8n*(recordBits+rankBits+1n),fits:gates<=reserve,exactFiniteDomainConditional:true,fullNativeGateCertificate:false};
}
function maxQueries(addressBits,valueBits,reserve){let lo=0n,hi=(1n<<128n)+1n;while(hi-lo>1n){let m=(lo+hi)/2n;if(simulationBudget({Q:m,addressBits,valueBits,reserve}).fits)lo=m;else hi=m;}return lo;}
function extractLocal(D,x){const rank=D.filter(([a])=>a<x).length,found=D[rank]?.[0]===x;return {rest:found?D.filter(([a])=>a!==x):D.slice(),local:found?D[rank][1]:null,rank};}
function insertLocal(D,x,v){req(!D.some(([a])=>a===x),"DUP");const rank=D.filter(([a])=>a<x).length;return v===null?D.slice():[...D.slice(0,rank),[x,v],...D.slice(rank)];}
function S(v,M){const sum=v.slice(0,M).reduce((a,b)=>a+b,0),u=sum/Math.sqrt(M),c=(v[M]-u)/Math.sqrt(M);return [...v.slice(0,M).map(x=>x+c),u];}
function localPhase(v,k,M){let a=S(v,M);for(let y=0;y<M;y++){let t=y&k,par=0;while(t){par^=t&1;t>>=1;}if(par)a[y]=-a[y];}return S(a,M);}
function encode(a,M){return a.reduceRight((s,v)=>s*(M+1)+v,0);}
function decode(i,L,M){return Array.from({length:L},()=>{let v=i%(M+1);i=Math.floor(i/(M+1));return v;});}
function transform(state,x,L,M,fn){let out=Array(state.length).fill(0);for(let i=0;i<state.length;i++){let a=decode(i,L,M);if(a[x]!==0)continue;let ids=Array.from({length:M+1},(_,v)=>{let z=a.slice();z[x]=v;return encode(z,M);});let vals=fn(ids.map(j=>state[j]));ids.forEach((j,k)=>out[j]=vals[k]);}return out;}
function sparseUpdate(state,x,k,L,M){let out=Array(state.length).fill(0);for(let i=0;i<state.length;i++){if(Math.abs(state[i])<1e-18)continue;let a=decode(i,L,M),D=a.flatMap((v,j)=>v===M?[]:[[j,v]]),{rest,local}=extractLocal(D,x);let v=Array(M+1).fill(0);v[local===null?M:local]=1;let z=localPhase(v,k,M);for(let y=0;y<=M;y++){let d=insertLocal(rest,x,y===M?null:y),b=Array(L).fill(M);for(let [j,w] of d)b[j]=w;out[encode(b,M)]+=state[i]*z[y];}}return out;}
export {simulationBudget,maxQueries,extractLocal,insertLocal,S,localPhase,encode,decode,transform,sparseUpdate};
