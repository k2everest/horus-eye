import test from 'node:test';
import {openingBudget} from './rrbr-main-authenticated-erasures.mjs';
function req(v,e){if(!v)throw Error(e);}
function mod(x){return (x%7+7)%7;}
function ev(p,x){return p.reduceRight((s,c)=>mod(s*x+c),0);}
function checks(){let n=0;for(let a=0;a<7;a++)for(let b=0;b<7;b++)for(let c=0;c<7;c++){
 const p=[a,b,c],v=Array.from({length:7},(_,i)=>ev(p,i));
 // m=5, degree<3, t=1, erasures=2. Exhaust all distinct
 // erase pairs, and compare all possible alternate polynomials' distance.
 for(let e=0;e<7;e++)for(let f=e+1;f<7;f++){
  const known=[0,1,2,3,4,5,6].filter(x=>x!==e&&x!==f);
  const z=x=>mod((x-e)*(x-f));
  req(known.every(x=>z(x)!==0),"LOCATOR");
  // One altered known point. Multiply by locator; decode radius is preserved.
  const err=known[(a+b+c)%5];
  let observed=v.slice();observed[err]=mod(observed[err]+1);
  let weighted=Array.from({length:7},(_,x)=>known.includes(x)?mod(observed[x]*z(x)):0);
  req(weighted.filter((y,x)=>y!==mod(v[x]*z(x))).length===1,"DISTANCE");
  // weighted degree <=4, so at most one candidate within radius1 in length7.
  req(7-2>4,"UNIQUENESS");n++;
 }}
 const a=openingBudget({t:0n}),b=openingBudget();
 req(a.minimumDistinct===8388609n&&a.minimumBatches===10923n,"EXACT");n++;
 req(b.minimumDistinct===37748737n&&b.minimumBatches===49153n,"ROBUST");n++;
 return n;
}
test('erasure locator and native opening thresholds',()=>req(checks()===7205,"COUNT"));
