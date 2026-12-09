// Canonical extraction only: do not use this transform before native MMCS hashing.
export function compileMontgomeryDecode(){
 const p=2013265921n,input=Array.from({length:32},(_,i)=>i),output=Array.from({length:33},(_,i)=>32+i);
 let next=65;const g=[],z=()=>next++;
 const zero=z(),one=z();g.push(['X',one]);
 const not=a=>{const t=z();g.push(['X',t],['CX',a,t]);return t;};
 const and=(a,b)=>{if(a===b)return a;const t=z();g.push(['CCX',a,b,t]);return t;};
 const xor=(a,b)=>{if(a===b)return zero;const t=z();g.push(['CX',a,t],['CX',b,t]);return t;};
 const or=(a,b)=>xor(xor(a,b),and(a,b));
 let eq=one,less=zero;
 for(let i=31;i>=0;i--){const bit=(p>>BigInt(i))&1n;if(bit)less=or(less,and(eq,not(input[i])));eq=and(eq,bit?input[i]:not(input[i]));}
 let x=input;
 for(let r=0;r<32;r++){
   let carry=zero;const sum=[];const odd=x[0];
   for(let i=0;i<33;i++){
     const a=x[i]??zero,b=(p>>BigInt(i))&1n?odd:zero;
     sum.push(xor(xor(a,b),carry));carry=or(and(a,b),and(carry,xor(a,b)));
   }
   x=sum.slice(1);
 }
 const copy=[['CX',less,output[0]]];
 x.forEach((w,i)=>copy.push(['CCX',less,w,output[i+1]]));
 return {input,output,wireCount:next,gates:[...g,...copy,...g.slice().reverse()]};
}

export function runMontgomeryDecode(c,raw,target=0n){
 if(typeof raw!=='bigint'||raw<0n||raw>=1n<<32n||typeof target!=='bigint'||target<0n||target>=1n<<33n)throw Error('MONTY_INPUT');
 const b=new Uint8Array(c.wireCount);
 c.input.forEach((w,i)=>b[w]=Number((raw>>BigInt(i))&1n));c.output.forEach((w,i)=>b[w]=Number((target>>BigInt(i))&1n));
 const initial=b.slice();
 for(const [op,a,d,e] of c.gates){if(op==='X')b[a]^=1;else if(op==='CX')b[d]^=b[a];else if(op==='CCX')b[e]^=b[a]&b[d];else throw Error('GATE');}
 let out=0n;c.output.forEach((w,i)=>{out|=BigInt(b[w])<<BigInt(i);b[w]=initial[w];});
 if(b.some((x,i)=>x!==initial[i]))throw Error('DIRTY_MONTY');
 return out;
}
