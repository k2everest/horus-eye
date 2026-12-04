// Research-only normalized digest routing and cap verifier. No security certification.
export function compileDigestCap({logTall,capHeight,slots,injectionLevels=[],compactSlots,routeOnly=false,extractPosition=null}){
 const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
 if(!int(logTall,1,5)||!int(capHeight,0,logTall)||!int(slots,1,8))throw Error('CAP_GEOMETRY');
 const depth=logTall-capHeight;
 if(!Array.isArray(injectionLevels)||new Set(injectionLevels).size!==injectionLevels.length||injectionLevels.some(l=>!int(l,1,depth)))throw Error('INJECTION_LEVELS');
 const maximum=slots*depth;
 if(!int(compactSlots,0,maximum))throw Error('COMPACT_CAPACITY');
 let next=0;const reg=n=>Array.from({length:n},()=>next++),z=()=>next++;
 const countBits=Math.max(1,Math.ceil(Math.log2(maximum+1)));
 const levels=[0,...injectionLevels.slice().sort((a,b)=>a-b)];
 if(extractPosition!==null&&(routeOnly||!levels.includes(extractPosition.level)||
    !int(extractPosition.index,0,2**(logTall-extractPosition.level)-1)))throw Error('EXTRACT_POSITION');
 const target=extractPosition;
 const pathLayout=[];
 if(target){
   if(target.level>0)pathLayout.push({level:target.level,index:target.index,kind:'inject'});
   for(let l=target.level+1;l<=depth;l++){
     const index=target.index>>(l-target.level);
     pathLayout.push({level:l,index,kind:'merge'});
     if(levels.includes(l))pathLayout.push({level:l,index,kind:'inject'});
   }
 }
 const queries=Array.from({length:slots},()=>({active:z(),index:reg(logTall),groups:levels.map(level=>({level,digest:reg(512)}))}));
 const count=reg(countBits),compact=Array.from({length:compactSlots},()=>reg(512));
 const cap=routeOnly?[]:Array.from({length:2**capHeight},()=>reg(512));
 const inputEnd=next;
 const validOut=z();
 const positions=[];
 for(let l=0;l<depth;l++)for(let j=0;j<2**(logTall-l);j++)positions.push({level:l,index:j});
 const routedOut=routeOnly?positions.map(p=>({...p,digest:reg(512)})):[];
 const foundOut=target?z():null;
 const pathOut=pathLayout.map(p=>({...p,left:reg(512),right:reg(512)}));
 const output=[validOut,...routedOut.flatMap(p=>p.digest),...(target?[foundOut,...pathOut.flatMap(p=>[...p.left,...p.right])]:[])];
 const outputEnd=next;
 const segments=[];let pending=[];
 const emit=(...g)=>pending.push(g);
 const flush=()=>{if(pending.length){segments.push({kind:'gates',gates:pending});pending=[];}};
 const zero=z(),one=z();emit('X',one);
 const not=a=>{const t=z();emit('X',t);emit('CX',a,t);return t;};
 const and=(a,b)=>{if(a===b)return a;const t=z();emit('CCX',a,b,t);return t;};
 const xor=(a,b)=>{if(a===b)return zero;const t=z();emit('CX',a,t);emit('CX',b,t);return t;};
 const or=(a,b)=>xor(xor(a,b),and(a,b));
 const any=a=>a.reduce(or,zero),all=a=>a.reduce(and,one);
 const eqConst=(a,n)=>all(a.map((w,i)=>(n>>i)&1?w:not(w)));
 const equal=(a,b)=>all(a.map((w,i)=>not(xor(w,b[i]))));
 // Each node's matching active slots; no query-dependent control flow.
 const matches=Array.from({length:depth+1},(_,l)=>Array.from({length:2**(logTall-l)},(_,j)=>
   queries.map(q=>and(q.active,eqConst(q.index.slice(l),j)))));
 const occ=matches.map(layer=>layer.map(any));
 const flags=positions.map(p=>and(not(occ[p.level][p.index]),occ[p.level][p.index^1]));
 let prefix=Array(countBits).fill(zero);
 const ranks=[];
 for(const flag of flags){
   ranks.push(prefix);
   let carry=flag;const v=[];
   for(const w of prefix){v.push(xor(w,carry));carry=and(w,carry);}
   prefix=v;
 }
 const checks=[any(queries.map(q=>q.active)),equal(prefix,count),any(Array.from({length:compactSlots+1},(_,i)=>eqConst(count,i)))];
 const routed=positions.map((p,i)=>{
   const d=reg(512);
   for(let k=0;k<compactSlots;k++){
     const use=and(flags[i],eqConst(ranks[i],k));
     for(let b=0;b<512;b++)emit('CCX',use,compact[k][b],d[b]);
   }
   return d;
 });
 const select=(level,j)=>{
   const d=reg(512);let seen=zero;
   const m=matches[level][j];
   const group=levels.indexOf(level);
   for(let i=0;i<slots;i++){
     const choose=and(m[i],not(seen));seen=or(seen,m[i]);
     for(let b=0;b<512;b++)emit('CCX',choose,queries[i].groups[group].digest[b],d[b]);
   }
   // Reject inconsistent supplied digests for duplicate/projected positions.
   for(let i=0;i<slots;i++)checks.push(or(not(m[i]),equal(d,queries[i].groups[group].digest)));
   return d;
 };
 const pathInputs=[];
 const hash=(left,right,meta)=>{
   if(target&&pathLayout.some(p=>p.level===meta.level&&p.index===meta.index&&p.kind===meta.kind))pathInputs.push({ ...meta,left,right });
   flush();const digest=reg(512);segments.push({kind:'hash',left,right,digest});return digest;
 };
 if(!routeOnly){
   let nodes=occ[0].map((_,j)=>select(0,j)),offset=0;
   for(let l=0;l<depth;l++){
     const children=nodes.map((d,j)=>{
       const r=reg(512);
       for(let b=0;b<512;b++){
         emit('CCX',occ[l][j],d[b],r[b]);
         emit('CX',routed[offset+j][b],r[b]);
       }
       return r;
     });
     offset+=nodes.length;
     nodes=occ[l+1].map((_,j)=>{
       const merged=hash(children[2*j],children[2*j+1],{level:l+1,index:j,kind:'merge'});
       return levels.includes(l+1)?hash(merged,select(l+1,j),{level:l+1,index:j,kind:'inject'}):merged;
     });
   }
   for(let j=0;j<nodes.length;j++)checks.push(or(not(occ[depth][j]),equal(nodes[j],cap[j])));
 }
 const valid=all(checks);
 const found=target?and(valid,occ[target.level][target.index]):null;
 flush();
 const copy=[['CX',valid,validOut]];
 for(let i=0;i<routedOut.length;i++)for(let b=0;b<512;b++)copy.push(['CCX',valid,routed[i][b],routedOut[i].digest[b]]);
 if(target){
   if(pathInputs.length!==pathOut.length)throw Error('PATH_LAYOUT');
   copy.push(['CX',found,foundOut]);
   pathOut.forEach((p,i)=>{
     const s=pathInputs[i];if(p.level!==s.level||p.index!==s.index||p.kind!==s.kind)throw Error('PATH_ORDER');
     p.left.forEach((w,j)=>copy.push(['CCX',found,s.left[j],w]));
     p.right.forEach((w,j)=>copy.push(['CCX',found,s.right[j],w]));
   });
 }
 return {logTall,capHeight,slots,compactSlots,levels,queries,count,compact,cap,output,validOut,routedOut,foundOut,pathOut,extractPosition:target,
  segments,copy,wireCount:next,ancillaCount:next-outputEnd,inputEnd,
  hashInvocations:segments.filter(s=>s.kind==='hash').length,
  normalized_digest_inputs:true,native_parser_composed:false,quantum_cpb_proved:false,pq128_demonstrated:false};
}

export function* digestCapGates(c,nodeOracle,hashScratch){
 const invoke=function*(s,inverse){
   if(s.kind==='hash'){yield* nodeOracle(s.left,s.right,s.digest,hashScratch);return;}
   if(inverse){for(let j=s.gates.length-1;j>=0;j--)yield s.gates[j];}
   else yield* s.gates;
 };
 for(const s of c.segments)yield* invoke(s,false);
 yield* c.copy;
 for(let i=c.segments.length-1;i>=0;i--)yield* invoke(c.segments[i],true);
}

export function runDigestCap(c,input,nodeOracle=null,scratchSize=0,target=null){
 if(c.hashInvocations&&typeof nodeOracle!=='function')throw Error('HASH_ORACLE_REQUIRED');
 if(!Number.isInteger(scratchSize)||scratchSize<0)throw Error('SCRATCH_SIZE');
 const b=new Uint8Array(c.wireCount+scratchSize);
 const put=(w,v)=>{if(!(v instanceof Uint8Array)||v.length!==64)throw Error('DIGEST_WIDTH');w.forEach((x,i)=>b[x]=(v[i>>3]>>(i&7))&1);};
 if(!Array.isArray(input.queries)||input.queries.length>c.slots||!Number.isInteger(input.count)||input.count<0||input.count>=2**c.count.length||
 !Array.isArray(input.compact)||input.compact.length!==c.compactSlots||!Array.isArray(input.cap)||input.cap.length!==c.cap.length)throw Error('CAP_INPUT');
 input.queries.forEach((q,i)=>{
   if(typeof q.active!=='boolean'||!Number.isInteger(q.index)||q.index<0||q.index>=2**c.logTall||!Array.isArray(q.groups)||q.groups.length!==c.levels.length)throw Error('QUERY_INPUT');
   const r=c.queries[i];b[r.active]=Number(q.active);r.index.forEach((w,j)=>b[w]=(q.index>>j)&1);
   r.groups.forEach((g,j)=>put(g.digest,q.groups[j]));
 });
 c.count.forEach((w,j)=>b[w]=(input.count>>j)&1);
 c.compact.forEach((w,i)=>put(w,input.compact[i]));c.cap.forEach((w,i)=>put(w,input.cap[i]));
 if(target!==null){if(!(target instanceof Uint8Array)||target.length!==c.output.length||target.some(x=>x>1))throw Error('CAP_TARGET');c.output.forEach((w,i)=>b[w]=target[i]);}
 const initial=b.slice();let gates=0;
 for(const [op,a,d,e] of digestCapGates(c,nodeOracle,c.wireCount)){
   if(op==='X')b[a]^=1;else if(op==='CX')b[d]^=b[a];else if(op==='CCX')b[e]^=b[a]&b[d];else throw Error('CAP_GATE');
   gates++;
 }
 const out=Uint8Array.from(c.output,w=>b[w]);c.output.forEach(w=>b[w]=initial[w]);
 if(b.some((x,i)=>x!==initial[i]))throw Error('DIRTY_CAP_WORKSPACE');
 return {out,gates,wires:b.length,cleanWorkspace:true};
}

export function decodeRoute(c,out){
 if(out.length!==c.output.length)throw Error('ROUTE_OUTPUT');
 return {valid:!!out[0],digests:c.routedOut.map((p,i)=>({...p,digest:Uint8Array.from({length:64},(_,j)=>{
   let x=0;for(let k=0;k<8;k++)x|=out[1+i*512+j*8+k]<<k;return x;
 })}))};
}

export function createNodeOracle(schedule,bitGates){
 // Exact native node domain followed by two 64-byte digests.
 const domain=Uint8Array.from([...Array.from('AEGIS_V4_P3_NODE_SHA512_V2',s=>s.charCodeAt(0)),0]);
 if(schedule.byteLength!==domain.length+128)throw Error('NODE_SCHEDULE');
 const padded=new Uint8Array(schedule.inputs.length*8);padded.set(domain);
 padded[schedule.byteLength]=128;let l=BigInt(schedule.byteLength)*8n;
 for(let i=padded.length-1;i>=padded.length-16;i--){padded[i]=Number(l&255n);l>>=8n;}
 const bit=(byte,k)=>Math.floor(byte/8)*64+(7-byte%8)*8+k;
 const scratchSize=schedule.wordCount*64+64;
 function* oracle(left,right,digest,base){
   const init=[];
   for(let i=0;i<padded.length;i++)for(let k=0;k<8;k++){
     const w=base+bit(i,k);
     if(i>=domain.length&&i<domain.length+128){
       const j=(i-domain.length)*8+k;init.push(['CX',j<512?left[j]:right[j-512],w]);
     }else if((padded[i]>>k)&1)init.push(['X',w]);
   }
   yield* init;
   const map=w=>w<scratchSize?base+w:digest[Math.floor((w-scratchSize)/64)*64+(7-Math.floor(((w-scratchSize)%64)/8))*8+(w-scratchSize)%8];
   for(const [op,...w] of bitGates(schedule))yield [op,...w.map(map)];
   for(let i=init.length-1;i>=0;i--)yield init[i];
 }
 return {oracle,scratchSize};
}
