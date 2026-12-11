// Direct accepted-state alternating projections: exact analytic reference.
function req(v,e){if(!v)throw Error(e);}
function tail(p,T){req(Number.isFinite(p)&&p>=0&&p<=1&&Number.isSafeInteger(T)&&T>=0,"INPUT");return p*(1-p)*(1-2*p*(1-p))**T;}
function conditionalTail(p,T){req(Number.isFinite(p)&&p>0&&p<=1&&Number.isSafeInteger(T)&&T>=0,"INPUT");return (1-p)*(1-2*p*(1-p))**T;}
function cap({rounds,attempts=1n<<32n,batches=141283n,perMeasurementGates=1n,perMeasurementQueries=1n,targetBits=130n}){
 for(let v of [rounds,attempts,batches,perMeasurementGates,perMeasurementQueries,targetBits])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(attempts<=1n<<32n&&batches>0n&&targetBits<=4096n&&perMeasurementGates>0n&&perMeasurementQueries>0n,"SHAPE");
 // Bound for one initial accepted-state restoration, not each successive
 // measured batch; charging batches requires new weighted coupling for each.
 const denominator=2n*(rounds+1n),numerator=attempts;
 const measurements=attempts*(1n+2n*rounds);
 return {rounds,attempts,batches,weightedFailureNumerator:numerator,weightedFailureDenominator:denominator,
  singleRestoreLifetimePass:(numerator<<targetBits)<=denominator,
  measurements,gates:measurements*perMeasurementGates,queries:measurements*perMeasurementQueries,
  gateCapPass:measurements*perMeasurementGates<=1n<<128n,
  queryCapPass:measurements*perMeasurementQueries<=1n<<64n,
  repeatedBatchCouplingProved:false,actualNativeRepairProved:false,pq128Demonstrated:false};
}
function needRounds(A,bits){req(typeof A==="bigint"&&A>0n&&typeof bits==="bigint"&&bits>=1n&&bits<=4096n,"INPUT");return (A<<(bits-1n))-1n;}
function matVec(M,v){return M.map(r=>r.reduce((s,x,i)=>s+x*v[i],0));}
function minus(M){return M.map((r,i)=>r.map((x,j)=>(i===j?1:0)-x));}
function norm2(v){return v.reduce((s,x)=>s+x*x,0);}
function sumOuter(vs){let d=vs[0].length;return Array.from({length:d},(_,i)=>Array.from({length:d},(_,j)=>vs.reduce((s,v)=>s+v[i]*v[j],0)));}
function restoreTree(v,C,P,T){let fail=[matVec(minus(C),v)];for(let i=0;i<T;i++){fail=fail.flatMap(w=>[matVec(minus(C),matVec(P,w)),matVec(minus(C),matVec(minus(P),w))]);}return fail.reduce((s,w)=>s+norm2(w),0);}
function leakageExample(T){req(Number.isSafeInteger(T)&&T>=0&&T<=12,"T");let c=[1,0,0],v=[Math.SQRT1_2,Math.SQRT1_2,0],z=[0,0,1],C=sumOuter([c]),P=sumOuter([v,z]);let m=[v.map((x,i)=>(x+z[i])*Math.SQRT1_2),v.map((x,i)=>(x-z[i])*Math.SQRT1_2)];let unmeasured=restoreTree(v,C,P,T);let measured=m.reduce((s,w)=>s+restoreTree(matVec(sumOuter([w]),v),C,P,T),0);return {unmeasured,measured,irrecoverableMass:.5};}
export {tail,conditionalTail,cap,needRounds,restoreTree,sumOuter,leakageExample};
