// Reversible bounded primitive windows; canonical stricter research parser, no native multiproof claim.
export function compilePostcardWindow(kind){
  if(kind!=='u64'&&kind!=='babybear')throw Error('UNKNOWN_FIELD');
  const width=kind==='u64'?80:32,outputWidth=kind==='u64'?69:33;
  let next=width+outputWidth;
  const g=[],z=()=>next++;
  const X=a=>g.push(['X',a]),CX=(a,b)=>g.push(['CX',a,b]),CCX=(a,b,c)=>g.push(['CCX',a,b,c]);
  const zero=z(),one=z();X(one);
  const inv=a=>{const t=z();X(t);CX(a,t);return t;};
  const and=(a,b)=>{if(a===b)return a;const t=z();CCX(a,b,t);return t;};
  const xor=(a,b)=>{if(a===b)return zero;const t=z();CX(a,t);CX(b,t);return t;};
  const or=(a,b)=>xor(xor(a,b),and(a,b));
  const any=a=>a.reduce(or,zero);
  let result=[];
  if(kind==='u64'){
    let live=one;const ends=[],ok=[],values=Array(64).fill(zero);
    for(let j=0;j<10;j++){
      const data=Array.from({length:7},(_,i)=>8*j+i);
      const end=and(live,inv(8*j+7));ends.push(end);
      let canonical=j===0?one:any(data);
      if(j===9)canonical=and(data[0],inv(any(data.slice(1))));
      ok.push(and(end,canonical));
      for(let k=0;k<7&&7*j+k<64;k++)values[7*j+k]=and(live,data[k]);
      live=and(live,8*j+7);
    }
    const valid=any(ok);
    const size=Array.from({length:4},(_,i)=>any(ends.filter((_,j)=>((j+1)>>i)&1)));
    result=[valid,...size.map(x=>and(valid,x)),...values.map(x=>and(valid,x))];
  }else{
    // Binary serde uses the raw little-endian Montgomery residue.
    // Compare strictly against p without converting to canonical field form.
    const p=2013265921;let equal=one,less=zero;
    for(let i=31;i>=0;i--){
      const bit=(p>>>i)&1;
      if(bit)less=or(less,and(equal,inv(i)));
      equal=and(equal,bit?i:inv(i));
    }
    result=[less,...Array.from({length:32},(_,i)=>and(less,i))];
  }
  const compute=g.slice();
  result.forEach((r,i)=>CX(r,width+i));
  g.push(...compute.reverse());
  return {kind,inputWidth:width,outputWidth,wireCount:next,gates:g,ancillas:next-width-outputWidth,
    full_native_parser_complete:false};
}

export function runPostcardWindow(c,bytes,target=null){
  if(!(bytes instanceof Uint8Array)||bytes.length*8!==c.inputWidth)throw Error('WINDOW_LENGTH');
  const b=new Uint8Array(c.wireCount);
  for(let i=0;i<c.inputWidth;i++)b[i]=(bytes[i>>3]>>(i&7))&1;
  if(target){if(target.length!==c.outputWidth||target.some(x=>x!==0&&x!==1))throw Error('BAD_TARGET');b.set(target,c.inputWidth);}
  const input=b.slice(0,c.inputWidth);
  for(const [op,a,d,e] of c.gates){if(op==='X')b[a]^=1;else if(op==='CX')b[d]^=b[a];else if(op==='CCX')b[e]^=b[a]&b[d];else throw Error('BAD_GATE');}
  if(input.some((x,i)=>b[i]!==x)||b.slice(c.inputWidth+c.outputWidth).some(x=>x))throw Error('DIRTY_PARSER_WORKSPACE');
  return b.slice(c.inputWidth,c.inputWidth+c.outputWidth);
}

export function decodeWindowOutput(c,o){
  const read=(start,n)=>{let v=0n;for(let i=0;i<n;i++)v|=BigInt(o[start+i])<<BigInt(i);return v;};
  return c.kind==='u64'?{valid:!!o[0],length:Number(read(1,4)),value:read(5,64)}:{valid:!!o[0],value:read(1,32)};
}
