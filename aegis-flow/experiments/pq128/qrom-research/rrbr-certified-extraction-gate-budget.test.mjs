import test from 'node:test';
import {scalar,budget,allocation} from './rrbr-certified-extraction-gate-budget.mjs';
function req(x,e){if(!x)throw Error(e);}
function checks(){let count=0;for(let h=5;h<=26;h++){let N=1n<<BigInt(h);req(budget(N,1n).pair>=2n*scalar(N),"PAIR");if(h>5)req(scalar(N)>scalar(N/2n),"MONOTONE");count++;}for(let [N,c] of [[65536n,393677051n],[262144n,1961249035n],[1048576n,9543495723n]]){req(scalar(N)>=c,"MEASURED");count++;}let v=allocation({N:1n<<26n,A:1n<<32n,R:1n<<64n});req(v.knownFits&&v.total===null&&!v.conditionalAllocationPass,"UNKNOWN");count++;req(!allocation({N:1n<<26n,A:1n<<32n,R:1n<<128n}).knownFits,"FULL_Q128");count++;req(!allocation({N:1n<<26n,A:1n,R:1n,adversary:1n<<128n,verifier:0n,oracle:0n,other:0n}).conditionalAllocationPass,"NO_HEADROOM");count++;req(v.d.stages===24n&&v.d.M===1n<<65n,"JOIN");count++;return count;}
test('conditional resource ledger and uniform arithmetic envelope',()=>req(checks()===29,"COUNT"));
