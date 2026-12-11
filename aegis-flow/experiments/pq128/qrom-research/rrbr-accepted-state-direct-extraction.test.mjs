import test from 'node:test';
import {tail,conditionalTail,cap,needRounds,restoreTree,sumOuter,leakageExample} from './rrbr-accepted-state-direct-extraction.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){let n=0;for(let p of [0,.0001,.01,.1,.25,.5,.7,.99,1]){let C=sumOuter([[1,0]]),v=[Math.sqrt(p),Math.sqrt(1-p)],P=sumOuter([v]);for(let T=0;T<=8;T++){let f=restoreTree(v,C,P,T);if(p>0)req(Math.abs(f-conditionalTail(p,T))<1e-10,"TAIL");req(Math.abs(p*f-tail(p,T))<1e-10,"WEIGHTED");n++;}}
 for(let T of [0,1,2,5,16,64,128,1000])for(let j=0;j<=1000;j++){req(tail(j/1000,T)<=1/(2*(T+1))+1e-14,"ENVELOPE");n++;}
 for(let T=0;T<=10;T++){let r=leakageExample(T);req(Math.abs(r.unmeasured-2**(-T-1))<1e-9,"NO_READ");req(Math.abs(r.measured-(.5+.5*r.unmeasured))<1e-9,"LEAK");n++;}
 let T=needRounds(1n<<32n,130n),b=cap({rounds:T});req(b.singleRestoreLifetimePass&&!b.gateCapPass&&!b.queryCapPass,"NATIVE_CAP");n++;req(!cap({rounds:T-1n}).singleRestoreLifetimePass,"MIN");n++;return n;}
test('accepted-state direct repair and measurement leakage obstruction',()=>req(checks()===8102,"COUNT"));
