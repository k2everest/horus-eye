import {compilePostcardWindow} from './reversible-postcard-window.mjs';
import {compileCursorStep,nestedPostcardPlan} from './reversible-mmcs-cursor.mjs';
import {compileNestedCircuit,compileVariableSiblingCircuit,nestedGates} from './reversible-mmcs-nested.mjs';
import {compileDigestCap,digestCapGates,createNodeOracle} from './reversible-mmcs-digest-cap.mjs';
import {sha512Schedule} from './reversible-sha512.mjs';
import {sha512BitGates} from './reversible-sha512-bits.mjs';

const LEAF=Uint8Array.from([...Array.from('AEGIS_V4_P3_LEAF_SHA512_V2',s=>s.charCodeAt(0)),0]);
// Input is the native unique-u32 Montgomery encoding, little-endian,
// packed across the complete group with zero high half-word if odd.
export function createLeafOracle(elements){
 if(!Number.isInteger(elements)||elements<1||elements>512)throw Error('LEAF_WIDTH');
 const payload=Math.ceil(elements/2)*8;
 const s=sha512Schedule(LEAF.length+payload),scratchSize=s.wordCount*64+64;
 const padded=new Uint8Array(s.inputs.length*8);padded.set(LEAF);padded[s.byteLength]=128;
 let n=BigInt(s.byteLength)*8n;for(let i=padded.length-1;i>=padded.length-16;i--){padded[i]=Number(n&255n);n>>=8n;}
 const bit=(byte,k)=>Math.floor(byte/8)*64+(7-byte%8)*8+k;
 function* oracle(raw,digest,base){
   if(raw.length!==elements*32||digest.length!==512)throw Error('LEAF_WIRES');
   const init=[];
   for(let i=0;i<padded.length;i++)for(let k=0;k<8;k++){
     const dst=base+bit(i,k);
     if(i>=LEAF.length&&i<LEAF.length+elements*4) init.push(['CX',raw[(i-LEAF.length)*8+k],dst]);
     else if((padded[i]>>k)&1)init.push(['X',dst]);
   }
   yield* init;
   const map=w=>w<scratchSize?base+w:digest[Math.floor((w-scratchSize)/64)*64+(7-Math.floor(((w-scratchSize)%64)/8))*8+(w-scratchSize)%8];
   for(const [op,...w] of sha512BitGates(s))yield [op,...w.map(map)];
   for(let i=init.length-1;i>=0;i--)yield init[i];
 }
 return {oracle,scratchSize};
}

export function compileNativeByteCap({capacity,logTall,capHeight,queries,widths,heights,siblingCount,salts=16,variableSiblings=false,extractPosition=null}){
 if(!Number.isInteger(queries)||queries<1||queries>8||!Array.isArray(widths)||!Array.isArray(heights)||widths.length!==heights.length||
   !heights.every(h=>Number.isInteger(h)&&h>=capHeight&&h<=logTall)||!heights.includes(logTall))throw Error('BYTE_CAP_GEOMETRY');
 const plan=nestedPostcardPlan(widths,queries,siblingCount,salts);
 const decoders={u64:compilePostcardWindow('u64'),babybear:compilePostcardWindow('babybear')};
 const parser=variableSiblings?compileVariableSiblingCircuit(capacity,plan,decoders,compileCursorStep,siblingCount):compileNestedCircuit(capacity,plan,decoders,compileCursorStep);
 const levels=[...new Set(heights.map(h=>logTall-h))].sort((a,b)=>a-b);
 const cap=compileDigestCap({logTall,capHeight,slots:queries,compactSlots:siblingCount,injectionLevels:levels.slice(1),extractPosition});
 const node=createNodeOracle(sha512Schedule('AEGIS_V4_P3_NODE_SHA512_V2\0'.length+128),sha512BitGates);
 let next=0;const reg=n=>Array.from({length:n},()=>next++),z=()=>next++;
 const bytes=reg(capacity*8),length=reg(parser.addrBits),indices=Array.from({length:queries},()=>reg(logTall)),roots=Array.from({length:2**capHeight},()=>reg(512)),verdict=z();
 const extraction=extractPosition?{found:z(),raw:reg(widths.reduce((n,w,i)=>n+(logTall-heights[i]===extractPosition.level?(w+salts)*32:0),0)),path:cap.pathOut.map(p=>({level:p.level,index:p.index,kind:p.kind,left:reg(512),right:reg(512)}))}:null;
 const output=[verdict,...(extraction?[extraction.found,...extraction.raw,...extraction.path.flatMap(p=>[...p.left,...p.right])]:[])];
 const inputEnd=next;
 const pm=reg(parser.wireCount),cm=reg(cap.wireCount);
 const field=new Map(parser.fields.map(f=>[f.label,f.wires.map(w=>pm[w])]));
 const copy=[];
 const link=(src,dst)=>{if(src.length!==dst.length)throw Error('LINK_WIDTH');src.forEach((w,i)=>copy.push(['CX',w,dst[i]]));};
 link(bytes,parser.memory.map(w=>pm[w]));link(length,parser.length.map(w=>pm[w]));
 const parserCopy=copy.splice(0);
 const leafCalls=[],rawGroups=[];
 for(let q=0;q<queries;q++){
   copy.push(['X',cm[cap.queries[q].active]]);
   link(indices[q],cap.queries[q].index.map(w=>cm[w]));
   const groups=[];
   for(const level of levels){
     const raw=[];
     // Stable matrix order within one height; each row followed by its own salt.
     for(let m=0;m<widths.length;m++)if(logTall-heights[m]===level){
       for(let j=0;j<widths[m];j++)raw.push(...field.get('rows.'+q+'.'+m+'.'+j));
       for(let j=0;j<salts;j++)raw.push(...field.get('salts.'+q+'.'+m+'.'+j));
     }
     const h=createLeafOracle(raw.length/32);
     leafCalls.push({h,raw,digest:cap.queries[q].groups[levels.indexOf(level)].digest.map(w=>cm[w])});
     groups.push(raw);
   }
   rawGroups.push(groups);
 }
 if(variableSiblings)link(field.get('siblings.len').slice(0,cap.count.length),cap.count.map(w=>cm[w]));
 else cap.count.forEach((w,i)=>{if((siblingCount>>i)&1)copy.push(['X',cm[w]]);});
 for(let i=0;i<siblingCount;i++)for(let j=0;j<8;j++)link(field.get('siblings.'+i+'.'+j),cap.compact[i].slice(64*j,64*j+64).map(w=>cm[w]));
 roots.forEach((r,i)=>link(r,cap.cap[i].map(w=>cm[w])));
 const scratchSize=Math.max(node.scratchSize,...leafCalls.map(c=>c.h.scratchSize)),scratch=next;next+=scratchSize;
 // Check raw row+salt equality for all shared coordinates, without
 // relying on equality of hashes to imply equality of preimages.
 const finish=[];const zero=z(),one=z();finish.push(['X',one]);
 const not=a=>{const t=z();finish.push(['X',t],['CX',a,t]);return t;};
 const and=(a,b)=>{if(a===b)return a;const t=z();finish.push(['CCX',a,b,t]);return t;};
 const xor=(a,b)=>{if(a===b)return zero;const t=z();finish.push(['CX',a,t],['CX',b,t]);return t;};
 const or=(a,b)=>xor(xor(a,b),and(a,b));
 const equal=(a,b)=>a.reduce((acc,w,i)=>and(acc,not(xor(w,b[i]))),one);
 let valid=and(pm[parser.validOut],cm[cap.validOut]);
 for(let i=0;i<queries;i++)for(let j=i+1;j<queries;j++)for(let g=0;g<levels.length;g++){
   const same=equal(indices[i].slice(levels[g]),indices[j].slice(levels[g]));
   valid=and(valid,or(not(same),equal(rawGroups[i][g],rawGroups[j][g])));
 }
 const outputCopy=[['CX',valid,verdict]];
 if(extraction){
   const found=and(valid,cm[cap.foundOut]);
   outputCopy.push(['CX',found,extraction.found]);
   const group=levels.indexOf(extractPosition.level);
   let seen=zero;
   for(let i=0;i<queries;i++){
     const matches=indices[i].slice(extractPosition.level).reduce((a,w,b)=>and(a,((extractPosition.index>>b)&1)?w:not(w)),one);
     const choose=and(found,and(matches,not(seen)));seen=or(seen,matches);
     extraction.raw.forEach((w,j)=>outputCopy.push(['CCX',choose,rawGroups[i][group][j],w]));
   }
   extraction.path.forEach((p,i)=>{
     p.left.forEach((w,j)=>outputCopy.push(['CCX',found,cm[cap.pathOut[i].left[j]],w]));
     p.right.forEach((w,j)=>outputCopy.push(['CCX',found,cm[cap.pathOut[i].right[j]],w]));
   });
 }
 return {capacity,logTall,capHeight,queries,widths,heights,siblingCount,salts,bytes,length,indices,roots,verdict,output,extraction,outputCopy,parser,cap,pm,cm,parserCopy,copy,leafCalls,node,scratch,finish,valid,wireCount:next,ancillaCount:next-inputEnd,
  fixedPublicShape:!variableSiblings,variableSiblingCount:variableSiblings,fullNativeAcceptanceEquivalence:false,quantumCpbProved:false,pq128Demonstrated:false};
}
export function* nativeByteCapGates(c){
 const map=(g,m)=>[g[0],...g.slice(1).map(w=>m[w])];
 yield* c.parserCopy;
 for(const g of nestedGates(c.parser))yield map(g,c.pm);
 yield* c.copy;
 for(const x of c.leafCalls)yield* x.h.oracle(x.raw,x.digest,c.scratch);
 // The cap generator already has local scratch wiring: use a virtual
 // contiguous scratch range and remap every generated gate.
 const virtualNode=function*(a,b,d,s){yield* c.node.oracle(a,b,d,s);};
 const capMap=w=>w<c.cap.wireCount?c.cm[w]:c.scratch+w-c.cap.wireCount;
 for(const g of digestCapGates(c.cap,virtualNode,c.cap.wireCount))yield [g[0],...g.slice(1).map(capMap)];
 yield* c.finish;yield* c.outputCopy;
 for(let i=c.finish.length-1;i>=0;i--)yield c.finish[i];
 for(const g of digestCapGates(c.cap,virtualNode,c.cap.wireCount))yield [g[0],...g.slice(1).map(capMap)];
 for(let i=c.leafCalls.length-1;i>=0;i--){const x=c.leafCalls[i];yield* x.h.oracle(x.raw,x.digest,c.scratch);}
 for(let i=c.copy.length-1;i>=0;i--)yield c.copy[i];
 for(const g of nestedGates(c.parser))yield map(g,c.pm);
 for(let i=c.parserCopy.length-1;i>=0;i--)yield c.parserCopy[i];
}

// The output register is an XOR target in the compiler's c.output order.
// Scalar targets keep the original verdict-only interface. With nonzero
// targets, out and extract decode the final register, not a fresh verdict.
export function runNativeByteCap(c,wire,indices,roots,target=0){
 return runNativeByteCapBatch(c,[{wire,indices,roots,target}])[0];
}

// Run up to 32 classical basis inputs in parallel, one bit per lane of
// each wire. Gate counts are for one circuit application, independent of
// the number of examples. No lane can control another lane.
export function runNativeByteCapBatch(c,examples){
 if(!Array.isArray(examples)||examples.length<1||examples.length>32)throw Error('BYTE_CAP_BATCH');
 const b=new Uint32Array(c.wireCount),output=new Uint8Array(c.wireCount);
 const validWire=w=>Number.isInteger(w)&&w>=0&&w<b.length;
 for(const w of c.output){
   if(!validWire(w)||output[w])throw Error('BYTE_CAP_OUTPUT');
   output[w]=1;
 }
 const active=0xffffffff>>>(32-examples.length);
 for(let lane=0;lane<examples.length;lane++){
   const {wire,indices,roots,target=0}=examples[lane]??{};
   if(!(wire instanceof Uint8Array)||wire.length>c.capacity||wire.length<1||
      !Array.isArray(indices)||indices.length!==c.queries||
      !Array.isArray(roots)||roots.length!==c.roots.length)throw Error('BYTE_CAP_INPUT');
   const put=(w,v)=>{b[w]|=(v&1)<<lane;};
   c.bytes.forEach((w,i)=>put(w,(wire[i>>3]??0)>>(i&7)));
   c.length.forEach((w,i)=>put(w,wire.length>>i));
   c.indices.forEach((r,j)=>{
     if(!Number.isInteger(indices[j])||indices[j]<0||indices[j]>=2**c.logTall)throw Error('BYTE_CAP_INPUT');
     r.forEach((w,i)=>put(w,indices[j]>>i));
   });
   c.roots.forEach((r,j)=>{
     if(!(roots[j] instanceof Uint8Array)||roots[j].length!==64)throw Error('BYTE_CAP_INPUT');
     r.forEach((w,i)=>put(w,roots[j][i>>3]>>(i&7)));
   });
   if(target instanceof Uint8Array){
     if(target.length!==c.output.length||target.some(bit=>bit>1))throw Error('BYTE_CAP_TARGET');
     c.output.forEach((w,i)=>put(w,target[i]));
   }else{
     if(target!==0&&target!==1)throw Error('BYTE_CAP_INPUT');
     put(c.verdict,target);
   }
 }
 const initial=b.slice(),gateCounts={X:0,CX:0,CCX:0};
 let copies=0;
 for(const gate of nativeByteCapGates(c)){
   const [op,a,d,e]=gate;
   if(!validWire(a))throw Error('BYTE_CAP_GATE_WIRES');
   let dest,value;
   if(op==='X'&&gate.length===2){
     dest=a;value=active;gateCounts.X++;
   }else if(op==='CX'&&gate.length===3){
     if(!validWire(d)||a===d)throw Error('BYTE_CAP_GATE_WIRES');
     if(output[a])throw Error('BYTE_CAP_OUTPUT_CONTROL');
     dest=d;value=b[a];gateCounts.CX++;
   }else if(op==='CCX'&&gate.length===4){
     if(!validWire(d)||!validWire(e)||a===d||d===e||a===e)throw Error('BYTE_CAP_GATE_WIRES');
     if(output[a]||output[d])throw Error('BYTE_CAP_OUTPUT_CONTROL');
     dest=e;value=b[a]&b[d];gateCounts.CCX++;
   }else throw Error('BYTE_CAP_GATE');
   // The generator yields the original copy gates by reference, in order.
   if(output[dest]&&gate!==c.outputCopy[copies++])throw Error('BYTE_CAP_OUTPUT_WRITE');
   b[dest]^=value;
 }
 if(copies!==c.outputCopy.length)throw Error('BYTE_CAP_OUTPUT_WRITE');
 // Inspect, never reset, the final state. This checks all inputs and all
 // scratch wires simultaneously for every lane.
 for(let w=0;w<b.length;w++)if(!output[w]&&b[w]!==initial[w])throw Error('BYTE_CAP_DIRTY');
 const gates=gateCounts.X+gateCounts.CX+gateCounts.CCX;
 return examples.map((_,lane)=>{
   const bit=w=>(b[w]>>>lane)&1;
   const readBytes=wires=>Uint8Array.from({length:wires.length/8},(_,i)=>
     wires.slice(i*8,i*8+8).reduce((a,w,j)=>a|(bit(w)<<j),0));
   const extract=c.extraction?{found:!!bit(c.extraction.found),raw:readBytes(c.extraction.raw),
     path:c.extraction.path.map(p=>({level:p.level,index:p.index,kind:p.kind,left:readBytes(p.left),right:readBytes(p.right)}))}:null;
   return {out:bit(c.verdict),extract,targetBits:Uint8Array.from(c.output,bit),
     gates,gateCounts:{...gateCounts},wires:c.wireCount,cleanWorkspace:true,outputXorOnly:true,
     quantumCpbProved:false,pq128Demonstrated:false};
 });
}
