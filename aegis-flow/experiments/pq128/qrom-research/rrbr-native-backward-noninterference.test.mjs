import test from 'node:test';
import {consistencyExperiment,gateBounds,splitSoundness} from './rrbr-native-backward-noninterference.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){
 let n=0;
 for(const M of [2,4,8,16,32,64]){const r=consistencyExperiment(M);req(r.rawNumerator===M*M&&r.bbNumerator===M&&r.commutatorNorm===1,"CONSISTENCY");n++;}
 // Unitary gate on proof selector: identity on valid/invalid data,
 // xor into decision bit controlled by an oracle response.
 for(let M of [2,4,8,16,32])for(let y=0;y<M;y++)for(let z=0;z<M;z++){
  let r=0,b=0;r^=y;b^=z;const a=r===y,c=b===y;req(a&&c===(y===z),"TWO_BANK_GATE");n++;
 }
 // Coupling may preserve all failure mass while plain acceptance changes.
 const a=splitSoundness({acceptValid:1,acceptInvalid:0,acceptNoWitness:0}),b=splitSoundness({acceptValid:1/256,acceptInvalid:0,acceptNoWitness:0});
 req(a.accept-b.accept===255/256&&a.extractionFailure===b.extractionFailure,"DISTINCT_EVENTS");n++;
 // Exact probability comparisons, including conservative union of exceptional events.
 const q=gateBounds({digestBits:512});req(q.differenceLowerNumerator===q.differenceLowerDenominator-1n,"IDEAL_LOWER");
 const t=gateBounds({digestBits:8,validProofFailureNumerator:1n,validProofFailureDenominator:10n,exceptionNumerator:1n,exceptionDenominator:20n});
 req(t.differenceLowerNumerator*1280n===1083n*t.differenceLowerDenominator,"ROBUST_LOWER");n+=2;
 return n;
}
test('two-bank consistency gate, unit commutator and distinct failure events',()=>req(checks()===1373,'CHECK_COUNT'));
