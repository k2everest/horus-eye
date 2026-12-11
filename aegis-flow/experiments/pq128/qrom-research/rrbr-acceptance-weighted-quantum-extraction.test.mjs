import test from 'node:test';
import {weightedBudget,grover,average,mixture,independentSearchObstruction,expectedWeighted} from './rrbr-acceptance-weighted-quantum-extraction.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){let n=0;
 for(let L=2;L<=128;L*=2)for(let i=0;i<=500;i++){
  let p=1/(L*L)+(1-1/(L*L))*i/500;
  let direct=0;for(let j=0;j<L;j++)direct+=grover(p,j)/L;
  req(Math.abs(average(p,L)-direct)<1e-9,"AVERAGE");req(mixture(p,L)>=1/8-1e-12,"SUCCESS");n++;
 }
 // Two-dimensional good subspace has several distinct outputs. Grover
 // changes the scalar of |good>, not conditional distribution inside it.
 for(let j=0;j<32;j++){let p=.07,weights=[.2,.3,.5],amp=weights.map(w=>Math.sqrt(w)*Math.sin((2*j+1)*Math.asin(Math.sqrt(p))));let s=amp.reduce((a,x)=>a+x*x,0);if(s>1e-15)req(amp.every((x,i)=>Math.abs(x*x/s-weights[i])<1e-12),"GOOD_COMPONENT");n++;}
 let b=weightedBudget();req(b.L===1n<<81n&&b.repetitions===1440n&&!b.perAttemptQueryCapPass,"PROFILE");n++;
 let q=weightedBudget({continuationQueries:1n<<64n,continuationGates:1n<<64n});req(!q.lifetimeGateCapPass,"CONTINUATION");n++;
 req((7n**8n)*2n<8n**8n,"REPETITION");n++;
 let v=independentSearchObstruction(15n);req(v.weightedFailureLowerDenominator===3844n,"LOWER");n++;
 for(let p of [.0001,.1,.8,1]){let x=expectedWeighted(p,3);req(Math.abs(x.classical-3)<1e-10&&x.idealQuantum<=3+1e-10,"EXPECTED");n++;}
 return n;
}
test('weighted ideal acquisition, conditional accepted outputs and strict cap',()=>req(checks()===3547,"COUNT"));
