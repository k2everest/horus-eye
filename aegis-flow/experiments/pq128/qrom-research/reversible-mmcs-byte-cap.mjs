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
export function runNativeByteCap(c,wire,indices,roots,target=0){
 if(!(wire instanceof Uint8Array)||wire.length>c.capacity||wire.length<1||!Array.isArray(indices)||indices.length!==c.queries||
   indices.some(x=>!Number.isInteger(x)||x<0||x>=2**c.logTall)||!Array.isArray(roots)||roots.length!==c.roots.length||roots.some(x=>!(x instanceof Uint8Array)||x.length!==64)||![0,1].includes(target))throw Error('BYTE_CAP_INPUT');
 const b=new Uint8Array(c.wireCount);
 c.bytes.forEach((w,i)=>b[w]=((wire[i>>3]??0)>>(i&7))&1);
 c.length.forEach((w,i)=>b[w]=(wire.length>>i)&1);
 c.indices.forEach((r,j)=>r.forEach((w,i)=>b[w]=(indices[j]>>i)&1));
 c.roots.forEach((r,j)=>r.forEach((w,i)=>b[w]=(roots[j][i>>3]>>(i&7))&1));
 b[c.verdict]=target;const initial=b.slice();let gates=0;
 for(const [op,a,d,e] of nativeByteCapGates(c)){
   if(op==='X')b[a]^=1;else if(op==='CX')b[d]^=b[a];else if(op==='CCX')b[e]^=b[a]&b[d];else throw Error('BYTE_CAP_GATE');gates++;
 }
 const out=b[c.verdict];
 const extract=c.extraction?{found:!!b[c.extraction.found],raw:readBytes(c.extraction.raw),path:c.extraction.path.map(p=>({level:p.level,index:p.index,kind:p.kind,left:readBytes(p.left),right:readBytes(p.right)}))}:null;
 function readBytes(wires){return Uint8Array.from({length:wires.length/8},(_,i)=>wires.slice(i*8,i*8+8).reduce((a,w,j)=>a|(b[w]<<j),0));}
 c.output.forEach(w=>b[w]=initial[w]);
 if(b.some((x,i)=>x!==initial[i]))throw Error('BYTE_CAP_DIRTY');
 return {out,extract,gates,wires:c.wireCount,cleanWorkspace:true,quantumCpbProved:false,pq128Demonstrated:false};
}
