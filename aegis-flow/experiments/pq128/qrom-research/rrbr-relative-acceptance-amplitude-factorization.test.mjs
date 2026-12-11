import test from 'node:test';
import {regularized,readClasses,uniquePositions,screen,transpose,mul,scale,add} from './rrbr-relative-acceptance-amplitude-factorization.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){let n=0,near=(a,b)=>Math.abs(a-b)<1e-9,eq=(a,b)=>a.every((r,i)=>r.every((x,j)=>near(x,b[i][j])));
 // Construct a jointly contractive stack of factors, then solve anew.
 for(let k=1;k<=8;k++)for(let t=1;t<=8;t++)for(let s=1;s<=8;s++){
  let K=k/4,e=t/10,Y=[[1,.2],[.1,s/8]],U=[[.2,.1],[.1,-.3]],Z=[[.1,-.2],[.2,.1]];
  let X=add(scale(mul(Y,U),K),scale(Z,e));
  let z=regularized(X,Y,K,e);
  req(eq(add(mul(Y,z.F),z.E),X),"IDENTITY");
  let H=add(scale(mul(transpose(z.F),z.F),1/(K*K)),scale(mul(transpose(z.E),z.E),1/(e*e)));
  // PSD I-H in real 2x2 using exact analytic principal minor criterion.
  req(H[0][0]<=1+1e-9&&H[1][1]<=1+1e-9&&(1-H[0][0])*(1-H[1][1])-H[0][1]*H[1][0]>=-1e-9,"CONTRACTION");n++;
 }
 for(let m=2;m<=10;m++)for(let mask=0;mask<1<<m;mask++){
  let a=0;for(let j=0;j<m;j++)a+=(mask>>j)&1;let c=[BigInt(a),BigInt(m-a)].filter(x=>x>0n),q=readClasses(c);
  req(q.minimumResidualSquaredNumerator===2n*BigInt(a)*BigInt(m-a),"RANK_ONE");
  req(q.retainedNumerator+q.minimumResidualSquaredNumerator===q.denominator,"COMPLEMENT");n++;
 }
 for(let m=1;m<=16;m++){let a=readClasses(Array(m).fill(1n)),b=uniquePositions(BigInt(m));req(a.minimumResidualSquaredNumerator*b.denominator===b.minimumResidualSquaredNumerator*a.denominator,"UNIQUE");n++;}
 let b=screen();req(b.conditionalResidualPass&&!b.toyMeetsDefect,"PROFILE");n++;
 // Singular Y: regularizer gives zero F and unavoidable E along kernel.
 let z=regularized([[0],[1]],[[1],[0]],1,.01);req(near(z.F[0][0],0)&&near(z.E[1][0],1),"KERNEL");n++;
 return n;}
test('relative factorization regularizer, optimal rank-one obstruction and exact budget',()=>req(checks()===2574,"COUNT"));
