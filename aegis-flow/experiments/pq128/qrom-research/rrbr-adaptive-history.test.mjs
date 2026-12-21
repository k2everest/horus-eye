import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adaptiveHistoryBudget,adaptiveReadBudget} from './rrbr-adaptive-history.mjs';
import {terminalCheckIoEnvelope} from './checkio-terminal-envelope.mjs';

const snapshot = {kind:'snapshot', roots:2n};
const extract = {kind:'extract', roots:1n};
const lift = {kind:'lift', forwardHashes:3n};

test('the bound tracks intermediate reads and snapshots after earlier openings', () => {
  const report = adaptiveHistoryBudget({digestBits:32, schedule:[
    {kind:'hash', calls:5n}, snapshot, lift, extract, snapshot, lift, extract,
  ]});
  assert.equal(report.hashCalls, 17n);
  assert.equal(report.snapshotRoots, 4n);
  assert.equal(report.acceptedPairCeiling, 6n);
  assert.deepEqual(report.reads.map(r => [r.hashes,r.pairs,r.free,r.pinned]), [
    [5n,0n,240n,0n], [11n,3n,1276n,24n], [11n,3n,1320n,24n], [17n,6n,3196n,48n],
  ]);
  const N = 1n << 32n;
  for (const {amplitude,free,pinned} of report.reads) {
    assert.ok((amplitude-1n)**2n < (free+pinned)*N);
    assert.ok(amplitude**2n >= (free+pinned)*N);
  }
  assert.equal(report.denominator,3n*N*N);
  assert.equal(report.numerator,Object.values(report.components).reduce((a,b)=>a+b));
  assert.equal(report.components.collision,8n*17n**3n*N);
  const before = adaptiveHistoryBudget({schedule:[snapshot,extract,lift,lift]});
  const after = adaptiveHistoryBudget({schedule:[snapshot,lift,lift,extract]});
  assert.equal(before.defectAmplitudeCeiling,0n);
  assert.ok(after.components.missing > before.components.missing);
  assert.equal(after.components.collision,before.components.collision);
  assert.equal(after.components.mismatch,before.components.mismatch);
});

test('two projected financial lifts and two interleaved/post-lift reads, not a native schedule', () => {
  const {hashes,cleanLiftCalls} = terminalCheckIoEnvelope({height:26,querySlots:320});
  const opening = {kind:'lift',forwardHashes:hashes};
  const read = {kind:'extract',roots:224n};
  const q = 1n<<128n;
  const schedule = [
    {kind:'hash',calls:q}, {kind:'snapshot',roots:224n}, opening, read, opening, read,
  ];
  const r = adaptiveHistoryBudget({schedule});
  const erased = adaptiveReadBudget({schedule});
  assert.equal(erased.hashCalls, q + 4n*cleanLiftCalls);
  assert.ok((erased.squaredRootGapNumerator<<121n) < erased.denominator);
  assert.ok((erased.squaredRootGapNumerator<<122n) > erased.denominator);
  assert.equal(r.hashCalls, q + 2n*cleanLiftCalls);
  assert.equal(r.acceptedPairCeiling,179616n);
  assert.ok((r.numerator<<124n) < r.denominator);
  assert.ok((r.numerator<<125n) > r.denominator);
  assert.equal(r.retainedHistoryOnly,true);
  for (const flag of ['nativeScheduleEstablished','stateRestorationProved',
    'fullKnowledgeExtractionProved','pq128Demonstrated']) assert.equal(r[flag],false);
});

test('reject omitted resources, premature openings and unsupported operations, clip at one', () => {
  for (const schedule of [[],[lift,snapshot],[snapshot],[extract,lift],
    [snapshot,lift,{kind:'erase'}],[snapshot,lift,{kind:'hash',calls:0n}],
    [snapshot,lift,{kind:'extract',roots:2}],[snapshot,lift,{...extract,times:4n}],
    [snapshot,{kind:'lift',forwardHashes:-1n}]])
    assert.throws(()=>adaptiveHistoryBudget({schedule}));
  const r=adaptiveHistoryBudget({schedule:[snapshot,lift],digestBits:2});
  assert.equal(r.numerator,r.denominator);
});

// Two-coordinate compressed-table calculation independent of the budget code.
// The last index is bottom. In the ordinary table basis this sentinel returns
// zero. F swaps bottom and the uniform state, and is its own inverse.
function transform(v) {
  const n=v.length-1;
  const mean=v.slice(0,n).reduce((a,b)=>a+b,0)/n;
  return [...v.slice(0,n).map(x=>x-mean+v[n]/Math.sqrt(n)),mean*Math.sqrt(n)];
}
const norm2=v=>v.reduce((s,x)=>s+x*x,0);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-11, `${a} != ${b}`);

test('adaptive second address, retained read bit and repeat conflicts in a finite XOR oracle',()=>{
  // The first lift queries coordinate A on the empty database. A controlled
  // extraction copies [D(A)=y] before the second lift. Even y repeats A,
  // odd y selects an untouched coordinate B. Keep all response branches.
  const n=64, basis=i=>Array.from({length:n+1},(_,k)=>Number(k===i));
  const blank=basis(n);
  const read=(v,y)=>transform(transform(v).map((a,k)=>((k===n?0:k)===y?a:0)));
  for(const active of [false,true]){
    let total=0,missing=0,conflict=0;
    for(let y=0;y<n;y++){
      const first=read(blank,y);
      const branches=active?[0,1].map(bit=>first.map((a,k)=>Number(k===y)===bit?a:0)):[first];
      for(const v of branches) for(let z=0;z<n;z++){
        const repeat=y%2===0;
        const a=repeat?read(v,z):v;
        const b=repeat?blank:read(blank,z);
        const weight=norm2(a)*norm2(b);
        total+=weight;
        if(repeat&&y!==z)conflict+=weight;
        const agrees=repeat?(y===z?a[y]**2:0):a[y]**2*b[z]**2;
        missing+=weight-agrees;
      }
    }
    close(total,1);
    if(!active){
      close(conflict,0);
      close(missing,1-((1-1/n)**2+(1-1/n)**4)/2);
    } else {
      assert.ok(conflict>0 && missing>=conflict);
      // Only A can be disturbed in this example. The orthogonal history
      // component must be included even though every query is genuine.
      assert.ok(missing<=(Math.sqrt(8/n)+Math.sqrt(4/n))**2);
    }
  }
});

test('erased openings pay for the inverse and use only defects before each lift',()=>{
  const schedule = [snapshot,lift,extract,lift,extract];
  const result = adaptiveReadBudget({schedule,digestBits:32});
  const N = 1n<<32n;
  assert.equal(result.hashCalls,24n);
  assert.deepEqual(result.reads.map(r=>[r.hashes,r.pairs,r.free,r.pinned]),
    [[0n,0n,0n,0n],[12n,0n,1200n,0n],[24n,0n,4704n,0n]]);
  assert.deepEqual(result.lifts.map(l=>l.priorDefect),[0n,result.reads[1].amplitude]);
  const driftSquared=3n*24n**2n*(4n+3n*23n)*N;
  assert.ok((result.drift-1n)**2n<driftSquared && result.drift**2n>=driftSquared);
  assert.equal(result.sumSquared,adaptiveReadBudget({schedule:schedule.slice(0,-1),digestBits:32}).sumSquared);
  assert.equal(result.squaredRootGapNumerator,8n*result.monitoredFailureNumerator);
  assert.equal(result.denominator,N**2n);
  assert.equal(result.immutableSnapshotsRequired,true);
  assert.equal(result.stateRestorationProved,false);
  assert.equal(result.pq128Demonstrated,false);
  const clipped=adaptiveReadBudget({schedule,digestBits:2});
  assert.equal(clipped.squaredRootGapNumerator,clipped.denominator);
  assert.equal(clipped.monitoredFailureNumerator,clipped.denominator);
});

// Two unmonitored rotations can interfere across successive uses. Compare
// them against the same unnormalised surviving branch, without dephasing
// either of the unmonitored circuits.
test('first-failure comparison permits later interference and reaches the linear round factor',()=>{
  const rotate=([a,b],t)=>[a*Math.cos(t)-b*Math.sin(t),a*Math.sin(t)+b*Math.cos(t)];
  for(const angle of [0.001,0.06,0.5]) for(const rounds of [1,2,4,8]){
    let actual=[1,0],reference=[1,0],survivor=[1,0],firstFailure=0;
    for(let i=0;i<rounds;i++){
      actual=rotate(actual,angle);
      const [a,b]=rotate(reference,angle);
      reference=[a,-b]; // actions agree on good, opposite phases on bad
      const [good,bad]=rotate(survivor,angle);
      firstFailure+=bad**2;
      survivor=[good,0];
    }
    close(norm2(survivor)+firstFailure,1);
    const distance=norm2(actual.map((x,i)=>x-reference[i]));
    assert.ok(distance<=4*rounds*firstFailure+1e-12);
    if(angle===0.001&&rounds===8)assert.ok(distance>7.99*firstFailure);
  }
});
