import test from 'node:test';
import {recoverCompactTrace,verifyDecodedMain,terminalOfflineBudget} from './rrbr-compact-financial-bridge.mjs';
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
function runChecks(){
 let passed=0;const eq=(a,b)=>req(JSON.stringify(a)===JSON.stringify(b),"CHECK_MISMATCH"),fail=f=>{let x=false;try{f();}catch{x=true;}req(x,"EXPECTED_REJECTION");};
 const c=[3,7,19,2013265920,5],ev=evalCoset(c,16,G),w=pow(G,(P-1n)/16n);
 for(let i=0;i<16;i++){const x=mod(G*pow(w,BigInt(i)));let y=0n;for(let j=c.length-1;j>=0;j--)y=mod(y*x+BigInt(c[j]));req(ev[i]===Number(y),"NTT_MISMATCH");}passed++;
 const gates=[{op:1,a:2,b:3,z:4},{op:2,a:4,b:0,z:5},{op:3,a:0,b:0,z:6},{op:4,a:5,b:6,z:0}],bits=[0,1,1,1,1,1,1,0],n=16,rows=[[1,1],[1,0],[0,0],[1,1],[0,0],[1,0],[1,0],[1,0],[0,0],...Array.from({length:7},()=>[0,0])];
 eq([...recoverCompactTrace({gates,wireCount:8,rows,minRows:1})],bits);passed++;
 const root=pow(G,(P-1n)/BigInt(n)),inv=pow(BigInt(n),P-2n),coefficients=[0,1].map(col=>Array.from({length:n},(_,j)=>Number(mod(inv*rows.reduce((s,row,i)=>mod(s+BigInt(row[col])*pow(root,BigInt((n-(i*j)%n)%n))),0n)))));
 const N=16*n,lde=coefficients.map(p=>evalCoset(p,N,G)),snapshot=Array.from({length:N},(_,i)=>{const j=rev(i,Math.log2(N));return [lde[0][j],lde[1][j]];});
 for(let i=0;i<20;i++)snapshot[i]=null;for(let i=20;i<40;i++)snapshot[i][0]=(snapshot[i][0]+1)%Number(P);
 const d=verifyDecodedMain({snapshot,coefficients,n});eq(d.rows,rows);req(d.badCount===40&&d.uniqueRelativeToFixedSnapshot,"COVERAGE");eq([...recoverCompactTrace({gates,wireCount:8,rows:d.rows,minRows:1})],bits);passed++;
 const bad=rows.map(r=>r.slice());bad[0]=[0,1];fail(()=>recoverCompactTrace({gates,wireCount:8,rows:bad,minRows:1}));passed++;
 const forged=coefficients.map(x=>x.slice());forged[0][0]=(forged[0][0]+1)%Number(P);fail(()=>verifyDecodedMain({snapshot,coefficients:forged,n}));passed++;
 const priorBad=new Uint8Array(N);priorBad.fill(1,40,57);fail(()=>verifyDecodedMain({snapshot,coefficients,n,priorBad}));passed++;
 const b=terminalOfflineBudget({adversaryQueries:7n,forwardHashes:3n,digestBits:16});req(b.totalQueries===13n&&b.numerator===8n*13n**3n+18n&&b.denominator===196608n,"BUDGET");passed++;
 return passed;
}
test('seven exact reference checks',()=>req(runChecks()===7,'CHECK_COUNT'));
