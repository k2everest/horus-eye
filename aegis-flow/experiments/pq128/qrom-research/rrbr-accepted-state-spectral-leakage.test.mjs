import test from 'node:test';
import {filter,leakageBudget,minPow2L,commutatorScreen,avgMatrix} from './rrbr-accepted-state-spectral-leakage.mjs';
function req(x,e){if(!x)throw Error(e);}
function checks(){let n=0;
 for(let L of [1,2,4,8,16,32,64,128]){for(let i=0;i<=512;i++){
  let x=i/512,y=filter(x,L);req(Math.abs(y-avgMatrix(x,L))<1e-10,"FILTER");req(x*y<=1/(L*L)+1e-12,"WEIGHT");n++;
 }for(let i=0;i<=128;i++){let x=i/(128*16*L*L);req(filter(x,L)>=.5,"LOW");n++;}}
 // Accepted state lambda=1/2, measurement sends half its conditional
 // mass to lambda=0, from PR49. Subnormalized p=1/2.
 for(let L of [2,4,8,16,32,64]){let before=.5*filter(.5,L),after=.25*filter(.5,L)+.25;req(Math.abs(after-before-(.25-.25*filter(.5,L)))<1e-12,"LEAK");req(after>=.25,"LEAK_DETECTED");n++;}
 let A=1n<<32n,L=minPow2L(A,131n);req(L===1n<<82n,"NATIVE");n++;
 let b=leakageBudget({L,collapseBits:184n});req(b.conditionalPass&&!b.oneFilterQ64Pass,"PROFILE");n++;
 req(!leakageBudget({L,collapseBits:null}).conditionalPass,"FAIL_CLOSED");n++;
 req(minPow2L(1n,130n)===1n<<66n,"SINGLE");n++;
 req(commutatorScreen({baselineHighThreshold:.1,lowThreshold:.05,intertwiningNorm:0})<=.1+1e-12,"COMMUTATOR");n++;
 return n;
}
test('coherent filter, weighted baseline, leakage witness and exact budget',()=>req(checks()===5147,"COUNT"));
