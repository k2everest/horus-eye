import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkpointRestorationBudget} from './rrbr-checkpoint-restoration.mjs';
import {terminalCheckIoEnvelope} from './checkio-terminal-envelope.mjs';
import {adaptiveHistoryBudget} from './rrbr-adaptive-history.mjs';
import {compileNativeByteCap,runNativeByteCap,runNativeByteCapBatch} from './reversible-mmcs-byte-cap.mjs';

const zero={numerator:0n,denominator:1n};
const prefix=[
  {kind:'hash',calls:7n},{kind:'snapshot',roots:2n},
  {kind:'hash',calls:3n},{kind:'snapshot',roots:4n},
];
const round={continuationHashes:2n,forwardHashes:5n,missUpper:zero};
const budget=(rounds,extra={})=>checkpointRestorationBudget({prefix,rounds,...extra});

test('all inverses counted, standalone comparisons each use the untouched checkpoint',()=>{
  const result=budget([round,{...round,continuationHashes:0n}],{digestBits:40});
  assert.equal(result.prefixHashes,10n);
  assert.equal(result.restorationHashes,44n);
  assert.equal(result.totalHashes,54n);
  assert.deepEqual(result.standalone.map(s=>s.hashCalls),[22n,20n]);
  const N=1n<<40n;
  const S=3n*(2n+2n*7n+2n);
  const root=result.prefixEcho-6n*S;
  assert.ok(root**2n>=12n*3n*S*N && (root-1n)**2n<12n*3n*S*N);
  assert.ok(result.fullEcho>result.prefixEcho);
  const trial=adaptiveHistoryBudget({schedule:[...prefix,{kind:'lift',forwardHashes:5n}],digestBits:40});
  const w=result.standalone[1].wrongAccepted;
  assert.ok(w*trial.denominator>=trial.numerator*N*N);
  assert.ok((w-1n)*trial.denominator<trial.numerator*N*N);
  const E=result.sumFailureCeilings, d=result.readError, scale=result.probabilityScale;
  assert.ok(d*d*(scale+E)>=4n*E*scale);
  assert.ok((d-1n)**2n*(scale+E)<4n*E*scale);
});

test('unknown miss and dispersion bounds remain unknown, including after an earlier successful trial',()=>{
  const unknown=budget([round,{...round,missUpper:null},round],{outputSpreadUpper:zero});
  for(const k of ['sumFailureCeilings','readError','issuedComparisonNorm',
    'checkpointComparisonNorm','reducedTraceDistance']) assert.equal(unknown[k],null);
  const joint=budget([round]);
  assert.ok(joint.checkpointComparisonNorm>0n);
  assert.equal(joint.reducedTraceDistance,null);
  const varied=budget([round],{outputSpreadUpper:{numerator:3n,denominator:8n}});
  assert.ok(varied.reducedTraceDistance>varied.amplitudeScale/2n);
  const unavailable=budget([{...round,missUpper:{numerator:1n,denominator:1n}}],{outputSpreadUpper:zero});
  assert.equal(unavailable.reducedTraceDistance,unavailable.amplitudeScale);
  assert.equal(varied.generalStateRestorationProved,false);
  assert.equal(varied.nativeScheduleEstablished,false);
  assert.equal(varied.pq128Demonstrated,false);
});

test('passive only, fixed public schedule, probability bounds must be exact',()=>{
  for (const missUpper of [0,{numerator:-1n,denominator:5n},{numerator:1n,denominator:0n},
    {numerator:2n,denominator:1n}]) assert.throws(()=>budget([{...round,missUpper}]));
  assert.throws(()=>budget([]));
  assert.throws(()=>budget([round],{prefix:[{kind:'extract',roots:2n}]}));
  assert.throws(()=>budget([round],{prefix:[prefix[0]]}));
  for(const invalid of [{attempts:3},{continuationHashes:-1n},{forwardHashes:0n}])
    assert.throws(()=>budget([{...round,...invalid}]));
});

test('two illustrative full-geometry schedules, not measured native restoration costs',()=>{
  const {hashes}=terminalCheckIoEnvelope({height:26,querySlots:320});
  for(const [exponent,bits] of [[64n,157n],[128n,61n]]){
    const r=budget(Array(2).fill({...round,forwardHashes:hashes,continuationHashes:0n}),{
      prefix:[{kind:'hash',calls:1n<<exponent},{kind:'snapshot',roots:224n}],
      outputSpreadUpper:zero,
    });
    assert.equal(r.restorationHashes,718464n);
    assert.ok((r.reducedTraceDistance<<(bits-1n))<r.amplitudeScale);
    assert.ok((r.reducedTraceDistance<<(bits+1n))>r.amplitudeScale);
  }
});

// Enumerate every output history. On each branch compute the rotated
// response, copy the basis label, then undo the rotation on the work vector.
const rotate=([x,y],a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
const norm2=([x,y])=>x*x+y*y;
test('adaptive inverse continuation restores relative to the ideal path without fresh copies',()=>{
  for(const angle of [0,0.004,0.16,0.8])for(let T=1;T<=7;T++){
    const start=[0.8,0.6], base=-Math.atan2(start[1],start[0]);
    let ideal='',E=0,paths=new Map([['',start]]);
    for(let i=0;i<T;i++){
      const next=new Map();
      for(const [prefix,v] of paths){
        const wanted=(i+prefix.split('1').length)%2;
        const a=base+wanted*Math.PI/2+angle*Math.cos(i+prefix.length);
        const response=rotate(v,a);
        next.set(prefix+'0',rotate([response[0],0],-a));
        next.set(prefix+'1',rotate([0,response[1]],-a));
        if(prefix===ideal){
          E+=rotate(start,a)[1-wanted]**2;
          ideal+=wanted;
        }
      }
      paths=next;
    }
    let error=0,total=0;
    for(const [history,v] of paths){
      total+=norm2(v);
      error+=history===ideal?norm2([v[0]-start[0],v[1]-start[1]]):norm2(v);
    }
    assert.ok(Math.abs(total-1)<1e-12);
    assert.ok(error<=4*E/(1+E)+1e-12);
    if(!angle)assert.ok(error<1e-24);
  }
});

test('reject invalid output registers and batches before simulating native gates',()=>{
  const c=compileNativeByteCap({capacity:64,logTall:1,capHeight:1,queries:1,
    widths:[1],heights:[1],siblingCount:0,extractPosition:{level:0,index:0}});
  const wire=Uint8Array.of(0),indices=[0],roots=[new Uint8Array(64),new Uint8Array(64)];
  for(const target of [new Uint8Array(0),new Uint8Array(c.output.length).fill(2)])
    assert.throws(()=>runNativeByteCap(c,wire,indices,roots,target),/BYTE_CAP_TARGET/);
  assert.throws(()=>runNativeByteCapBatch(c,Array(33).fill({wire,indices,roots})),/BYTE_CAP_BATCH/);
  assert.throws(()=>runNativeByteCapBatch({...c,output:[0,0]},[{}]),/BYTE_CAP_OUTPUT/);
});
