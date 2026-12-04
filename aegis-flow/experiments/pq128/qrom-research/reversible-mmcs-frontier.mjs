// Fixed binary frontier geometry; no hash security certification.
export function compileFrontier({logTall,capHeight,slots}){
  const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
  if(!int(logTall,1,8)||!int(capHeight,0,logTall)||!int(slots,1,32))throw Error('FRONTIER_GEOMETRY');
  let next=0;const reg=n=>Array.from({length:n},()=>next++);
  const input=Array.from({length:slots},()=>({active:reg(1)[0],index:reg(logTall)}));
  const positions=[];
  for(let l=0;l<logTall-capHeight;l++)for(let j=0;j<2**(logTall-l);j++)positions.push({level:l,index:j});
  const countBits=Math.max(1,Math.ceil(Math.log2(positions.length+1)));
  const output={nonempty:reg(1)[0],count:reg(countBits),boundary:positions.map(p=>({...p,flag:reg(1)[0],rank:reg(countBits)}))};
  const inputEnd=next;
  const compute=[];const z=()=>next++;
  const zero=z(),one=z();compute.push(['X',one]);
  const not=a=>{const t=z();compute.push(['X',t],['CX',a,t]);return t;};
  const and=(a,b)=>{if(a===b)return a;const t=z();compute.push(['CCX',a,b,t]);return t;};
  const xor=(a,b)=>{if(a===b)return zero;const t=z();compute.push(['CX',a,t],['CX',b,t]);return t;};
  const or=(a,b)=>xor(xor(a,b),and(a,b));
  const any=a=>a.reduce(or,zero);
  const neg=input.map(s=>s.index.map(not));
  let occ=Array.from({length:2**logTall},(_,j)=>any(input.map((s,k)=>{
    let m=s.active;for(let b=0;b<logTall;b++)m=and(m,(j>>b)&1?s.index[b]:neg[k][b]);return m;
  })));
  const flags=[];
  for(let l=0;l<logTall-capHeight;l++){
    for(let j=0;j<occ.length;j++)flags.push(and(not(occ[j]),occ[j^1]));
    occ=Array.from({length:occ.length/2},(_,j)=>or(occ[2*j],occ[2*j+1]));
  }
  const nonempty=any(input.map(s=>s.active));
  // Exclusive prefix count ranks active boundary nodes in native wire order.
  let count=Array(countBits).fill(zero);
  const ranks=[];
  for(const flag of flags){
    ranks.push(count.map(w=>and(flag,w)));
    let carry=flag;const n=[];
    for(const w of count){n.push(xor(w,carry));carry=and(w,carry);}
    count=n;
  }
  const copy=[['CX',nonempty,output.nonempty]];
  count.forEach((w,i)=>copy.push(['CX',w,output.count[i]]));
  flags.forEach((w,i)=>{
    copy.push(['CX',w,output.boundary[i].flag]);
    ranks[i].forEach((r,j)=>copy.push(['CX',r,output.boundary[i].rank[j]]));
  });
  const gates=[...compute,...copy,...compute.slice().reverse()];
  return {logTall,capHeight,slots,input,output,positions,countBits,gates,wireCount:next,ancillaCount:next-inputEnd,
    native_hash_reconstruction_complete:false,quantum_cpb_proved:false,pq128_demonstrated:false};
}

export function frontierOutputWires(c){return [c.output.nonempty,...c.output.count,...c.output.boundary.flatMap(x=>[x.flag,...x.rank])];}

export function runFrontier(c,entries,target=null){
  if(!Array.isArray(entries)||entries.length>c.slots||entries.some(e=>!e||typeof e.active!=='boolean'||!Number.isInteger(e.index)||e.index<0||e.index>=2**c.logTall))throw Error('FRONTIER_INPUT');
  const b=new Uint8Array(c.wireCount);
  entries.forEach((e,i)=>{const r=c.input[i];b[r.active]=Number(e.active);r.index.forEach((w,j)=>b[w]=(e.index>>j)&1);});
  const output=frontierOutputWires(c);
  if(target!==null){if(!(target instanceof Uint8Array)||target.length!==output.length||target.some(x=>x>1))throw Error('FRONTIER_TARGET');output.forEach((w,i)=>b[w]=target[i]);}
  const before=b.slice();
  for(const [op,a,d,e] of c.gates){if(op==='X')b[a]^=1;else if(op==='CX')b[d]^=b[a];else if(op==='CCX')b[e]^=b[a]&b[d];else throw Error('FRONTIER_GATE');}
  const out=Uint8Array.from(output,w=>b[w]);output.forEach(w=>b[w]=before[w]);
  if(b.some((x,i)=>x!==before[i]))throw Error('FRONTIER_DIRTY_WORKSPACE');
  return out;
}

export function decodeFrontier(c,out){
  if(!(out instanceof Uint8Array)||out.length!==frontierOutputWires(c).length)throw Error('FRONTIER_OUTPUT');
  let at=0;
  const read=n=>{let r=0;for(let i=0;i<n;i++)r+=out[at++]*2**i;return r;};
  const nonempty=!!read(1),count=read(c.countBits),boundary=[];
  for(const p of c.positions){const flag=read(1),rank=read(c.countBits);if(flag)boundary.push({...p,rank});else if(rank)throw Error('NONZERO_INACTIVE_RANK');}
  if(boundary.length!==count||boundary.some((p,i)=>p.rank!==i))throw Error('FRONTIER_RANK');
  return {nonempty,count,boundary};
}

export function referenceFrontier(logTall,capHeight,entries){
  let nodes=[...new Set(entries.filter(x=>x.active).map(x=>x.index))].sort((a,b)=>a-b);
  const nonempty=nodes.length>0,boundary=[];
  for(let l=0;l<logTall-capHeight;l++){
    const parents=[...new Set(nodes.map(x=>Math.floor(x/2)))];
    const present=new Set(nodes);
    for(const p of parents)for(let j=0;j<2;j++)if(!present.has(2*p+j))boundary.push({level:l,index:2*p+j,rank:boundary.length});
    nodes=parents;
  }
  return {nonempty,count:boundary.length,boundary};
}
