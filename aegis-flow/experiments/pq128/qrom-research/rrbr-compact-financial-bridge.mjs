// Research only; conditional certificate, not a full native prover.
const P=2013265921n,G=31n;
function req(v,e){if(!v)throw Error(e);}
function mod(x){return (x%P+P)%P;}
function pow(a,b){let r=1n;for(a=mod(a);b>0n;b>>=1n,a=mod(a*a))if(b&1n)r=mod(r*a);return r;}
function field(x){req(Number.isSafeInteger(x)&&x>=0&&x<Number(P),"NONCANONICAL_FIELD");return BigInt(x);}
function p2(n){return Number.isSafeInteger(n)&&n>0&&Number.isInteger(Math.log2(n));}
function rev(i,h){let r=0;for(let j=0;j<h;j++){r=2*r+i%2;i=Math.floor(i/2);}return r;}
function evalCoset(c,n,shift=1n){
 req(p2(n)&&n<=2**18&&Array.isArray(c)&&c.length<=n,"REFERENCE_NTT_CAPACITY");
 const h=Math.log2(n),a=Array(n).fill(0n);let s=1n;
 for(let i=0;i<c.length;i++){a[rev(i,h)]=mod(field(c[i])*s);s=mod(s*shift);}
 for(let m=2;m<=n;m*=2){const w=pow(G,(P-1n)/BigInt(m));for(let i=0;i<n;i+=m){let u=1n;for(let j=0;j<m/2;j++){const x=a[i+j],y=mod(a[i+j+m/2]*u);a[i+j]=mod(x+y);a[i+j+m/2]=mod(x-y);u=mod(u*w);}}}
 return a.map(Number);
}
function traceEval(c,n){const a=Array(n).fill(0n);for(let i=0;i<c.length;i++)a[i%n]=mod(a[i%n]+field(c[i]));return evalCoset(a.map(Number),n);}
function recoverCompactTrace({gates,wireCount,rows,minRows=4096}){
 req(Array.isArray(gates)&&gates.length>=1&&gates.length<=8000000&&Number.isSafeInteger(wireCount)&&wireCount>=2&&wireCount<=8388608,"INVALID_PROGRAM");
 const produced=new Uint8Array(wireCount);
 for(const g of gates){req([1,2,3,4].includes(g.op)&&[g.a,g.b,g.z].every(i=>Number.isSafeInteger(i)&&i>=0&&i<wireCount)&&!(g.op===4&&g.z!==0)&&!(g.op===3&&g.b!==0),"INVALID_GATE");if(g.op!==4){req(g.z>=2&&!produced[g.z],"DUPLICATE_OUTPUT");produced[g.z]=1;}}
 const inputs=[];for(let i=0;i<wireCount;i++)if(!produced[i])inputs.push(i);
 const n=2**Math.ceil(Math.log2(Math.max(minRows,wireCount,gates.length+inputs.length)));
 req(n<=2**23&&rows.length===n,"NATIVE_TRACE_GEOMETRY");
 const bits=new Uint8Array(wireCount),z=(g,a,b)=>g.op===1?a&b:g.op===2?a^b:g.op===3?1-a:0;
 for(let i=0;i<n;i++){const row=rows[i];req(Array.isArray(row)&&row.length===2&&row.every(v=>v===0||v===1),"NONBOOLEAN_TRACE");const [a,b]=row;
 if(i<gates.length){const g=gates[i];req(g.op!==4||a===b,"EQ_FAILED");if(g.op!==4)bits[g.z]=z(g,a,b);}
 else{req(b===0,"PADDING_B");if(i-gates.length<inputs.length)bits[inputs[i-gates.length]]=a;}}
 req(bits[0]===0&&bits[1]===1,"CONSTANT_PINS");
 for(let i=0;i<gates.length;i++){const g=gates[i],[a,b]=rows[i];req(a===bits[g.a]&&b===bits[g.b]&&z(g,a,b)===bits[g.z],"GLOBAL_WIRE_INCONSISTENCY");}
 return bits;
}
function verifyDecodedMain({snapshot,coefficients,n,priorBad}){
 req(p2(n)&&n<=2**14&&Array.isArray(coefficients)&&coefficients.length===2&&coefficients.every(c=>Array.isArray(c)&&c.length<=2*n+1),"REFERENCE_MAIN_GEOMETRY");
 const N=16*n,K=Math.floor(7*N/32);req(Array.isArray(snapshot)&&snapshot.length===N&&(!priorBad||priorBad.length===N),"SNAPSHOT_SHAPE");
 const ev=coefficients.map(c=>evalCoset(c,N,G)),h=Math.log2(N);let count=0;
 for(let i=0;i<N;i++){const row=snapshot[i];req(row===null||(Array.isArray(row)&&row.length===2),"SNAPSHOT_ROW");if(row!==null)row.forEach(field);const j=rev(i,h);if(priorBad?.[i]||row===null||row[0]!==ev[0][j]||row[1]!==ev[1][j])count++;}
 req(count<=K,"JOINT_COVERAGE_EXCEEDED");
 const t=coefficients.map(c=>traceEval(c,n));
 return {rows:Array.from({length:n},(_,i)=>[t[0][i],t[1][i]]),badCount:count,budget:K,uniqueRelativeToFixedSnapshot:N-2*K>2*n,quantumSnapshotCertified:false,pq128Demonstrated:false};
}
function terminalOfflineBudget({adversaryQueries,forwardHashes,digestBits=512}){
 req(typeof adversaryQueries==="bigint"&&adversaryQueries>=0n&&typeof forwardHashes==="bigint"&&forwardHashes>=0n&&Number.isSafeInteger(digestBits)&&digestBits>0&&digestBits<=4096,"BUDGET_INPUT");
 const Q=adversaryQueries+2n*forwardHashes,M=1n<<BigInt(digestBits),den=3n*M,num=8n*Q**3n+6n*forwardHashes;
 return {numerator:num>den?den:num,denominator:den,totalQueries:Q,terminalOnly:true,adaptiveRestorationProved:false,pq128Demonstrated:false};
}
export {recoverCompactTrace,verifyDecodedMain,terminalOfflineBudget};
