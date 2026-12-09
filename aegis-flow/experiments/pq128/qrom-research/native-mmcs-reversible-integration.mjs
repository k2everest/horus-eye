// Consume only a CI-generated synthetic fixture from the pinned native test.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {compileFrontier,runFrontier,decodeFrontier} from './reversible-mmcs-frontier.mjs';
import {compilePositionSelector,runBasis} from './reversible-mmcs-selector.mjs';
import {sha512Schedule,runSha512Oracle,wordHex} from './reversible-sha512.mjs';
const x=JSON.parse(readFileSync(process.argv[2],'utf8'));
assert.equal(x.schema,'AEGIS_SYNTHETIC_NATIVE_MMCS_V1');
assert.equal(x.pq128_demonstrated,false);
assert.ok(x.postcard_bytes.length>0);
const queries=x.queries;
assert.equal(queries.length,5);
let hashCount=0;
for(const q of queries)for(const h of q.hashes){
  const bytes=Buffer.from(h.message,'hex');
  const res=runSha512Oracle(sha512Schedule(bytes.length),bytes);
  assert.equal(wordHex(res.output),h.digest);
  assert.equal(res.cleanWorkspace,true);hashCount++;
}
const c=compilePositionSelector({logTall:6,logMatrix:4,position:2,slots:queries.length,payloadBits:64});
const b=new Uint8Array(c.wireCount);
queries.forEach((q,i)=>{
  const r=c.inputs[i],v=Buffer.from(q.answer,'hex');
  assert.equal(v.length,8);b[r.active]=1;
  r.index.forEach((w,j)=>b[w]=(q.query>>j)&1);
  r.payload.forEach((w,j)=>b[w]=(v[j>>3]>>(j&7))&1);
});
const expected=Buffer.from(queries.find(q=>Math.floor(q.query/4)===2).answer,'hex');
for(const q of queries.filter(q=>Math.floor(q.query/4)===2))assert.equal(q.answer,expected.toString('hex'));
const result=runBasis(c,b);
assert.equal(result[c.output.found],1);
c.output.payload.forEach((w,j)=>assert.equal(result[w],(expected[j>>3]>>(j&7))&1));
assert.ok(c.ancillas.every(w=>result[w]===0));
assert.deepEqual(runBasis(c,result,true),b);
console.log(JSON.stringify({synthetic_native_queries:queries.length,hash_invocations_recomputed:hashCount,
  selector_ancillas_clean:true,native_serialization_parser_reversible:false,
  sha512_bit_gate_netlist_complete:false,quantum_cpb_proved:false,pq128_demonstrated:false}));

// Verify the circuit-derived compact rank against the actual upstream
// restored authentication paths and native pruned sibling sequence.
const frontierCircuit=compileFrontier({logTall:6,capHeight:3,slots:queries.length});
const frontier=decodeFrontier(frontierCircuit,runFrontier(frontierCircuit,queries.map(q=>({active:true,index:q.query}))));
assert.equal(frontier.count,x.pruned_siblings.length);
for(const p of frontier.boundary){
 const candidates=queries.filter(q=>((q.query>>p.level)^1)===p.index);
 assert.ok(candidates.length>0);
 for(const q of candidates)assert.equal(q.siblings[p.level],x.pruned_siblings[p.rank]);
}
console.log(JSON.stringify({native_frontier_count:frontier.count,
 native_frontier_order_checked:true,hash_routing_reversible_complete:false,
 quantum_cpb_proved:false,pq128_demonstrated:false}));
