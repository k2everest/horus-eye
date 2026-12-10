import test from 'node:test';
import {genesisMask,match,badGraph,certifiedPath,causalBudget} from './rrbr-causal-prefix.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){
 let n=0;const g=genesisMask();req(g.fixedBits===480&&g.bytes.length===64,"NATIVE_MASK");n++;
 const good=g.bytes.slice();good[30]=123;req(match(good,g),"LENGTH_WILDCARD");good[34]^=1;req(!match(good,g),"FIXED_PREFIX");n++;
 const genesis={bytes:[250],mask:[255]},width=1,records=[{input:[250,1],output:[12]},{input:[12,2],output:[34]},{input:[34,3],output:[56]}];
 req(!badGraph(records,genesis,width)&&JSON.stringify(certifiedPath({address:[56,4],records,genesis,width,maxDepth:4}))===JSON.stringify([[250,1],[12,2],[34,3],[56,4]]),"PATH");n++;
 req(certifiedPath({address:[56,4],records:records.slice(1),genesis,width,maxDepth:4})===null,"MISSING");n++;
 const cyclic=[{input:[12,2],output:[34]},{input:[34,3],output:[12]}];req(badGraph(cyclic,genesis,width),"CYCLE");n++;
 req(badGraph([{input:[1],output:[250]}],genesis,width),"ALIAS");n++;
 // Exhaustive insertion over toy outputs. A bad insertion must hit the stated exceptional set.
 for(const D of [[],records,records.slice(1),[{input:[11],output:[22]}]])for(const u of [[1],[12,9],[56],[250,2],[34,3]]){
 if(D.some(r=>r.input.join()===u.join()))continue;
 const E=new Set([250,u[0],...D.map(r=>r.input[0]),...D.map(r=>r.output[0])]);
 for(let y=0;y<256;y++){const x=[...D,{input:u,output:[y]}];if(badGraph(x,genesis,width))req(E.has(y),"BAD_INSERTION_OUTSIDE_SET");n++;}
 }
 const b=causalBudget({queries:1n<<64n,checkpoints:100n,forwardHashes:100n});req(b.genesisExceptionalValues===1n<<32n&&b.jointSquaredNumerator>=b.graphSquaredNumerator,"BUDGET");n++;
 return n;
}
test('typed mask, graph certificates, exhaustive toy insertion and budget',()=>req(checks()===4615,'CHECK_COUNT'));
