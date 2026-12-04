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
