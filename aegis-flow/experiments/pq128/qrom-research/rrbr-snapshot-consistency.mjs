import {isDeepStrictEqual} from 'node:util';
import {ceilSqrt} from './rrbr-global-online-split.mjs';

// Fixed snapshot partition model. Research only.
export function halfPreimages(db,caps){
 const set=new Set(caps.flat());
 for(const r of db)if(r.tag==="node"&&r.input.length===2){set.add(r.input[0]);set.add(r.input[1]);}
 return set;
}

export function snapshot(db,requests){
 // Deterministic lexicographic preimage choice, all-or-nothing row
 // with complete path/trapdoor (same semantics as native reference).
 function lookup(tag,n,y){
  const a=db.filter(r=>r.tag===tag&&r.input.length===n&&r.output===y);
  a.sort((a,b)=>{for(let j=0;j<n;j++){if(a.input[j]!==b.input[j])return a.input[j]-b.input[j];}return 0;});
  return a[0]||null;
 }
 return requests.map(req=>req.paths.map(p=>{
  const rows=[],records=[],siblings=[];let y=req.caps[p.cap];
  for(const step of p.steps){
   const r=lookup(step.tag,step.n,y);
   if(!r)return null;
   records.push(r);
   if(step.tag==="leaf"){
    if(r.input.some(v=>v>=step.canonicalBelow))return null;
    rows.push(r.input);break;
   }
   if(step.injection){
    const l=lookup("leaf",step.leafN,r.input[1]);if(!l||l.input.some(v=>v>=step.canonicalBelow))return null;
    records.push(l);rows.push(l.input);y=r.input[0];
   }else{siblings.push(r.input[1-step.child]);y=r.input[step.child];}
  }
  return {rows,records,siblings};
 }));
}

// Model one immutable pre-challenge record and its terminal consistency check.
// The caller supplies the exact sampled positions and the labels returned by
// its terminal authentication step. A native acceptance-to-label reduction
// and a quantum simulation of this record are separate obligations.
export function captureCommitmentSnapshot(commitmentDatabase, requests) {
 const committedRequests = structuredClone(requests);
 const committedLabels = structuredClone(snapshot(commitmentDatabase, committedRequests));

 return Object.freeze({
  checkTerminal(terminalDatabase, sampledPaths, authenticatedLabels) {
   if (!Array.isArray(sampledPaths) || !Array.isArray(authenticatedLabels) ||
       sampledPaths.length === 0 || sampledPaths.length !== authenticatedLabels.length)
    throw new TypeError('SNAPSHOT_TERMINAL_SHAPE');

   const terminalLabels = snapshot(terminalDatabase, committedRequests);
   const snapshotMatches = isDeepStrictEqual(committedLabels, terminalLabels);
   let agreesWithCommitment = snapshotMatches;
   for (let i = 0; i < sampledPaths.length; i++) {
    const {request, path} = sampledPaths[i] ?? {};
    if (!Number.isSafeInteger(request) || !Number.isSafeInteger(path) ||
        !Object.hasOwn(committedLabels, request) || !Object.hasOwn(committedLabels[request], path))
     throw new TypeError('SNAPSHOT_TERMINAL_POSITION');
    const committed = committedLabels[request][path];
    agreesWithCommitment &&= committed !== null && isDeepStrictEqual(committed, authenticatedLabels[i]);
   }

   return {
    full_snapshot_matches: snapshotMatches,
    sampled_labels_agree_with_commitment: agreesWithCommitment,
    terminal_authentication_assumed: true,
    quantum_snapshot_simulation_proved: false,
   };
  },
 });
}

export function referenceChecks(){
 const domain=[{tag:"node",input:[0,1]},{tag:"node",input:[1,0]},{tag:"node",input:[1,2]},{tag:"leaf",input:[0]},{tag:"leaf",input:[1]},{tag:"leaf",input:[2]}];
 const leaf={tag:"leaf",n:1,canonicalBelow:2},branch=child=>({tag:"node",n:2,child}),inject={tag:"node",n:2,injection:true,leafN:1,canonicalBelow:2};
 const requests=[{caps:[0],paths:[{cap:0,steps:[branch(0),leaf]},{cap:0,steps:[branch(1),leaf]}]},{caps:[1],paths:[{cap:0,steps:[inject,branch(0),leaf]},{cap:0,steps:[inject,branch(1),leaf]}]}];
 const caps=requests.map(r=>r.caps),outputs=[null,0,1,2,3];
 let dbCases=0,insertions=0,changes=0,erasuresFilled=0,collidingChanges=0,collisionFreeChanges=0,outside=0;
 for(let i=0;i<outputs.length**domain.length;i++){
  const db=domain.map((r,j)=>({...r,output:outputs[Math.floor(i/outputs.length**j)%outputs.length]})).filter(r=>r.output!==null);
  const label=snapshot(db,requests),base=JSON.stringify(label),S=halfPreimages(db,caps);
  if(S.size>caps.flat().length+2*db.length)throw Error("SET_BOUND");
  for(const x of domain){
   if(db.some(r=>r.tag===x.tag&&JSON.stringify(r.input)===JSON.stringify(x.input)))continue;
   for(const y of [0,1,2,3]){
    const next=snapshot([...db,{...x,output:y}],requests),change=JSON.stringify(next)!==base;
    if(!S.has(y)){outside++;if(change)throw Error("UNEXPECTED_SNAPSHOT_CHANGE");}
    if(change){
     changes++;
     if(next.some((r,k)=>r.some((v,j)=>v!==null&&label[k][j]===null)))erasuresFilled++;
     if(db.some(r=>r.output===y))collidingChanges++;else collisionFreeChanges++;
    }
    insertions++;
   }
  }
  dbCases++;
 }
 if(!erasuresFilled||!collisionFreeChanges||!outside||!collidingChanges)throw Error("DEGENERATE_TEST");
 return {dbCases,insertions,changes,erasuresFilled,collidingChanges,collisionFreeChanges,outside};
}

export function snapshotBudget({queries,roots,digestBits=512,targetBits=128}){
 if(typeof queries!=="bigint"||queries<0n||typeof roots!=="bigint"||roots<0n||!Number.isInteger(digestBits)||digestBits<1||digestBits>4096||!Number.isInteger(targetBits)||targetBits<1||targetBits>4096)throw Error("BUDGET");
 const N=1n<<BigInt(digestBits),q=queries,R=roots;
 // Cauchy-Schwarz and integral envelopes for squared amplitude.
 const c=q===0n?0n:18n*q*q*(R+q-1n),i=2n*(R+2n*q)**3n;
 const numerator=c<i?c:i,denominator=3n*N;
 const log=n=>{if(!n)return -Infinity;const k=Math.max(0,n.toString(2).length-53);return Math.log2(Number(n>>BigInt(k)))+k;};
 return {numerator,denominator,bits:numerator===0n?Infinity:Math.max(0,log(denominator)-log(numerator)),
   screenPassed:(numerator<<BigInt(targetBits))<=denominator,
   snapshotMismatchBoundOnly:true,onlineIndistinguishabilityProved:false,concreteSha512Proved:false,pq128Demonstrated:false};
}

// Bound final snapshot mismatch in the immutable-record experiment.
// Each epoch supplies a uniform bound on active roots before its queries.
export function snapshotEpochBudget({epochs, digestBits=512, targetBits=128}={}) {
 if(!Array.isArray(epochs)||epochs.length===0||epochs.length>4096)
  throw new TypeError('SNAPSHOT_EPOCHS_REQUIRED');
 // Validate digest and target using the fixed-envelope entry point.
 snapshotBudget({queries:0n,roots:0n,digestBits,targetBits});
 const digestSpace=1n<<BigInt(digestBits);
 const probabilityScale=digestSpace*digestSpace;
 const maxEpochCount=1n<<256n;
 let precedingQueries=0n;
 let previousRoots=0n;
 let amplitudeNumerator=0n;
 for(const epoch of epochs){
  const {queries,activeRoots}=epoch??{};
  if(typeof queries!=='bigint'||queries<0n||queries>maxEpochCount||
     typeof activeRoots!=='bigint'||activeRoots<previousRoots||activeRoots>maxEpochCount)
   throw new TypeError('INVALID_SNAPSHOT_EPOCH');
  if(queries>0n&&activeRoots>0n){
   // Cauchy-Schwarz on the L terms sqrt(6*(R+2j)/N).
   // The representation rounds each epoch's amplitude upwards.
   const bound=6n*queries*queries*(activeRoots+2n*precedingQueries+queries-1n);
   amplitudeNumerator+=ceilSqrt(bound*digestSpace);
  }
  precedingQueries+=queries;
  previousRoots=activeRoots;
 }
 const epochBound=amplitudeNumerator**2n;
 const fixed=snapshotBudget({queries:precedingQueries,roots:previousRoots,digestBits,targetBits});
 const fixedBound=(fixed.numerator*probabilityScale+fixed.denominator-1n)/fixed.denominator;
 const numerator=[epochBound,fixedBound,probabilityScale].reduce((a,b)=>a<b?a:b);
 return {
  numerator,denominator:probabilityScale,
  totalQueries:precedingQueries,finalRootCeiling:previousRoots,
  screenPassed:(numerator<<BigInt(targetBits))<=probabilityScale,
  epochScheduleApplicabilityProved:false,
  snapshotMismatchBoundOnly:true,
  onlineIndistinguishabilityProved:false,
  stateRestorationProved:false,
  pq128Demonstrated:false,
 };
}
