// See RRBR_CHECKPOINT_RESTORATION.md. The real circuit has no snapshot
// interface. Prefix snapshot entries specify the proof's issuance times.
import {adaptiveHistoryBudget} from './rrbr-adaptive-history.mjs';
import {ceilSqrt} from './rrbr-global-online-split.mjs';

const min = (a,b) => a < b ? a : b;
const ceilDiv = (a,b) => (a+b-1n)/b;
const count = n => typeof n === 'bigint' && n >= 0n;

function probabilityCeiling(value,scale) {
  if (value == null) return null;
  const {numerator:n, denominator:d} = value;
  if (!count(n) || !count(d) || d === 0n || n > d) throw Error('INVALID_PROBABILITY');
  return ceilDiv(n*scale,d);
}

// Hidden XOR copies on zero registers only. Sum the per-hash norm
// sqrt(12*(R+2j)/N) + 6*(R+2j)/N by Cauchy-Schwarz within each epoch.
function echoCost(hashes,roots,calls,N) {
  if (roots === 0n || calls === 0n) return 0n;
  const sum = calls*(roots+2n*hashes+calls-1n);
  return ceilSqrt(12n*calls*sum*N)+6n*sum;
}

export function checkpointRestorationBudget({
  prefix, rounds, outputSpreadUpper, digestBits=512,
}={}) {
  if (!Array.isArray(prefix) || !prefix.length || prefix.length>4094 ||
      !Array.isArray(rounds) || !rounds.length || rounds.length>4096 ||
      !Number.isSafeInteger(digestBits) || digestBits<1 || digestBits>4096)
    throw Error('INVALID_RESTORATION_BUDGET');
  const N=1n<<BigInt(digestBits), scale=N*N;
  let h=0n, roots=0n, prefixEcho=0n;
  for (const step of prefix) {
    if (step?.kind==='hash' && count(step.calls) && step.calls>0n) {
      prefixEcho+=echoCost(h,roots,step.calls,N);
      h+=step.calls;
    } else if (step?.kind==='snapshot' && count(step.roots) && step.roots>0n) {
      roots+=step.roots;
    } else throw Error('PASSIVE_PREFIX_REQUIRED');
  }
  if (!roots) throw Error('ISSUANCE_REQUIRED');

  let tail=0n, sum=0n;
  const standalone=[];
  for (const round of rounds) {
    const {continuationHashes:c,forwardHashes:L,missUpper} = round ?? {};
    if (!count(c) || !count(L) || L===0n ||
        Object.keys(round).some(k=>!['continuationHashes','forwardHashes','missUpper'].includes(k)))
      throw Error('INVALID_RESTORATION_ROUND');
    const miss=probabilityCeiling(missUpper,scale);
    // Each ideal-prefix test starts from the same checkpoint. Previous
    // responses are generated from saved labels, not by replaying trials.
    const schedule=[...prefix];
    if (c) schedule.push({kind:'hash',calls:c});
    schedule.push({kind:'lift',forwardHashes:L});
    const bound=adaptiveHistoryBudget({schedule,digestBits});
    const wrong=ceilDiv(bound.numerator*scale,bound.denominator);
    standalone.push({hashCalls:bound.hashCalls,wrongAccepted:wrong,miss});
    sum=miss===null || sum===null ? null : sum+min(scale,wrong+miss);
    tail+=2n*c+4n*L; // continuation, clean lift, copy, inverse lift and inverse continuation
  }

  const fullEcho=prefixEcho+echoCost(h,roots,tail,N);
  const readError=sum===null ? null : ceilSqrt(ceilDiv(4n*sum*scale,scale+sum));
  const issued=readError===null ? null : min(2n*N,fullEcho+readError);
  const joint=issued===null ? null : min(2n*N,issued+prefixEcho);
  // Spread covers the ENTIRE output transcript on the deferred checkpoint.
  // Unknown dispersion or missing-target probability is never set to zero.
  const spread=probabilityCeiling(outputSpreadUpper,scale);
  const reduced=joint===null || spread===null ? null : min(N,joint+ceilSqrt(spread));
  return {
    prefixHashes:h, restorationHashes:tail, totalHashes:h+tail,
    probabilityScale:scale, standalone, sumFailureCeilings:sum, outputSpreadCeiling:spread,
    amplitudeScale:N, prefixEcho, fullEcho, readError,
    issuedComparisonNorm:issued, checkpointComparisonNorm:joint,
    reducedTraceDistance:reduced,
    conditionalScheduleOnly:true, nativeScheduleEstablished:false,
    generalStateRestorationProved:false, pq128Demonstrated:false,
  };
}
