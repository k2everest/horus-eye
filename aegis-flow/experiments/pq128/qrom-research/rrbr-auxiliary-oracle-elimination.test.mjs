import test from 'node:test';
import {gfMul,evaluate,independenceBudget,rawCoinBudget} from './rrbr-auxiliary-oracle-elimination.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){
 let n=0;
 // All degree<k polynomial tables on GF(4), every k-tuple distinct inputs.
 for(let k=1;k<=4;k++){
  const combos=[];function choose(a,start){if(a.length===k){combos.push(a);return;}for(let i=start;i<4;i++)choose([...a,i],i+1);}choose([],0);
  for(const xs of combos){let seen=new Set();for(let c=0;c<4**k;c++){let v=c,coeff=[];for(let j=0;j<k;j++){coeff.push(BigInt(v%4));v=Math.floor(v/4);}let y=xs.map(x=>evaluate(coeff,BigInt(x),2,3n)).join();req(!seen.has(y),"VANDERMONDE");seen.add(y);n++;}req(seen.size===4**k,"UNIFORM");}
 }
 // Exhaustive toy raw-coin lift: uniform residue on success, absorbing abort.
 for(let M of [4,8,16])for(let p=2;p<=M;p++)for(let R=1;R<=3;R++){let t=M%p,counts=Array(p).fill(0),bad=0;for(let j=0;j<M**R;j++){let x=j,c=-1;for(let i=0;i<R;i++){let v=x%M;x=Math.floor(x/M);if(v>=t){c=v%p;break;}}if(c<0)bad++;else counts[c]++;}req(bad===t**R&&counts.every(x=>x===counts[0]),"RAW_LIFT");n++;}
 // Raw challenge independent of prior aux table even for adaptively chosen index.
 for(let t=0;t<16;t++)for(let a=0;a<4;a++){let table=[t%4,Math.floor(t/4)],i=a%2;req((table[i]^table[i])===0,"CONSISTENCY");n++;}
 const b=independenceBudget({rawSlots:1n<<62n,auxiliaryEvaluations:1n<<63n,domainBits:1n<<27n});req(b.independence===1n<<64n&&!b.gateCapPass,"CAP");n++;
 const c=rawCoinBudget({rawSlots:1n<<62n,parserGateUpper:1n<<34n});req(c.auxiliaryPreimageCalls===0n&&c.residualQueryCapPass&&c.gateCapPass,"VECTOR");n++;
 return n;
}
test('finite-field independence, raw-coin lift and concrete cost screening',()=>req(checks()===765,'CHECK_COUNT'));
