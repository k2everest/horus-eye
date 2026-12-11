import test from 'node:test';
import {digitProfile,grid,dualScreen,negacyclic} from './rrbr-concrete-lwe-parameter-optimization.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){let n=0;for(let k=2;k<=4;k++)for(let b=1;b<=k;b++){
 let q=2**k,R=2**b;
 // Exact collision for one coefficient diff of valuation j; for arbitrary
 // row differences min valuation gives image ideal 2^j Z_q.
 for(let x=1;x<R;x++){let j=0,y=x;while(y%2===0){j++;y/=2;}let count=0;for(let a=0;a<q;a++)if((x*a)%q===0)count++;req(count===2**j,"IDEAL");n++;}
 // Pair probability of equal residues mod 2^j for independent digits.
 for(let j=1;j<=b;j++){let c=0;for(let x=0;x<R;x++)for(let y=0;y<R;y++)if((x-y)%2**j===0)c++;req(c*2**j===R*R,"VALUATION");n++;}
 }
 // Exhaustive chi squared averaged over all 2-row, one-column matrices.
 for(let q of [4,8])for(let b of [1,2]){let R=2**b,den=R**4,sum=0;for(let a=0;a<q;a++)for(let c=0;c<q;c++){let bins=Array(q).fill(0);for(let x=0;x<R;x++)for(let y=0;y<R;y++)bins[(a*x+c*y)%q]++;sum+=q*bins.reduce((s,x)=>s+x*x,0)-den;}
 // compare exact rational sum to bound
 let bound=0;for(let j=1;j<b;j++)bound+=2**(-j*(2-1));bound+=q/2**(b*2);req(sum/(q*q*den)<=bound+1e-12,"CHI");n++;}
 const old=digitProfile(),best=grid()[0];req(old.m===114832n&&old.correct,"BASE");n++;req(best.correct&&best.keyBits<old.keyBits,"OPT");n++;
 // x+1 nonunit mod2 in power-of-two negacyclic ring, so coefficient
 // binary polynomial masks do not inherit plain universal hashing.
 for(let d of [2,4,8]){let a=Array(d).fill(0);a[0]=a[1]=1;req(negacyclic(a,Array(d).fill(1),2).every(x=>x===0),"RING_NONUNIT");n++;}
 req(dualScreen(old).heuristicOnly,"HEURISTIC");return n+1;}
test('digit masks, ring obstruction and parameter screens',()=>req(checks()===70,"COUNT"));
