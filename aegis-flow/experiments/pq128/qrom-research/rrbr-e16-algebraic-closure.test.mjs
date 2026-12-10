import test from 'node:test';
import {nativeNumerators,maskBudget,closure} from './rrbr-e16-algebraic-closure.mjs';
function req(v,e){if(!v)throw Error(e);}
function privacyToyChecks(){
 // F5; H=F5^*, n=4, extension alpha^2=2. At x=0 and x=alpha,
 // independent CRT conditions have total base degree 3. Each possible
 // 3-coordinate view occurs 5 times for 5^4 masks, for either witness.
 const mod=x=>((x%5)+5)%5;
 let hist=[new Map(),new Map()],n=0;
 for(let j=0;j<625;j++){let a=Array.from({length:4},(_,i)=>Math.floor(j/5**i)%5);
  // R(0)=a0, R(alpha)=(a0+2a2)+(a1+2a3)alpha.
  // Z_H(0)=-1, Z_H(alpha)=3. Add witnesses P0=0 or 1.
  for(let w=0;w<2;w++){let key=[mod(w-a[0]),mod(w+3*(a[0]+2*a[2])),mod(3*(a[1]+2*a[3]))].join();
   hist[w].set(key,(hist[w].get(key)||0)+1);n++;}
 }
 req(hist[0].size===125&&hist[1].size===125,"RANK");
 for(const [k,c] of hist[0]){req(c===5&&hist[1].get(k)===5,"UNIFORM");n++;}
 // At a trace-domain point Z_H=0, no masking at all.
 req(mod(1**4-1)===0,"DOMAIN");n++;
 const x=maskBudget({maskHeight:4096,queryCount:768,extensionDegree:16,pointCount:2});req(x.maxBaseLinearConditions===800&&x.remainingMaskDimension===3296&&x.upstreamBudgetPass,"NATIVE_MASK");n++;
 return n;
}
test('fixed-point mask CRT marginal',()=>req(privacyToyChecks()===1377,"CHECKS"));
test('shape schema arithmetic, illustrative inputs only',()=>{
 const s={gates:3062634,wires:3062706,trace_rows:4194304,lde_rows:67108864,folds:23,interactions:4,packed_lookups:1,constraints:48,full_selector_degree:8,quotient_chunks:16,gamma_terms:668,extension:16,queries:768,random_codewords:16,coverage_K:14680064,mask_height:4194304,max_points_per_matrix:2};
 const x=nativeNumerators(s);req(x.lookupNumerator===18376234n,"LOOKUP");req(closure(s).algebraicTermsBelowTerminal,"SCREEN");
});
