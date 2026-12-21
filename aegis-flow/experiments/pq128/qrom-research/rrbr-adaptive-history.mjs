// Uniform bounds for the two immutable-snapshot experiments in RRBR_ADAPTIVE_HISTORY.md.
// The schedule is a hypothesis, not inferred from a single accepted transcript.
import {ceilSqrt} from './rrbr-global-online-split.mjs';
import {snapshotBudget} from './rrbr-snapshot-consistency.mjs';

const min = (a, b) => a < b ? a : b;

function count(step, key) {
  const n = step[key];
  if (Object.keys(step).length !== 2 || !Object.hasOwn(step, key) ||
      typeof n !== 'bigint' || n <= 0n)
    throw new TypeError('INVALID_HISTORY_COUNT');
  return n;
}

function inventory({schedule, digestBits = 512} = {}, erase) {
  if (!Array.isArray(schedule) || !schedule.length || schedule.length > 4096 ||
      !Number.isSafeInteger(digestBits) || digestBits < 1 || digestBits > 4096)
    throw new TypeError('INVALID_HISTORY_BUDGET');

  const N = 1n << BigInt(digestBits);
  let hashes = 0n, roots = 0n, pairs = 0n, defect = 0n;
  const reads = [], lifts = [];
  for (const step of schedule) {
    if (!step || !Object.hasOwn(step, 'kind')) throw new TypeError('INVALID_HISTORY_STEP');
    switch (step.kind) {
      case 'hash':
        hashes += count(step, 'calls');
        break;
      case 'lift': {
        if (!roots) throw new Error('OPENING_BEFORE_SNAPSHOT');
        const L = count(step, 'forwardHashes');
        lifts.push({forwardHashes: L, priorDefect: defect});
        hashes += (erase ? 4n : 2n) * L; // clean lift, plus its inverse in the erased game
        if (!erase) pairs += L; // repetitions conservatively counted
        break;
      }
      case 'snapshot':
      case 'extract': {
        const a = count(step, 'roots');
        if (step.kind === 'snapshot') roots += a;
        // Applying the history projector can add at most 'pairs' occupied
        // pinned addresses. It cannot add occupancy on any free address.
        const free = 4n * hashes * (a + 2n * (hashes + pairs));
        const pinned = 8n * pairs;
        const amplitude = ceilSqrt((free + pinned) * N);
        defect += amplitude;
        reads.push({kind: step.kind, hashes, pairs, roots: a, free, pinned, amplitude});
        break;
      }
      default:
        throw new TypeError('INVALID_HISTORY_STEP');
    }
  }
  if (!lifts.length) throw new Error('NO_ADAPTIVE_OPENINGS');
  return {N, digestBits, hashes, roots, pairs, defect, reads, lifts};
}

export function adaptiveHistoryBudget(options) {
  const {N, digestBits, hashes, roots, pairs, defect, reads} = inventory(options, false);

  // Amplitudes are rounded up in units 1/N. The three final computational
  // basis failures are union-bounded in probability, not amplitude.
  const snapshot = snapshotBudget({queries: hashes, roots, digestBits});
  const denominator = 3n * N * N;
  const mismatch = (snapshot.numerator * denominator + snapshot.denominator - 1n) / snapshot.denominator;
  const collision = 8n * hashes ** 3n * N;
  const missing = 3n * (defect + ceilSqrt(2n * pairs * N)) ** 2n;
  return {
    hashCalls: hashes, snapshotRoots: roots, acceptedPairCeiling: pairs, reads,
    amplitudeScale: N, defectAmplitudeCeiling: defect,
    denominator, components: {mismatch, collision, missing},
    numerator: min(denominator, mismatch + collision + missing),
    retainedHistoryOnly: true,
    nativeScheduleEstablished: false,
    stateRestorationProved: false,
    fullKnowledgeExtractionProved: false,
    pq128Demonstrated: false,
  };
}

// Each lift is followed by an oracle-independent use and its clean inverse.
// The monitor exists only in the proof. The comparison uses two unmonitored
// circuits, one using actual answers, the other using commitment-time labels.
export function adaptiveReadBudget(options) {
  const {N, hashes: Q, roots: R, reads, lifts} = inventory(options, true);
  const denominator = N * N;
  // Cauchy-Schwarz on sum_{j<Q} sqrt(6*(R+3j)/N).
  const drift = ceilSqrt(3n * Q**2n * (2n*R + 3n*(Q-1n)) * N);
  let sumSquared = 0n;
  for (const {forwardHashes, priorDefect} of lifts)
    sumSquared += (priorDefect + ceilSqrt(2n * forwardHashes * N))**2n;
  const monitored = min(denominator, (drift + ceilSqrt(sumSquared))**2n);
  return {
    hashCalls: Q, snapshotRoots: R, reads, lifts,
    amplitudeScale: N, drift, sumSquared,
    denominator, monitoredFailureNumerator: monitored,
    squaredRootGapNumerator: min(denominator, 4n * BigInt(lifts.length) * monitored),
    metric: 'squared_difference_of_event_square_roots',
    immutableSnapshotsRequired: true,
    nativeScheduleEstablished: false,
    stateRestorationProved: false,
    fullKnowledgeExtractionProved: false,
    pq128Demonstrated: false,
  };
}
