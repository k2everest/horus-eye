import test from 'node:test';
import {acceptanceBudget,probabilityBudget} from './rrbr-acceptance-weighted-prefix-cover.mjs';
function req(v,e){if(!v)throw Error(e);}
function dot(a,b){return a.reduce((s,x,i)=>s+x*b[i],0);}
function add(a,b){return a.map((x,i)=>x+b[i]);}
function sub(a,b){return a.map((x,i)=>x-b[i]);}
function norm2(a){return dot(a,a);}
function mv(A,x){return A.map(r=>dot(r,x));}
function transpose(A){return A[0].map((_,i)=>A.map(r=>r[i]));}
function mm(A,B){return A.map(r=>transpose(B).map(c=>dot(r,c)));}
function eye(n){return Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?1:0));}
function rot(a){return [[Math.cos(a),-Math.sin(a)],[Math.sin(a),Math.cos(a)]];}
function chain(gates,v){for(const g of gates)v=mv(g,v);return v;}
function near(a,b,e){req(Math.abs(a-b)<1e-9,e);}
function checks(){
 let n=0;
 // Original proposed mass fails: reference rejects |0>, alternative accepts |1>.
 const I=eye(2),X=[[0,1],[1,0]],E=[[0,0],[0,1]],v=[1,0];
 near(norm2(mv(E,mv(I,v))),0,"OLD_MASS");near(norm2(mv(E,mv(X,v))),1,"ALTERNATIVE_ACCEPT");near(norm2(mv(E,sub(mv(X,v),mv(I,v)))),1,"DEFECT_MASS");n+=3;
 // Acceptance may also be blind to a large defect (global phase).
 near(norm2(sub(mv(I,v),mv([[-1,0],[0,-1]],v))),4,"PHASE_DEFECT");near(norm2(mv(I,v)),norm2(mv([[-1,0],[0,-1]],v)),"PHASE_ACCEPTANCE");n+=2;
 // Exact telescoping with ORIGINAL prefixes and ALTERNATIVE suffixes.
 for(let seed=1;seed<=25;seed++)for(let T=1;T<=12;T++){
 const U=Array.from({length:T},(_,j)=>rot(Math.sin((j+1)*seed))),V=Array.from({length:T},(_,j)=>rot(Math.cos((j+2)*seed))),state=[Math.cos(seed),Math.sin(seed)];
 let forward=state,delta=[0,0],mass=0,comm=0,signed=0;
 for(let j=0;j<T;j++){
 const suffix=V.slice(j+1),d=mv(E,chain(suffix,sub(mv(V[j],forward),mv(U[j],forward))));
 delta=add(delta,d);mass+=norm2(d);
 // Backward effect B = suffix^T E suffix; exact hybrid probability.
 let S=eye(2);for(const g of suffix)S=mm(g,S);const B=mm(mm(transpose(S),E),S);
 const u=mv(U[j],forward),w=mv(V[j],forward);
 const diff=dot(w,mv(B,w))-dot(u,mv(B,u));signed+=diff;comm+=Math.abs(diff);
 forward=u;n++;
 }
 const actual=sub(mv(E,chain(V,state)),mv(E,chain(U,state)));
 near(norm2(sub(delta,actual)),0,"TELESCOPE");
 req(norm2(actual)<=T*mass+1e-9,"CAUCHY");
 const p=norm2(mv(E,chain(U,state))),q=norm2(mv(E,chain(V,state)));
 near(q-p,signed,"PROB_TELESCOPE");req(Math.abs(q-p)<=comm+1e-9,"PROB_BOUND");n+=4;
 }
 // Tight multiplicity examples: disjoint accepting sectors versus alignment.
 for(let T=1;T<=32;T++){let d=Array.from({length:T},(_,i)=>Array.from({length:T},(_,j)=>i===j?1/T:0));
 let sum=d.reduce(add,Array(T).fill(0));near(norm2(sum),d.reduce((s,x)=>s+norm2(x),0),"ORTHOGONAL");
 d=Array.from({length:T},()=>[1/T,0]);sum=d.reduce(add,[0,0]);near(norm2(sum),T*d.reduce((s,x)=>s+norm2(x),0),"ALIGNED");n+=2;}
 // Backward effect insensitive to environment-only changes (Bell state).
 const bell=[1/Math.sqrt(2),0,0,1/Math.sqrt(2)],envX=[[0,1,0,0],[1,0,0,0],[0,0,0,1],[0,0,1,0]],acc=[[1,0,0,0],[0,1,0,0],[0,0,0,0],[0,0,0,0]];
 near(dot(bell,mv(acc,bell)),dot(mv(envX,bell),mv(acc,mv(envX,bell))),"ENV_INVARIANCE");n++;
 const T=1n<<57n,base=acceptanceBudget({slots:T,defectNumerator:1n,defectDenominator:1n<<185n});req(base.totalSquared===base.denominator/(1n<<128n),"THRESHOLD");n++;
 const orth=acceptanceBudget({slots:T,multiplicity:1n,defectNumerator:1n,defectDenominator:1n<<128n});req(orth.totalSquared===orth.denominator/(1n<<128n),"ORTH_THRESHOLD");n++;
 const b=probabilityBudget({commutatorNumerator:1n,commutatorDenominator:1n<<128n});req(b.totalSquared===b.denominator/(1n<<128n),"COMM_THRESHOLD");n++;
 return n;
}
test('accepted-defect telescoping, original mass counterexample and observable invariance',()=>req(checks()===3223,'CHECK_COUNT'));
