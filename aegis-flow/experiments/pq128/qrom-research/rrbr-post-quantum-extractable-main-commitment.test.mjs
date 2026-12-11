import test from 'node:test';
import {witnessSize,privacyBoundary,assess,toyAugmented,toyCommit} from './rrbr-post-quantum-extractable-main-commitment.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){let n=0;
 for(let w of [0,1]){let dist=[0,0];for(let r of [0,1])dist[toyCommit("hide",w,r)]++;req(dist[0]===1&&dist[1]===1,"HIDE");n++;}
 for(let w of [0,1])for(let r of [0,1])for(let c of [0,1])for(let allowed of [0,1]){
  let valid=x=>x===allowed,accept=toyAugmented({w,r,c,mode:"extract",valid});
  if(accept)req(c===w&&valid(c),"EXTRACT");n++;
 }
 // ciphertext unrelated to financial witness: base validity alone not enough.
 req(!toyAugmented({w:1,r:0,c:0,mode:"extract",valid:w=>w===1}),"LINK_REQUIRED");n++;
 for(let d=0n;d<=32n;d++){let x=witnessSize({depth:d});req(x.bytes===340n+64n*d,"LAYOUT");n++;}
 req(witnessSize().bytes===340n,"ONE");n++;
 const v=privacyBoundary({correctnessNumerator:999n,correctnessDenominator:1000n});req(v.advantageNumerator===998n&&v.advantageDenominator===2000n,"ADV");n++;
 let eps=1n<<381n,b={setupModeSwitch:eps,augmentedSoundness:eps,extractionConsistency:eps,productionHiding:eps,augmentedZk:eps,gateTotal:1n,queryTotal:1n,scope:"whole_lifetime"};
 req(assess(b).conditionalNumericPass&&!assess(b).productionApproved,"COND");n++;
 req(!assess({...b,productionHasTrapdoor:true}).conditionalNumericPass,"TRAPDOOR");n++;
 req(!assess({...b,augmentedSoundness:null}).conditionalNumericPass,"MISSING");n++;
 req(!assess({...b,queryTotal:(1n<<64n)+1n}).conditionalNumericPass,"CAP");n++;
 return n;
}
test('dual-mode architecture contract, witness consistency and fail-closed budget',()=>req(checks()===58,"COUNT"));
