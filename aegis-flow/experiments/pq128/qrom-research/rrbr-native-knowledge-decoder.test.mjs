import test from 'node:test';
import {decodeCoset,decodeMain,lookupEscape,evalWord} from './rrbr-native-knowledge-decoder.mjs';
function req(x,e){if(!x)throw Error(e);}
function mod(x){return (x%P+P)%P;}
function trim(a){while(a.length&&a.at(-1)===0n)a.pop();return a;}
function checks(){
 let n=0,seed=7;const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
 for(const N of [8,16,32,64,128])for(const d of [1,Math.floor(N/4),Math.floor(N/2)]){let t=Math.floor((N-d)/2);for(let j=0;j<20;j++){const c=Array.from({length:d},()=>BigInt(next())%P),w=evalWord(c,N).map(Number);let count=j%(t+1);const ids=Array.from({length:N},(_,i)=>i);for(let k=0;k<count;k++){let l=k+next()%(N-k);[ids[k],ids[l]]=[ids[l],ids[k]];w[ids[k]]=Number(mod(BigInt(w[ids[k]])+1n));}const z=decodeCoset(w,d,t);req(z!==null&&JSON.stringify(z)===JSON.stringify(trim(c).map(Number)),"GAO");n++;}}
 const N=32,d=5,t=3,c=[1n,2n,3n,4n,5n],w=evalWord(c,N).map(Number);for(let i=0;i<4;i++)w[i]=Number(mod(BigInt(w[i])+1n));req(decodeCoset(w,d,t)===null,"OUTSIDE_RADIUS");n++;
 // Same global cover, disjoint vs overlapping column errors.
 const n0=4,N0=16*n0,K=7*N0/32;
 const a=evalWord([1n,2n],N0).map(Number),b=evalWord([3n,4n],N0).map(Number);
 let rows=a.map((x,i)=>[x,b[i]]);for(let i=0;i<K;i++)rows[i][0]=(rows[i][0]+1)%Number(P);
 req(decodeMain({snapshot:rows,n:n0}).kind==="candidate","JOINT_VALID");n++;
 rows[K][1]=(rows[K][1]+1)%Number(P);req(decodeMain({snapshot:rows,n:n0}).kind==="no_candidate","JOINT_OVERFLOW");n++;
 // Complete missing entries as zero, not as arbitrary erasure hints.
 rows=a.map((x,i)=>[x,b[i]]);for(let i=0;i<K;i++)rows[i]=null;req(decodeMain({snapshot:rows,n:n0}).kind==="candidate","ZERO_COMPLETION");n++;
 for(let k=0;k<16;k++){let r=lookupEscape({candidate:Boolean(k&1),validWitness:Boolean(k&2),pole:Boolean(k&4),rationalZero:Boolean(k&8)});req(r.before===0&&(!r.after||r.extractorSucceeds||r.chargeExceptional),"KNOWLEDGE_DICHOTOMY");n++;}
 return n;
}
const P=2013265921n;
test('deterministic Gao unique decoding and first-round knowledge dichotomy',()=>req(checks()===320,"CHECK_COUNT"));
