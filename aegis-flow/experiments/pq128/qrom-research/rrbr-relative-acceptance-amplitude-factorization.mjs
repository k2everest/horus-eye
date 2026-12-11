// Finite-dimensional relative-factorization reference (real toy matrices).
function req(v,e){if(!v)throw Error(e);}
function transpose(a){return a[0].map((_,i)=>a.map(r=>r[i]));}
function mul(a,b){return a.map(r=>b[0].map((_,j)=>r.reduce((s,x,k)=>s+x*b[k][j],0)));}
function scale(a,c){return a.map(r=>r.map(x=>x*c));}
function add(a,b){return a.map((r,i)=>r.map((x,j)=>x+b[i][j]));}
function eye(n){return Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?1:0));}
function inv(a){let n=a.length,b=a.map((r,i)=>[...r,...eye(n)[i]]);for(let i=0;i<n;i++){let k=i;for(let j=i+1;j<n;j++)if(Math.abs(b[j][i])>Math.abs(b[k][i]))k=j;req(Math.abs(b[k][i])>1e-15,"SINGULAR");[b[i],b[k]]=[b[k],b[i]];let z=b[i][i];b[i]=b[i].map(x=>x/z);for(let j=0;j<n;j++)if(i!==j){let z=b[j][i];b[j]=b[j].map((x,k)=>x-z*b[i][k]);}}return b.map(r=>r.slice(n));}
function regularized(X,Y,K,e){req(X.length===Y.length&&K>0&&e>0,"SHAPE");let D=add(scale(mul(Y,transpose(Y)),K*K),scale(eye(X.length),e*e));let Z=mul(inv(D),X);return {F:scale(mul(transpose(Y),Z),K*K),E:scale(Z,e*e)};}
function readClasses(counts){req(Array.isArray(counts)&&counts.length>0&&counts.every(x=>typeof x==="bigint"&&x>0n),"COUNTS");let N=counts.reduce((a,b)=>a+b,0n),s=counts.reduce((a,b)=>a+b*b,0n);return {N,retainedNumerator:s,denominator:N*N,minimumResidualSquaredNumerator:N*N-s,probabilityOfSameLabelNumerator:s,conditionalOnCoherentUniformStart:true,nativeQromLowerBound:false};}
function uniquePositions(N){req(typeof N==="bigint"&&N>0n,"DOMAIN");return {minimumResidualSquaredNumerator:N-1n,denominator:N,retainedNumerator:1n};}
function screen({attempts=1n<<32n,thresholdBits=164n,defectBits=82n,positionBits=26n}={}){
 for(let v of [attempts,thresholdBits,defectBits,positionBits])req(typeof v==="bigint"&&v>=0n,"INPUT");
 req(attempts>0n&&attempts<=1n<<32n&&thresholdBits<=4096n&&defectBits<=4096n&&positionBits>0n&&positionBits<=4096n,"PROFILE");
 const N=1n<<positionBits, q=uniquePositions(N),scale=1n<< (thresholdBits+2n*defectBits);
 const num=2n*attempts*((1n<<(2n*defectBits))+(1n<<thresholdBits));
 return {N,conditionalRelativeUpperNumerator:num,conditionalRelativeUpperDenominator:scale,conditionalResidualPass:(num<<130n)<=scale,
 toyFixedRestorationDefectSquaredNumerator:q.minimumResidualSquaredNumerator,toyFixedRestorationDefectSquaredDenominator:q.denominator,
 toyMeetsDefect:(q.minimumResidualSquaredNumerator<<(2n*defectBits))<=q.denominator,
 nativeFactorizationProved:false,pq128Demonstrated:false};
}
export {regularized,readClasses,uniquePositions,screen,transpose,mul,scale,add};
