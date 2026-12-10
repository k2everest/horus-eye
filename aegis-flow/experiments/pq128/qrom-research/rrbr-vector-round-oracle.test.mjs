import test from 'node:test';
import {vectorBudget,coordinate} from './rrbr-vector-round-oracle.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){
 let n=0;
 for(let folds=1;folds<=24;folds++){let s=new Set();for(let j=0;j<8*(5+folds)+320;j++){let c=coordinate(folds,j);req(!s.has(c.join()),"INJECTIVE");s.add(c.join());n++;}req(coordinate(folds,s.size)===null,"END");}
 // Enumerate every retry vector for toy moduli, verify equal successful counts.
 for(const M of [4,8,16])for(let p=2;p<=M;p++)for(let R=1;R<=3;R++){let counts=Array(p).fill(0),fail=0,t=M%p;for(let j=0;j<M**R;j++){let x=j,result=-1;for(let r=0;r<R;r++){let v=x%M;x=Math.floor(x/M);if(v>=t){result=v%p;break;}}if(result===-1)fail++;else counts[result]++;}
 req(fail===t**R&&counts.every(x=>x===counts[0]),"CONDITIONAL_UNIFORM");n++;}
 const b=vectorBudget({queries:1n<<64n});req(b.threshold===663890614n&&b.rawVectorCalls===1n<<65n,"BUDGET");n++;
 req(vectorBudget({queries:0n}).squaredNumerator===0n,"ZERO");n++;
 return n;
}
test('round coordinate injection, exhaustive toy uniformity and rejection hybrid',()=>req(checks()===11117,'CHECK_COUNT'));
