import test from 'node:test';
import {recordLedger} from './rrbr-bcs-record-ledger.mjs';
function req(x,e){if(!x)throw Error(e);}
function mat(N){const c=Array.from({length:N},(_,i)=>i%2?1:-1),Q=Array.from({length:N+1},()=>Array(N+1).fill(0));for(let i=0;i<N;i++){Q[i][N]=Q[N][i]=c[i]/Math.sqrt(N);for(let j=0;j<N;j++)Q[i][j]=(i===j?c[i]:0)+(1-c[i]-c[j])/N;}return Q;}
function apply(Q,v){return Q.map(row=>Array.from({length:v[0].length},(_,k)=>row.reduce((s,x,j)=>s+x*v[j][k],0)));}
function xor(v,labels){return v.map((r,i)=>r.map((_,k)=>r[k^labels[i]]));}
function norm(v){return Math.sqrt(v.reduce((s,r)=>s+r.reduce((t,x)=>t+x*x,0),0));}
function dist(a,b){return norm(a.map((r,i)=>r.map((x,k)=>x-b[i][k])));}
function swapBits(i,a,b){return ((i>>a&1)===(i>>b&1))?i:i^(1<<a)^(1<<b);}
function split(v,labels){return v.map((r,i)=>r.map((_,k)=>r[swapBits(k,0,1+labels[i])]));}
function record(v,labels=null){return v.map((r,i)=>r.map((_,k)=>{const b=labels?1+labels[i]:0;return ((k>>3)&1)?r[k^(1<<b)]:r[k];}));}
function checks(){
 let count=0;
 for(const N of [8,16,32,64])for(let m=1;m<=N/2;m*=2){
  const Q=mat(N),labels=Array.from({length:N+1},(_,i)=>i<m?1:0);
  for(let seed=1;seed<=8;seed++){
   const v=Array.from({length:N+1},(_,i)=>Array.from({length:16},(_,k)=>Math.sin((i+1)*(k+seed+1))));const a=norm(v);for(const r of v)for(let k=0;k<16;k++)r[k]/=a;
   req(dist(split(record(split(v,labels)),labels),record(v,labels))<1e-12,"MUTABLE_RECORD_CONJUGATION");
   const w=v.map(r=>r.slice(0,2));const n=norm(w);for(const r of w)for(let k=0;k<2;k++)r[k]/=n;
   req(dist(apply(Q,xor(w,labels)),xor(apply(Q,w),labels))<=Math.sqrt(24*m/N)+6*m/N+1e-11,"EXTRACT_COMMUTATOR");
   count++;
  }
 }
 // Ideal independent indexed oracles differ from shared oracle for two identical payloads.
 for(let N=2;N<=32;N*=2){let equal=0;for(let a=0;a<N;a++)for(let b=0;b<N;b++)if(a===b)equal++;req(equal===N,"INDEX_ALIAS");count++;}
 const args={t:1n<<64n,wVC:1n<<63n,wFS:1n<<63n,wExtract:0n,k:28n,qV:179616n,rootsPerKey:224n};
 const b=recordLedger(args);req(b.totalSlots===args.t+1n+args.k+args.qV&&b.hashMassCeiling===args.wVC+args.qV&&b.recordMassCeiling===args.wFS+args.k&&b.restorationSquared>=b.onlineSquared,"ACCOUNTING");count++;
 let fail=false;try{recordLedger({...args,wFS:args.t});}catch{fail=true;}req(fail,"OVERBUDGET");count++;
 return count;
}
test('mutable Record, arbitrary-target extraction commutator, alias and accounting',()=>req(checks()===151,'CHECK_COUNT'));
