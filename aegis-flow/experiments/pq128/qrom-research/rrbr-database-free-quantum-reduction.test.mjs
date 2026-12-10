import test from 'node:test';
import {makePatch,patchBudget,mrScreen,completeToy} from './rrbr-database-free-quantum-reduction.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){let n=0;for(let f=0;f<256;f++){const H=x=>BigInt((f>>(2*Number(x)))&3),p=makePatch(H,2,2);let expected=Array.from({length:4},(_,x)=>H(BigInt(x)));for(let [x,y] of [[1n,3n],[2n,0n],[1n,2n],[0n,1n]]){p.set(x,y);expected[Number(x)]=y;for(let i=0;i<4;i++)for(let z=0;z<4;z++){let u=p.xor(BigInt(i),BigInt(z));req(u===(BigInt(z)^expected[i]),"XOR");req(p.xor(BigInt(i),u)===BigInt(z),"UNITARY");n++;}}req(p.reads()===3&&p.size()===3,"DISTINCT");n++;}
 // Permutation on coherent address/answer amplitude array; preserve phase
 // and interference against explicitly reprogrammed function.
 const H=x=>(x*3n+1n)&3n,p=makePatch(H,2,2);p.set(1n,0n);p.set(3n,2n);
 let a=Array.from({length:16},(_,i)=>(i-7)*((i&1)?-1:1)),u=Array(16).fill(0),v=Array(16).fill(0);
 for(let x=0;x<4;x++)for(let z=0;z<4;z++){u[4*x+Number(p.xor(BigInt(x),BigInt(z)))]=a[4*x+z];let y=x===1?0:x===3?2:Number(H(BigInt(x)));v[4*x+(z^y)]=a[4*x+z];}
 req(u.every((x,i)=>x===v[i]),"COHERENT");n++;
 const D0=new Map(),D1=new Map([[1,[1,0]]]);req(JSON.stringify(completeToy(1,D0))!==JSON.stringify(completeToy(1,D1)),"PREFIX_INSUFFICIENT");n++;
 req(mrScreen(1n<<64n,1).isolatedPass&&!mrScreen(1n<<64n,28).isolatedPass,"MR_SCREEN");n++;
 let b=patchBudget({q:1n<<64n,r:28n,a:1n<<28n,b:1n<<19n});req(b.fits&&b.baseQueries>(1n<<64n),"PATCH_BUDGET");n++;
 req(!patchBudget({q:1n<<128n,r:28n,a:1n<<28n,b:1n<<19n}).fits,"WORK_FACTOR");return n+1;}
test('external ideal oracle patches and reduction screens',()=>req(checks()===16645,"COUNT"));
