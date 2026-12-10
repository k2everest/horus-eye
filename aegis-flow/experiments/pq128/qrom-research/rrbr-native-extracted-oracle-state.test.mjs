import test from 'node:test';
import {fixedWord,jointState,commitStep,terminalPass,rrbrScreen,minimumTerminalQueries} from './rrbr-native-extracted-oracle-state.mjs';
function req(v,e){if(!v)throw Error(e);}
function toyField(p){const mod=x=>((x%p)+p)%p;return {p,mod,evalPoly:(a,x)=>a.reduceRight((s,c)=>mod(s*x+c),0)};}
function bruteDecode(F,xs,values,d,t){
 let found=null;
 for(let j=0;j<F.p**d;j++){const a=Array.from({length:d},(_,i)=>Math.floor(j/F.p**i)%F.p);if(xs.filter((x,i)=>F.evalPoly(a,x)!==values[i]).length<=t){req(found===null,"NONUNIQUE");found=a;}}
 return found;
}
function checks(){
 let n=0;const F=toyField(5),xs=[1,2,3,4],top=4,K=1;
 // Exhaust all fixed words and single-position commitment changes, all masks <=K.
 for(let z=0;z<625;z++){const w=Array.from({length:4},(_,i)=>Math.floor(z/5**i)%5);
  for(let mask=0;mask<16;mask++){const bad=Array.from({length:4},(_,i)=>Boolean(mask&(1<<i)));if(bad.filter(Boolean).length>K)continue;
   const pre=jointState(F,{top,K,words:[{xs,values:w,degree:2}],bad,decode:bruteDecode});
   const changed=w.slice();changed[z%4]=(changed[z%4]+1)%5;const b=commitStep(bad,w,changed);
   const post=jointState(F,{top,K,words:[{xs,values:changed,degree:2}],bad:b,decode:bruteDecode});
   req(pre.state||!post.state,"PROVER_REVIVAL");n++;
  }
 }
 for(let mask=0;mask<16;mask++){const bad=Array.from({length:4},(_,i)=>Boolean(mask&(1<<i)));let count=0;
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)if(terminalPass(bad,[i,j]))count++;
  req(count===(4-bad.filter(Boolean).length)**2,"TERMINAL");n++;
 }
 const original=[null,2,3,4],snapshot=fixedWord(original);original[0]=4;req(snapshot[0]===0&&Object.isFrozen(snapshot),"SNAPSHOT");n++;
 const N=1n<<26n,common={top:N,folds:23,lookupNumerator:1n<<48n,aliNumerator:1n<<16n,oodNumerator:1n<<31n,gammaNumerator:1n<<56n};
 req(minimumTerminalQueries(N,64,128)===727,"MINIMUM");n++;
 req(minimumTerminalQueries(N,128,1)===729,"WORK_FACTOR_MINIMUM");n++;
 const e8=rrbrScreen({...common,extension:8,queries:320}),e16=rrbrScreen({...common,extension:16,queries:768});
 req(!e8.componentPass&&e16.componentPass,"PROFILE_SCREEN");n++;
 req(e16.terms.terminal.n*e16.worst.d===e16.worst.n*e16.terms.terminal.d,"MAX");n++;
 return n;
}
test('fixed oracle, prover monotonicity, terminal counts and exact budgets',()=>req(checks()===3146,'CHECK_COUNT'));
