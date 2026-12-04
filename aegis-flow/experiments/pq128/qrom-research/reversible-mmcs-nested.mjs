// Fixed-shape research circuit; no quantum hardware or cryptographic certification.
export function compileNestedCircuit(capacity,plan,decoders,compile){
  if(!Number.isInteger(capacity)||capacity<1||capacity>4096||
     !Array.isArray(plan)||plan.length<1||plan.length>2000)throw Error('NESTED_CIRCUIT_LIMIT');
  let next=0;
  const reg=n=>Array.from({length:n},()=>next++);
  const addrBits=Math.ceil(Math.log2(capacity+1));
  const memory=reg(capacity*8),length=reg(addrBits);
  const validOut=reg(1)[0],cursorOut=reg(addrBits);
  const fields=plan.map(op=>({label:op.label,kind:op.kind,wires:reg(op.kind==='u64'?64:32)}));
  const output=[validOut,...cursorOut,...fields.flatMap(f=>f.wires)];
  const inputEnd=next;
  const start=reg(addrBits);
  const cache=new Map(),steps=[];
  let current=start,maxScratch=0;
  for(const op of plan){
    if(!['u64','babybear'].includes(op.kind)||!decoders[op.kind])throw Error('NESTED_KIND');
    const key=op.kind+':'+String(op.expected);
    if(!cache.has(key))cache.set(key,compile(capacity,decoders[op.kind],op.expected));
    const c=cache.get(key);
    const flags=reg(1)[0],cursor=reg(addrBits),value=reg(c.valueBits);
    steps.push({c,address:current,flags,cursor,value});
    current=cursor;maxScratch=Math.max(maxScratch,c.ancillas);
  }
  // Each cursor circuit cleans its own scratch, so all calls share it.
  const scratch=reg(maxScratch);
  for(const step of steps){
    step.map=[...memory,...step.address,step.flags,...step.cursor,...step.value,...scratch.slice(0,step.c.ancillas)];
    if(step.map.length!==step.c.wireCount)throw Error('CURSOR_LAYOUT');
  }
  // Compare final cursor to supplied logical byte length coherently.
  // The length is a register, not a classical branch.
  const finish=[];
  const equalBits=reg(addrBits);
  for(let i=0;i<addrBits;i++){
    finish.push(['X',equalBits[i]],['CX',current[i],equalBits[i]],['CX',length[i],equalBits[i]]);
  }
  const checks=[...steps.map(s=>s.flags),...equalBits];
  const chain=reg(checks.length-1);
  finish.push(['CCX',checks[0],checks[1],chain[0]]);
  for(let i=2;i<checks.length;i++)finish.push(['CCX',chain[i-2],checks[i],chain[i-1]]);
  const valid=chain.at(-1);
  const copy=[['CX',valid,validOut]];
  for(let i=0;i<addrBits;i++)copy.push(['CCX',valid,current[i],cursorOut[i]]);
  fields.forEach((f,i)=>f.wires.forEach((w,j)=>copy.push(['CCX',valid,steps[i].value[j],w])));
  const gateCount=2*steps.reduce((n,s)=>n+s.c.gates.length,0)+2*finish.length+copy.length;
  return {capacity,addrBits,memory,length,output,fields,cursorOut,validOut,steps,finish,copy,
    wireCount:next,ancillaCount:next-inputEnd,gateCount,
    fixedShape:true,fullNativeParserComplete:false,quantumCpbProved:false,pq128Demonstrated:false};
}

export function* nestedGates(c){
  if(c.variableSiblingCount){
    function* segment(s,reverse){
      const gates=s.kind==='cursor'?s.c.gates:s.gates;
      for(let i=0;i<gates.length;i++){
        const g=gates[reverse?gates.length-1-i:i];
        yield s.kind==='cursor'?[g[0],...g.slice(1).map(w=>s.map[w])]:g;
      }
    }
    for(const s of c.segments)yield* segment(s,false);
    yield* c.copy;
    for(let i=c.segments.length-1;i>=0;i--)yield* segment(c.segments[i],true);
    return;
  }
  // Emit a single flat, fixed gate stream. All control is at compilation
  // time; no gate scheduling depends on a byte, cursor or validity bit.
  for(const s of c.steps)for(const [op,...w] of s.c.gates)yield [op,...w.map(i=>s.map[i])];
  yield* c.finish;yield* c.copy;
  for(let i=c.finish.length-1;i>=0;i--)yield c.finish[i];
  for(let i=c.steps.length-1;i>=0;i--){
    const s=c.steps[i];
    for(let j=s.c.gates.length-1;j>=0;j--){
      const [op,...w]=s.c.gates[j];yield [op,...w.map(k=>s.map[k])];
    }
  }
}

export function runNestedCircuit(c,bytes,logicalLength=bytes.length,target=null){
  if(!(bytes instanceof Uint8Array)||bytes.length!==c.capacity||
    !Number.isInteger(logicalLength)||logicalLength<0||logicalLength>=2**c.addrBits)throw Error('NESTED_INPUT');
  const b=new Uint8Array(c.wireCount);
  c.memory.forEach((w,i)=>b[w]=(bytes[i>>3]>>(i&7))&1);
  c.length.forEach((w,i)=>b[w]=(logicalLength>>i)&1);
  if(target!==null){
    if(!(target instanceof Uint8Array)||target.length!==c.output.length||target.some(x=>x>1))throw Error('NESTED_TARGET');
    c.output.forEach((w,i)=>b[w]=target[i]);
  }
  const initial=b.slice();let count=0;
  for(const [op,a,d,e] of nestedGates(c)){
    if(op==='X')b[a]^=1;
    else if(op==='CX')b[d]^=b[a];
    else if(op==='CCX')b[e]^=b[a]&b[d];
    else throw Error('NESTED_GATE');
    count++;
  }
  if(count!==c.gateCount)throw Error('NESTED_GATE_COUNT');
  const out=Uint8Array.from(c.output,w=>b[w]);
  c.output.forEach(w=>b[w]=initial[w]);
  if(b.some((x,i)=>x!==initial[i]))throw Error('NESTED_DIRTY_WORKSPACE');
  return out;
}

export function decodeNestedOutput(c,out){
  if(!(out instanceof Uint8Array)||out.length!==c.output.length)throw Error('NESTED_OUTPUT');
  let at=1;
  const read=n=>{let v=0n;for(let i=0;i<n;i++)v|=BigInt(out[at++])<<BigInt(i);return v;};
  const cursor=Number(read(c.addrBits)),values=c.fields.map(f=>read(f.wires.length));
  return {valid:!!out[0],cursor,values};
}

// Fixed bound, variable sibling count encoded in a coherent register.
// The prefix (rows and salts) remains public-shape, but each of the
// eight words in a sibling slot is enabled iff slot < decoded count.
export function compileVariableSiblingCircuit(capacity,plan,decoders,compile,maxSiblings){
 if(!Number.isInteger(capacity)||capacity<1||capacity>4096||
   !Number.isInteger(maxSiblings)||maxSiblings<0||maxSiblings>64||
   !Array.isArray(plan)||plan.length>2000)throw Error('VARIABLE_PARSER_LIMIT');
 const countIndex=plan.findIndex(p=>p.label==='siblings.len');
 if(countIndex<0||plan.length!==countIndex+1+8*maxSiblings)throw Error('VARIABLE_PLAN');
 let next=0;const reg=n=>Array.from({length:n},()=>next++),z=()=>next++;
 const addrBits=Math.ceil(Math.log2(capacity+1));
 const memory=reg(capacity*8),length=reg(addrBits),validOut=z(),cursorOut=reg(addrBits);
 const fields=plan.map(op=>({label:op.label,kind:op.kind,wires:reg(op.kind==='u64'?64:32)}));
 const output=[validOut,...cursorOut,...fields.flatMap(f=>f.wires)],inputEnd=next;
 const start=reg(addrBits),zero=z(),one=z(),segments=[{kind:'gates',gates:[['X',one]]}];
 let pending=[],current=start,valid=one,count=null,maxScratch=0;
 const cache=new Map(),steps=[];
 const emit=(...g)=>pending.push(g);
 const flush=()=>{if(pending.length){segments.push({kind:'gates',gates:pending});pending=[];}};
 const not=a=>{const t=z();emit('X',t);emit('CX',a,t);return t;};
 const and=(a,b)=>{if(a===b)return a;const t=z();emit('CCX',a,b,t);return t;};
 const xor=(a,b)=>{if(a===b)return zero;const t=z();emit('CX',a,t);emit('CX',b,t);return t;};
 const or=(a,b)=>xor(xor(a,b),and(a,b));
 const eqConst=(a,n)=>a.reduce((v,w,i)=>and(v,(BigInt(n)>>BigInt(i))&1n?w:not(w)),one);
 const any=a=>a.reduce(or,zero);
 const values=[];
 for(let i=0;i<plan.length;i++){
   const op=plan[i],variable=i>countIndex;
   const expected=i===countIndex?null:op.expected;
   const key=op.kind+':'+String(expected);
   if(!cache.has(key))cache.set(key,compile(capacity,decoders[op.kind],expected));
   const c=cache.get(key);
   const enabled=variable?any(Array.from({length:maxSiblings-Math.floor((i-countIndex-1)/8)},(_,j)=>eqConst(count,Math.floor((i-countIndex-1)/8)+1+j))):one;
   const flag=z(),cursor=reg(addrBits),value=reg(c.valueBits);
   flush();
   const step={kind:'cursor',c,address:current,flag,cursor,value};
   steps.push(step);segments.push(step);maxScratch=Math.max(maxScratch,c.ancillas);
   // Cursor oracle always runs; only enabled fields contribute validity,
   // output or cursor advancement. Disabled slots leave cursor unchanged.
   valid=and(valid,or(not(enabled),flag));
   if(i===countIndex){count=value;valid=and(valid,any(Array.from({length:maxSiblings+1},(_,j)=>eqConst(count,j))));}
   values.push(value.map(w=>and(enabled,w)));
   current=cursor.map((w,j)=>xor(and(enabled,w),and(not(enabled),current[j])));
 }
 for(let i=0;i<addrBits;i++)valid=and(valid,not(xor(current[i],length[i])));
 flush();
 const scratch=reg(maxScratch);
 for(const s of steps)s.map=[...memory,...s.address,s.flag,...s.cursor,...s.value,...scratch.slice(0,s.c.ancillas)];
 const copy=[['CX',valid,validOut]];
 current.forEach((w,i)=>copy.push(['CCX',valid,w,cursorOut[i]]));
 fields.forEach((f,i)=>f.wires.forEach((w,j)=>copy.push(['CCX',valid,values[i][j],w])));
 const gateCount=2*segments.reduce((n,s)=>n+(s.kind==='cursor'?s.c.gates.length:s.gates.length),0)+copy.length;
 return {capacity,addrBits,memory,length,output,fields,validOut,cursorOut,segments,copy,wireCount:next,ancillaCount:next-inputEnd,gateCount,
 fixedShape:false,variableSiblingCount:true,maxSiblings,quantumCpbProved:false,pq128Demonstrated:false};
}
