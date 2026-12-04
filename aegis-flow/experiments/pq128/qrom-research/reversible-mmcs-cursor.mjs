// Research-only reversible cursor and fixed-shape Postcard plan.
export function compileCursorStep(capacity,decoder,expected=null){
  if(!Number.isInteger(capacity)||capacity<1||capacity>4096)throw Error('CURSOR_CAPACITY');
  if(!['u64','babybear'].includes(decoder.kind))throw Error('CURSOR_KIND');
  const addrBits=Math.ceil(Math.log2(capacity+1));
  const valueBits=decoder.kind==='u64'?64:32;
  if(expected!==null&&(typeof expected!=='bigint'||expected<0n||expected>=1n<<BigInt(valueBits)))throw Error('EXPECTED_VALUE');
  const memory=Array.from({length:capacity*8},(_,i)=>i);
  const address=Array.from({length:addrBits},(_,i)=>memory.length+i);
  const output=Array.from({length:1+addrBits+valueBits},(_,i)=>memory.length+addrBits+i);
  let next=memory.length+addrBits+output.length;
  const g=[],z=()=>next++;
  const X=a=>g.push(['X',a]),CX=(a,b)=>g.push(['CX',a,b]),CCX=(a,b,c)=>g.push(['CCX',a,b,c]);
  const zero=z(),one=z();X(one);
  const not=a=>{const t=z();X(t);CX(a,t);return t;};
  const and=(a,b)=>{if(a===b)return a;const t=z();CCX(a,b,t);return t;};
  const xor=(a,b)=>{if(a===b)return zero;const t=z();CX(a,t);CX(b,t);return t;};
  const or=(a,b)=>xor(xor(a,b),and(a,b));
  const all=a=>a.reduce(and,one),any=a=>a.reduce(or,zero);
  const eq=(reg,n)=>all(reg.map((w,i)=>((n>>BigInt(i))&1n)?w:not(w)));
  const window=Array.from({length:decoder.inputWidth},z);
  // Read by a fixed scan of ALL possible starts, not an address-dependent branch.
  const hits=Array.from({length:capacity},(_,i)=>eq(address,BigInt(i)));
  for(let i=0;i<capacity;i++)for(let k=0;k<window.length&&i+(k>>3)<capacity;k++)
    CCX(hits[i],memory[(i+(k>>3))*8+(k&7)],window[k]);
  const decOut=Array.from({length:decoder.outputWidth},z);
  const map=[...window,...decOut,...Array.from({length:decoder.ancillas},z)];
  for(const [op,...w] of decoder.gates)g.push([op,...w.map(i=>map[i])]);
  const len=decoder.kind==='u64'?decOut.slice(1,5):[zero,zero,one,zero];
  const value=decoder.kind==='u64'?decOut.slice(5):decOut.slice(1);
  // Actual consumed length MUST fit, even if padded zeros would decode.
  const fit=[];
  for(let l=1;l<=(decoder.kind==='u64'?10:4);l++){
    if(l>capacity)continue;
    const at=any(hits.slice(0,capacity-l+1));
    fit.push(and(eq(len,BigInt(l)),at));
  }
  let valid=and(decOut[0],any(fit));
  if(expected!==null)valid=and(valid,eq(value,expected));
  // Derive next address; valid implies no overflow because next <= capacity.
  let carry=zero;const advance=[];
  for(let i=0;i<addrBits;i++){
    const a=address[i],b=len[i]??zero;
    advance.push(xor(xor(a,b),carry));
    carry=or(and(a,b),and(carry,xor(a,b)));
  }
  const selected=[valid,...advance.map(x=>and(valid,x)),...value.map(x=>and(valid,x))];
  const compute=g.slice();
  selected.forEach((w,i)=>CX(w,output[i]));
  g.push(...compute.reverse());
  return {capacity,kind:decoder.kind,addrBits,valueBits,memory,address,output,wireCount:next,gates:g,
    ancillas:next-memory.length-address.length-output.length,expected};
}

export function runCursorStep(c,bytes,address,target=null){
  if(!(bytes instanceof Uint8Array)||bytes.length!==c.capacity||!Number.isInteger(address)||address<0||address>=2**c.addrBits)throw Error('CURSOR_INPUT');
  const b=new Uint8Array(c.wireCount);
  for(let i=0;i<c.memory.length;i++)b[c.memory[i]]=(bytes[i>>3]>>(i&7))&1;
  c.address.forEach((w,i)=>b[w]=(address>>i)&1);
  if(target!==null){if(target.length!==c.output.length||target.some(v=>v!==0&&v!==1))throw Error('CURSOR_TARGET');c.output.forEach((w,i)=>b[w]=target[i]);}
  const before=b.slice();
  for(const [op,a,d,e] of c.gates){if(op==='X')b[a]^=1;else if(op==='CX')b[d]^=b[a];else if(op==='CCX')b[e]^=b[a]&b[d];else throw Error('GATE');}
  const out=Uint8Array.from(c.output,w=>b[w]);
  for(const w of c.output)b[w]=before[w];
  if(b.some((x,i)=>x!==before[i]))throw Error('CURSOR_DIRTY_WORKSPACE');
  return out;
}

export function cursorResult(c,b){
  const read=(start,n)=>{let v=0n;for(let i=0;i<n;i++)v|=BigInt(b[start+i])<<BigInt(i);return v;};
  return {valid:!!b[0],next:Number(read(1,c.addrBits)),value:read(1+c.addrBits,c.valueBits)};
}

export function nestedPostcardPlan(widths,queries,siblingCount,salts=16){
  const good=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  if(!Array.isArray(widths)||!good(widths.length,1,32)||widths.some(x=>!good(x,1,1024))||!good(queries,1,320)||!good(siblingCount,0,8192)||!good(salts,1,64))throw Error('NESTED_GEOMETRY');
  if(2+queries*(2+2*widths.length+widths.reduce((a,b)=>a+b,0)+salts*widths.length)+1+siblingCount*8>200000)throw Error('PLAN_LIMIT');
  const ops=[];
  const length=(n,label)=>ops.push({kind:'u64',expected:BigInt(n),label});
  const item=(kind,label)=>ops.push({kind,expected:null,label});
  for(const phase of ['rows','salts']){
    length(queries,phase+'.len');
    for(let q=0;q<queries;q++){
      length(widths.length,phase+'.'+q+'.len');
      for(let m=0;m<widths.length;m++){
        const n=phase==='rows'?widths[m]:salts;
        length(n,phase+'.'+q+'.'+m+'.len');
        for(let j=0;j<n;j++)item('babybear',phase+'.'+q+'.'+m+'.'+j);
      }
    }
  }
  length(siblingCount,'siblings.len');
  for(let i=0;i<siblingCount;i++)for(let j=0;j<8;j++)item('u64','siblings.'+i+'.'+j);
  return ops;
}

export function runNestedBasis(bytes,plan,compile,run,read,decoders){
  // Basis evaluator of a fixed composition of cursor XOR oracles.
  // The schedule is public; all cursor/validity registers are retained
  // until the reverse sweep. This evaluator is not a flattened circuit.
  const cache=new Map(),history=[],values=[];
  let cursor=0,valid=true;
  for(const op of plan){
    const key=op.kind+':'+String(op.expected);
    if(!cache.has(key))cache.set(key,compile(bytes.length,decoders[op.kind],op.expected));
    const c=cache.get(key),out=run(c,bytes,cursor),r=read(c,out);
    history.push({c,cursor,out});
    valid=valid&&r.valid;
    values.push(r.value);
    cursor=r.next;
  }
  valid=valid&&cursor===bytes.length;
  // The output includes only validity and values; invalid values masked.
  const result={valid,values:valid?values:values.map(()=>0n),finalCursor:valid?cursor:0};
  for(let i=history.length-1;i>=0;i--){
    const {c,cursor,out}=history[i];
    if(run(c,bytes,cursor,out).some(x=>x))throw Error('NESTED_UNCOMPUTE');
  }
  return {...result,cleanStepWorkspace:true,fullNativeParserComplete:false};
}
