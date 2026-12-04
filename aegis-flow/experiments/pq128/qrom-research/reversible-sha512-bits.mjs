// Research-only elementary SHA512 gate compiler (streaming; no quantum hardware).
export function* sha512BitGates(schedule,reverse=false){
  // Word registers are little-endian bit indexed. All SSA target words
  // are distinct from the source words. Each macro is an XOR oracle.
  const W=64,wire=(r,b)=>r*W+b;
  const carry=schedule.wordCount*W;
  const target=carry+64;
  function* macro([name,t,a,b]){
    const dst=i=>wire(t,i),A=i=>wire(a,i),B=i=>wire(b,i);
    if(name==='const'){for(let i=0;i<W;i++)if((a>>BigInt(i))&1n)yield ['X',dst(i)];return;}
    if(name==='add'){
      // c0 is the constant zero, c1..c63 use fresh reusable scratch.
      // majority(a,b,c)=ab xor ac xor bc, then erase carries backwards.
      const cg=function*(i){
        yield ['CCX',A(i),B(i),carry+i];
        if(i){yield ['CCX',A(i),carry+i-1,carry+i];yield ['CCX',B(i),carry+i-1,carry+i];}
      };
      if(a===b){for(let i=1;i<W;i++)yield ['CX',A(i-1),dst(i)];return;}
      for(let i=0;i<63;i++)yield* cg(i);
      for(let i=0;i<W;i++){yield ['CX',A(i),dst(i)];yield ['CX',B(i),dst(i)];if(i)yield ['CX',carry+i-1,dst(i)];}
      for(let i=62;i>=0;i--)yield* [...cg(i)].reverse();
      return;
    }
    for(let i=0;i<W;i++){
      if(name==='xor'){if(a!==b){yield ['CX',A(i),dst(i)];yield ['CX',B(i),dst(i)];}}
      else if(name==='and'){yield a===b?['CX',A(i),dst(i)]:['CCX',A(i),B(i),dst(i)];}
      else if(name==='not'){yield ['X',dst(i)];yield ['CX',A(i),dst(i)];}
      else if(name==='rotr'){yield ['CX',A((i+b)%64),dst(i)];}
      else if(name==='shr'){if(i+b<64)yield ['CX',A(i+b),dst(i)];}
      else throw Error('UNKNOWN_SHA512_OP');
    }
  }
  // Overall compute-copy-uncompute is itself its inverse. For each
  // macro the effect is involutive on clean carry workspace.
  for(const operation of schedule.operations)yield* macro(operation);
  for(let j=0;j<8;j++)for(let i=0;i<W;i++)yield ['CX',wire(schedule.digest[j],i),target+j*W+i];
  for(let i=schedule.operations.length-1;i>=0;i--)yield* macro(schedule.operations[i]);
}

export function executeSha512Bits(schedule,padded,target=Array(8).fill(0n)){
  const count=schedule.wordCount*64+64+512;
  if(padded.length!==schedule.inputs.length||target.length!==8)throw Error('BAD_SHA512_REGISTERS');
  const b=new Uint8Array(count);
  const place=(n,base)=>{if(typeof n!=='bigint'||n<0n||n>=1n<<64n)throw Error('INVALID_WORD');for(let i=0;i<64;i++)b[base+i]=Number((n>>BigInt(i))&1n);};
  padded.forEach((n,i)=>place(n,i*64));
  target.forEach((n,i)=>place(n,schedule.wordCount*64+64+i*64));
  const original=b.slice();
  let gates=0;const byType={X:0,CX:0,CCX:0};
  for(const [op,a,c,d] of sha512BitGates(schedule)){
    if(op==='X')b[a]^=1;
    else if(op==='CX')b[c]^=b[a];
    else if(op==='CCX')b[d]^=b[a]&b[c];
    else throw Error('BAD_GATE');
    gates++;byType[op]++;
  }
  const start=schedule.wordCount*64+64;
  for(let i=0;i<start;i++)if(b[i]!==original[i])throw Error('DIRTY_SHA512_WORKSPACE');
  const output=Array.from({length:8},(_,j)=>{let n=0n;for(let i=0;i<64;i++)n|=BigInt(b[start+j*64+i])<<BigInt(i);return n;});
  return {output,gates,byType,wireCount:count,cleanWorkspace:true};
}
