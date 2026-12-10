import test from 'node:test';
import {deferredSnapshotBudget} from './rrbr-deferred-snapshot.mjs';
function req(b,e){if(!b)throw Error(e);}
function queryMatrix(N,chi){
 const Q=Array.from({length:N+1},()=>Array(N+1).fill(0));const nontrivial=chi.some(x=>x===-1);
 if(!nontrivial){for(let i=0;i<=N;i++)Q[i][i]=1;return Q;}
 req(chi.reduce((a,b)=>a+b,0)===0,"CHARACTER");
 for(let i=0;i<N;i++){Q[i][N]=Q[N][i]=chi[i]/Math.sqrt(N);for(let j=0;j<N;j++)Q[i][j]=(i===j?chi[i]:0)+(1-chi[i]-chi[j])/N;}return Q;
}
function applyQ(Q,v){const D=Q.length,R=v[0].length;return Array.from({length:D},(_,i)=>Array.from({length:R},(_,k)=>Q[i].reduce((s,a,j)=>s+a*v[j][k],0)));}
function xorCopy(v,labels){return v.map((row,i)=>row.map((_,k)=>row[k^labels[i]]));}
function dist(a,b){return Math.sqrt(a.reduce((s,r,i)=>s+r.reduce((t,x,j)=>t+(x-b[i][j])**2,0),0));}
function runChecks(){
 let count=0;const zero=(D,R)=>Array.from({length:D},()=>Array(R).fill(0));
 // Direct local simulation of the full copy conjugation, not just its formula.
 for(const N of [8,16,32,64]){
  const Q=queryMatrix(N,Array.from({length:N},(_,i)=>i%2?1:-1));
  for(let m=1;m<=N/2;m*=2){
   const labels=Array.from({length:N+1},(_,i)=>i<m?1+(i%3):0);
   for(let seed=1;seed<=7;seed++){
    const v=zero(N+1,4);let s=0;
    for(let i=0;i<=N;i++){v[i][0]=Math.sin(seed*(i+1));s+=v[i][0]**2;}
    for(const r of v)r[0]/=Math.sqrt(s);
    const error=dist(applyQ(Q,xorCopy(v,labels)),xorCopy(applyQ(Q,v),labels));
    req(error<=Math.sqrt(12*m/N)+6*m/N+1e-11,"LOCAL_BOUND");
    req(dist(xorCopy(xorCopy(v,labels),labels),v)<1e-12,"COPY_INVERSE");
    count++;
   }
  }
 }
 // Two commitment checkpoints, each recording a distinct immutable label.
 const N=64,D=N+1,Q=queryMatrix(N,Array.from({length:N},(_,i)=>i%2?1:-1));
 const l1=Array.from({length:D},(_,i)=>i===1?1:0),l2=Array.from({length:D},(_,i)=>i===3?2:0),both=l1.map((x,i)=>x^l2[i]);
 let reference=zero(D,4);reference[N][0]=1;let actual=reference;
 actual=applyQ(Q,actual);reference=applyQ(Q,reference);
 actual=xorCopy(actual,l1);
 let bound=0;
 actual=applyQ(Q,actual);reference=applyQ(Q,reference);bound+=Math.sqrt(12/N)+6/N;
 actual=xorCopy(actual,l2);
 actual=applyQ(Q,actual);reference=applyQ(Q,reference);bound+=Math.sqrt(24/N)+12/N;
 const restored=xorCopy(actual,both),error=dist(restored,reference);
 req(error<=bound+1e-12&&error>0,"GLOBAL_HYBRID");
 const mismatch=restored.reduce((s,r)=>s+r.slice(1).reduce((t,x)=>t+x*x,0),0);
 req(mismatch<=error*error+1e-12,"FINAL_ECHO");
 count++;
 const b=deferredSnapshotBudget({hashQueries:2n**128n,rootCeiling:224n,forwardHashes:89808n});
 req(b.totalHashQueries===2n**128n+179616n&&b.combinedSquaredNumerator>b.restoreSquaredNumerator,"GLOBAL_BUDGET");
 const z=deferredSnapshotBudget({hashQueries:8n,rootCeiling:0n});
 req(z.restoreAmplitudeNumerator===0n&&z.offlineAmplitudeNumerator>0n,"NO_RECORDS");
 const z2=deferredSnapshotBudget({hashQueries:0n,rootCeiling:8n});
 req(z2.combinedAmplitudeNumerator===0n,"NO_QUERIES");
 count+=3;return count;
}
test('direct finite copy/query/echo comparisons and exact budgets',()=>{req(runChecks()===130,'CHECK_COUNT');});
