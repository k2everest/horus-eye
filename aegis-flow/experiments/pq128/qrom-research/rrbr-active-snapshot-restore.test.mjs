import test from 'node:test';
import {activeSnapshotBudget} from './rrbr-active-snapshot-restore.mjs';
function req(x,e){if(!x)throw Error(e);}
function matrix(N){const c=Array.from({length:N},(_,i)=>i%2?1:-1),Q=Array.from({length:N+1},()=>Array(N+1).fill(0));for(let i=0;i<N;i++){Q[i][N]=Q[N][i]=c[i]/Math.sqrt(N);for(let j=0;j<N;j++)Q[i][j]=(i===j?c[i]:0)+(1-c[i]-c[j])/N;}return Q;}
function applyQ(Q,v){return Q.map(row=>Array.from({length:v[0].length},(_,k)=>row.reduce((s,x,j)=>s+x*v[j][k],0)));}
function copy(v,labels){return v.map((row,i)=>row.map((_,k)=>row[k^(labels[i]<<2)]));}
function read(v,labels=null){return v.map((row,i)=>row.map((_,k)=>{const label=labels?labels[i]:k>>2;const toggle=(label&1)?1:0;const phase=(label&2)&&((k>>1)&1)?-1:1;return phase*row[k^toggle];}));}
function dist(a,b){return Math.sqrt(a.reduce((s,r,i)=>s+r.reduce((t,x,j)=>t+(x-b[i][j])**2,0),0));}
function norm(v){return Math.sqrt(v.reduce((s,r)=>s+r.reduce((t,x)=>t+x*x,0),0));}
function physicalDefect(v){const N=v.length-1;return Math.sqrt(v[0].reduce((s,_,k)=>s+v.slice(0,N).reduce((t,r)=>t+r[k],0)**2/N,0));}
function checks(){
 let count=0;
 for(const N of [8,16,32,64]){const Q=matrix(N);
 for(let m=1;m<=N/2;m*=2){const labels=Array.from({length:N+1},(_,i)=>i<m?1+i%3:0);
 for(let seed=1;seed<=5;seed++){
  const v=Array.from({length:N+1},(_,i)=>Array.from({length:16},(_,k)=>k<4?Math.sin((i+1)*(k+seed+1)):0));const a=norm(v);for(const r of v)for(let k=0;k<16;k++)r[k]/=a;
  // Direct exact active read intertwinement on coherent zero-record state.
  req(dist(read(copy(v,labels)),copy(read(v,labels),labels))<1e-12,"ACTIVE_READ_IDENTITY");
  // Several hash/read alternations with adversary target coherently entangled.
  let E=copy(v,labels),F=v;
  for(let j=0;j<3;j++){E=read(E);F=read(F,labels);E=applyQ(Q,E);F=applyQ(Q,F);}
  const diff=dist(E,copy(F,labels)),eta=3*(Math.sqrt(12*m/N)+6*m/N);
  req(diff<=eta+1e-10,"ACTIVE_HYBRID");
  const prob=w=>w.reduce((s,r)=>s+r.reduce((t,x,k)=>t+((k&1)?x*x:0),0),0);
  req(Math.abs(Math.sqrt(prob(E))-Math.sqrt(prob(F)))<=Math.min(1,eta)+1e-10,"EVENT_METRIC");
  // Physical local input: remove uniform ordinary component independently per target.
  const u=v.map(r=>r.slice());for(let k=0;k<16;k++){const avg=u.slice(0,N).reduce((s,r)=>s+r[k],0)/N;for(let i=0;i<N;i++)u[i][k]-=avg;}
  const nu=norm(u);for(const r of u)for(let k=0;k<16;k++)r[k]/=nu;
  req(physicalDefect(u)<1e-12&&physicalDefect(read(u,labels))<=2*Math.sqrt(m/N)+1e-10,"DEFECT_CONTROL");
  count++;
 }}}
 // Explicit obstruction to comparing a read-enabled game with a no-read game.
 const x=Array.from({length:9},(_,i)=>Array.from({length:16},(_,k)=>i===0&&k===0?1:0));const labels=[1,0,0,0,0,0,0,0,0];
 req(dist(read(copy(x,labels)),copy(x,labels))>1,"NO_READ_OBSTRUCTION");count++;
 const args={hashQueries:1n<<128n,rootCeiling:224n,forwardHashes:89808n};
 const p=activeSnapshotBudget({...args,readSlots:0n}),a=activeSnapshotBudget({...args,readSlots:28n}),b=activeSnapshotBudget({...args,readSlots:1n<<128n});
 req(p.physicalDefectAmplitude===0n&&a.physicalDefectAmplitude>0n&&a.jointSquared>=p.jointSquared&&b.jointSquared===b.squaredDenominator,"BUDGET_MONOTONIC");count++;
 const z=activeSnapshotBudget({hashQueries:0n,rootCeiling:224n,readSlots:100n});
 req(z.jointSquared===0n,"EMPTY_ORACLE");count++;
 return count;
}
test('active read intertwinement, adaptive hybrid, physical defect and exact budget',()=>req(checks()===93,'CHECK_COUNT'));
