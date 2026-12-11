import test from 'node:test';
import {packedProfile,scan,setup,commitPacked,decrypt,flc,rateBudget,eq} from './rrbr-rate-one-extractable-commitment.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){let n=0,state=246813579;const rng=q=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return BigInt(state)%q;};let p={n:2,l:2,m:3,k:8,t:3,b:2,B:1};for(let h=0;h<8;h++){let {pp,td}=setup(p,"extract",rng);for(let x=0;x<64;x++)for(let z=0;z<64;z++){let w=[BigInt(x&7),BigInt(x>>3)],r=[BigInt(z&3),BigInt(z>>2&3),BigInt(z>>4)];req(eq(decrypt(p,td,commitPacked(p,pp,w,r)),w),"PACKED");n++;}}
 // Insecure idealized OT API test double, deliberately exposes receiver bit.
 const backend={send:(ot,m,u,r)=>[...(ot===0?m:u),r],valid:(ot,m,u,r)=>Number.isInteger(r)&&r>=0&&r<16,equal:eq,receive:(td,c)=>c.slice(0,-1)};
 const F=flc(backend,2,4),pp={ot1:0,u:[0,0]};
 for(let j=0;j<16;j++){let w=Array.from({length:4},(_,i)=>(j>>i)&1),c=F.commit(pp,w,[3,5]);req(eq(F.extract(0,c),w),"FLC");for(let i=0;i<4;i++){let o={block:w.slice(i-i%2,i-i%2+2),coins:i<2?3:5};req(F.verify(pp,c,i,w[i],o)&&!F.verify(pp,c,i,1-w[i],o),"LOCAL");n++;}n++;}
 let v=rateBudget({block:2720n,overhead:272n,otErrorBits:162n});req(v.commitmentBits===2992n&&v.privacyNumerator===1n<<32n,"RATE");n++;
 req(rateBudget().commitmentBits===null,"MISSING");n++;req(scan().length>0,"SCAN");return n+1;}
test('packed deterministic extraction and generic FLC interface',()=>req(checks()===32851,"COUNT"));
