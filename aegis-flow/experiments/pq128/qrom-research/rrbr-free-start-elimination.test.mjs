import test from 'node:test';
import {freeStartBudget,exceptional,allowedTransition} from './rrbr-free-start-elimination.mjs';
function req(v,e){if(!v)throw Error(e);}
function rawLabel(address,records,seed,width,depth){
 const inv=new Map();for(const {input,output} of records){const old=inv.get(output);if(old===undefined||input<old)inv.set(output,input);}
 const walk=[],candidates=[],seen=new Set();let cur=address,stop="depth";
 for(let i=0;i<depth;i++){if(seen.has(cur)){stop="cycle";break;}seen.add(cur);walk.push(cur);if(cur.startsWith(seed))candidates.push(walk.slice().reverse());if(cur.length<2*width){stop="short";break;}const p=inv.get(cur.slice(0,2*width));if(p===undefined){stop="missing";break;}cur=p;}
 return JSON.stringify({walk,candidates,stop});
}
function queryMatrix(N){const c=Array.from({length:N},(_,i)=>i%2?1:-1),q=Array.from({length:N+1},()=>Array(N+1).fill(0));for(let i=0;i<N;i++){q[i][N]=q[N][i]=c[i]/Math.sqrt(N);for(let j=0;j<N;j++)q[i][j]=(i===j?c[i]:0)+(1-c[i]-c[j])/N;}return q;}
function mul(a,b){return a.map(r=>b[0].map((_,j)=>r.reduce((s,x,k)=>s+x*b[k][j],0)));}
function polarReference(N,E){
 const Q=queryMatrix(N),J=Array.from({length:N+1},(_,i)=>i).filter(i=>!E.has(i)),d=J.length;
 let A=J.map(i=>J.map(j=>Q[i][j]));
 // Only use the numerical sign iteration in a gap regime. The theorem
 // defines sign spectrally also on a nullspace and does not need this iteration.
 for(let i=0;i<18;i++){const cube=mul(mul(A,A),A);A=A.map((r,j)=>r.map((x,k)=>(3*x-cube[j][k])/2));}
 const B=Array.from({length:N+1},()=>Array(N+1).fill(0));
 for(const i of E)B[i][i]=i%2?1:-1;
 for(let i=0;i<d;i++)for(let j=0;j<d;j++)B[J[i]][J[j]]=A[i][j];
 return {Q,B};
}
function checks(){
 let count=0;const toHex=n=>n.toString(16).padStart(2,"0");
 // All allowed transitions preserve labels of persistent active addresses
 // and all other currently recorded inputs (even on colliding databases).
 const fixtures=[[],[{input:"fa01",output:"12"},{input:"1202",output:"34"}],[{input:"1201",output:"34"},{input:"3402",output:"12"}],[{input:"fa01",output:"12"},{input:"0001",output:"12"}]];
 for(const records of fixtures)for(const address of ["fa01","1202","3403","1201","abcd"]){
  const D=records.filter(r=>r.input!==address),active=["fa01","1202","3403","abcd","5601"],E=exceptional({address,active,records:D,width:1});
  const keys=[...new Set([...active,...D.map(r=>r.input)])],values=[null,...Array.from({length:256},(_,i)=>toHex(i))];
  const labels=values.map(y=>keys.map(k=>rawLabel(k,y===null?D:[...D,{input:address,output:y}],"fa",1,12)).join("|"));
  // Partition all 257 values; equality with bottom suffices for complement.
  for(let i=0;i<values.length;i++){if(allowedTransition(null,values[i],E))req(labels[i]===labels[0],"PERSISTENT_LABEL");count++;}
  for(const y of E)for(const z of values){req(allowedTransition(y,z,E)===(y===z),"FREEZE_EXCEPTION");count++;}
 }
 // Direct finite matrices for the protected query, including backward-edge
 // insertion and deletion, and random input vector norm bounds.
 for(const N of [16,32,64])for(let m=1;m<=N/16;m*=2){
  const E=new Set(Array.from({length:m},(_,i)=>i*2)),{Q,B}=polarReference(N,E),BB=mul(B,B);
  for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){
   req(Math.abs(BB[i][j]-(i===j?1:0))<1e-10,"UNITARY");
   if(E.has(i)||E.has(j))req(i===j||B[i][j]===0,"BLOCK_DIAGONAL");
  }
  for(let seed=1;seed<=16;seed++){
   const v=Array.from({length:N+1},(_,i)=>Math.sin((i+1)*seed)),n=Math.hypot(...v);
   const d=Q.map((r,i)=>r.reduce((s,x,j)=>s+(x-B[i][j])*v[j]/n,0));
   req(Math.hypot(...d)<=Math.sqrt(6*m/N)+6*m/N+1e-10,"NORM");count++;
  }
 }
 // A raw child may be erased and reinserted: historical query != active key.
 const active=["1202"],D=[],E=exceptional({address:"fa01",active,records:D,width:1});
 req(!allowedTransition(null,"12",E)&&!allowedTransition("12",null,E),"LATE_LINK_BLOCKED");
 req(allowedTransition(null,"12",exceptional({address:"fa01",active:[],records:[],width:1})),"RELEASED_KEY");count+=2;
 const b=freeStartBudget({slots:1n<<64n,hashMass:1n<<64n});req(b.squaredNumerator<b.squaredDenominator,"BUDGET");count++;
 req(freeStartBudget({slots:0n,hashMass:0n}).squaredNumerator===0n,"ZERO");count++;
 return count;
}
test('protected transition support, finite polar matrices and resource budget',()=>req(checks()===32225,'CHECK_COUNT'));
