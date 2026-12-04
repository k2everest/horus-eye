// Research-only reversible word-XOR oracle. Not a compiled bit-level SHA-512 circuit.
export function sha512Schedule(byteLength){
  if(!Number.isInteger(byteLength)||byteLength<0||byteLength>4096)throw new TypeError('INVALID_LENGTH');
  const M=(1n<<64n)-1n;
  const primes=[];
  for(let p=2;primes.length<80;p++)if(primes.every(q=>p%q!==0))primes.push(p);
  function root(n,k){let lo=0n,hi=1n<<68n;while(hi-lo>1n){const m=(hi+lo)>>1n;if(m**BigInt(k)<=n)lo=m;else hi=m;}return lo;}
  const constants=primes.map(p=>root(BigInt(p)<<192n,3)&M);
  const initial=primes.slice(0,8).map(p=>root(BigInt(p)<<128n,2)&M);
  const blocks=Math.ceil((byteLength+17)/128),inputs=Array.from({length:blocks*16},(_,i)=>i);
  let next=inputs.length;const operations=[];
  const constant=v=>{const t=next++;operations.push(['const',t,v]);return t;};
  const op=(name,...args)=>{const t=next++;operations.push([name,t,...args]);return t;};
  const xor=(...a)=>a.reduce((x,y)=>op('xor',x,y));
  const add=(...a)=>a.reduce((x,y)=>op('add',x,y));
  const r=(x,n)=>op('rotr',x,n),s=(x,n)=>op('shr',x,n),and=(x,y)=>op('and',x,y),not=x=>op('not',x);
  let H=initial.map(constant);const K=constants.map(constant);
  for(let block=0;block<blocks;block++){
    const W=inputs.slice(block*16,block*16+16);
    for(let i=16;i<80;i++){const a=W[i-15],b=W[i-2];W.push(add(W[i-16],xor(r(a,1),r(a,8),s(a,7)),W[i-7],xor(r(b,19),r(b,61),s(b,6))));}
    let [a,b,c,d,e,f,g,h]=H;
    for(let i=0;i<80;i++){
      const T1=add(h,xor(r(e,14),r(e,18),r(e,41)),xor(and(e,f),and(not(e),g)),K[i],W[i]);
      const T2=add(xor(r(a,28),r(a,34),r(a,39)),xor(and(a,b),and(a,c),and(b,c)));
      [a,b,c,d,e,f,g,h]=[add(T1,T2),a,b,c,add(d,T1),e,f,g];
    }
    H=H.map((v,i)=>add(v,[a,b,c,d,e,f,g,h][i]));
  }
  return {byteLength,blocks,inputs,operations,digest:H,workspaceWords:next-inputs.length,wordCount:next,bit_gate_netlist_complete:false};
}

export function paddedWords(bytes){
  if(!(bytes instanceof Uint8Array))throw new TypeError('INVALID_BYTES');
  const n=128*Math.ceil((bytes.length+17)/128);const p=new Uint8Array(n);p.set(bytes);p[bytes.length]=128;
  let l=BigInt(bytes.length)*8n;for(let i=n-1;i>=n-16;i--){p[i]=Number(l&255n);l>>=8n;}
  const w=[];for(let i=0;i<n;i+=8){let x=0n;for(let j=0;j<8;j++)x=(x<<8n)|BigInt(p[i+j]);w.push(x);}return w;
}

export function runSha512Oracle(schedule,bytes,target=Array(8).fill(0n)){
  const M=(1n<<64n)-1n;
  if(!(bytes instanceof Uint8Array)||bytes.length!==schedule.byteLength||target.length!==8||target.some(x=>typeof x!=='bigint'||x<0n||x>M))throw new TypeError('INVALID_INPUT');
  const input=paddedWords(bytes),w=[...input,...Array(schedule.workspaceWords).fill(0n)];
  const apply=([op,t,a,b])=>{let v;switch(op){
    case 'const':v=a;break;case 'xor':v=w[a]^w[b];break;case 'and':v=w[a]&w[b];break;
    case 'not':v=w[a]^M;break;case 'add':v=(w[a]+w[b])&M;break;
    case 'rotr':v=((w[a]>>BigInt(b))|(w[a]<<BigInt(64-b)))&M;break;
    case 'shr':v=w[a]>>BigInt(b);break;default:throw Error('INVALID_OP');
  }w[t]^=v;};
  for(const op of schedule.operations)apply(op);
  const output=target.map((x,i)=>x^w[schedule.digest[i]]);
  for(let i=schedule.operations.length-1;i>=0;i--)apply(schedule.operations[i]);
  if(w.slice(input.length).some(x=>x!==0n)||input.some((x,i)=>w[i]!==x))throw Error('UNCLEAN_WORKSPACE');
  return {output,cleanWorkspace:true,wordOracleInvocations:2*schedule.operations.length+8};
}

export function wordHex(w){return w.map(x=>x.toString(16).padStart(16,'0')).join('');}
