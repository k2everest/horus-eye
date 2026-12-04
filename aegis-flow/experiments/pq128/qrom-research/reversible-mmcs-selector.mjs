// Research-only X/CX/CCX circuit over normalized opening slots; no measurement.
export function compilePositionSelector({logTall,logMatrix,position,slots,payloadBits}){
  const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  if(!int(logTall,1,24)||!int(logMatrix,0,logTall)||!int(position,0,2**logMatrix-1)||!int(slots,1,32)||!int(payloadBits,1,16384))throw new TypeError('INVALID_SELECTOR_GEOMETRY');
  let next=0;
  const reg=n=>Array.from({length:n},()=>next++);
  // Index wires are little endian. Slots are fixed-width and padded by active bits.
  const inputs=Array.from({length:slots},()=>({active:reg(1)[0],index:reg(logTall),payload:reg(payloadBits)}));
  const output={found:reg(1)[0],payload:reg(payloadBits)};
  const match=reg(slots),first=reg(slots),scratch=reg(Math.max(logMatrix+1,slots)-2>0?Math.max(logMatrix+1,slots)-2:0);
  const gates=[];
  const emit=(...g)=>gates.push(g);
  function mcx(controls,target){
    if(!controls.length){emit('X',target);return;}
    if(controls.length===1){emit('CX',controls[0],target);return;}
    if(controls.length===2){emit('CCX',controls[0],controls[1],target);return;}
    emit('CCX',controls[0],controls[1],scratch[0]);
    for(let i=2;i<controls.length-1;i++)emit('CCX',scratch[i-2],controls[i],scratch[i-1]);
    emit('CCX',scratch[controls.length-3],controls.at(-1),target);
    for(let i=controls.length-2;i>=2;i--)emit('CCX',scratch[i-2],controls[i],scratch[i-1]);
    emit('CCX',controls[0],controls[1],scratch[0]);
  }
  const shift=logTall-logMatrix;
  for(let s=0;s<slots;s++){
    const high=inputs[s].index.slice(shift);
    const negative=high.filter((_,i)=>((position>>i)&1)===0);
    for(const w of negative)emit('X',w);
    mcx([inputs[s].active,...high],match[s]);
    for(const w of negative)emit('X',w);
    for(let j=0;j<s;j++)emit('X',match[j]);
    mcx([...match.slice(0,s),match[s]],first[s]);
    for(let j=0;j<s;j++)emit('X',match[j]);
  }
  const compute=gates.slice();
  for(let s=0;s<slots;s++){
    emit('CX',first[s],output.found);
    for(let b=0;b<payloadBits;b++)emit('CCX',first[s],inputs[s].payload[b],output.payload[b]);
  }
  gates.push(...compute.reverse());
  return {inputs,output,ancillas:[...match,...first,...scratch],wireCount:next,gates,
    native_multiproof_parser_complete:false,quantum_cpb_proved:false,pq128_demonstrated:false};
}

export function runBasis(circuit,bits,inverse=false){
  if(!(bits instanceof Uint8Array)||bits.length!==circuit.wireCount||bits.some(x=>x>1))throw new TypeError('INVALID_BASIS_STATE');
  const b=bits.slice(),g=circuit.gates;
  for(let i=0;i<g.length;i++){
    const [op,a,c,d]=g[inverse?g.length-1-i:i];
    if(op==='X')b[a]^=1;
    else if(op==='CX')b[c]^=b[a];
    else if(op==='CCX')b[d]^=b[a]&b[c];
    else throw new TypeError('INVALID_GATE');
  }
  return b;
}

export function basisFixture(circuit,entries,targetFound=0,target=0){
  const b=new Uint8Array(circuit.wireCount);
  for(let i=0;i<entries.length;i++){
    const e=entries[i],r=circuit.inputs[i];b[r.active]=e.active;
    r.index.forEach((w,j)=>b[w]=(e.index>>j)&1);
    r.payload.forEach((w,j)=>b[w]=(e.payload>>j)&1);
  }
  b[circuit.output.found]=targetFound;
  circuit.output.payload.forEach((w,j)=>b[w]=(target>>j)&1);
  return b;
}

export function checkExhaustive(){
  const c=compilePositionSelector({logTall:3,logMatrix:2,position:1,slots:3,payloadBits:4});
  let cases=0;
  for(let mask=0;mask<4096;mask++){
    const entries=Array.from({length:3},(_,i)=>({active:(mask>>(4*i+3))&1,index:(mask>>(4*i))&7,payload:(i*5+3)&15}));
    const first=entries.find(e=>e.active&&Math.floor(e.index/2)===1);
    const b=basisFixture(c,entries,1,9),out=runBasis(c,b);
    const expect=b.slice();expect[c.output.found]^=Number(!!first);
    if(first)c.output.payload.forEach((w,j)=>expect[w]^=(first.payload>>j)&1);
    if(out.some((x,i)=>x!==expect[i])||runBasis(c,out,true).some((x,i)=>x!==b[i]))throw Error('REVERSIBLE_SELECTOR_INVARIANT');
    cases++;
  }
  return {cases,wires:c.wireCount,gates:c.gates.length,ancillas:c.ancillas.length};
}
