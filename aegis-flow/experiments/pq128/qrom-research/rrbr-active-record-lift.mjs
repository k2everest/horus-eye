// Lossless active-record dictionary and coherent Check lift query accounting.
export function encodeActive(keys){
 const ordered=keys.slice().sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
 if(new Set(ordered.map(x=>x.key)).size!==ordered.length)throw Error("DUP_KEY");
 const roots=[...new Set(ordered.flatMap(x=>x.caps.flat()))].sort((a,b)=>a<b?-1:a>b?1:0);
 const index=new Map(roots.map((x,i)=>[x,i]));
 return {roots,records:ordered.map(x=>({key:x.key,geometry:x.geometry,caps:x.caps.map(c=>c.map(y=>index.get(y))),payload:x.payload}))};
}

export function decodeActive(e){
 return e.records.map(x=>({key:x.key,geometry:x.geometry,caps:x.caps.map(c=>c.map(i=>{if(!Number.isInteger(i)||i<0||i>=e.roots.length)throw Error("INDEX");return e.roots[i];})),payload:x.payload}));
}

export function exactSensitiveSet(db,requests,absentKey,candidates,extract){
 // Tiny reference: compute exact local instability, not a claim that
 // enumerating the digest space is efficient. Compare complete label/trapdoor.
 const before=JSON.stringify(extract(db,requests));
 return candidates.filter(y=>JSON.stringify(extract([...db,{...absentKey,output:y}],requests))!==before);
}

export function frontierCalls({logTall,capHeight,indices,injectionLevels=[]}){
 if(!Number.isInteger(logTall)||logTall<0||logTall>27||!Number.isInteger(capHeight)||capHeight<0||capHeight>logTall||
 !Array.isArray(indices)||indices.some(i=>!Number.isSafeInteger(i)||i<0||i>=2**logTall)||
 new Set(injectionLevels).size!==injectionLevels.length||injectionLevels.some(l=>!Number.isInteger(l)||l<1||l>logTall-capHeight))throw Error("GEOMETRY");
 const I=new Set(injectionLevels),levels=[];
 let total=0;
 for(let l=0;l<=logTall-capHeight;l++){
   const occupied=new Set(indices.map(i=>Math.floor(i/2**l))).size;
   const calls=occupied*(l===0?1:1+2*Number(I.has(l)));
   total+=calls;levels.push({level:l,occupied,calls});
 }
 return {total,levels,cleanLift:2*total,cleanLiftAndErase:4*total,withOneCheckIo:5*total};
}

export function frontierUpper({logTall,capHeight,querySlots,injectionLevels=[]}){
 if(!Number.isInteger(logTall)||logTall<0||logTall>27||!Number.isInteger(capHeight)||capHeight<0||capHeight>logTall||
 !Number.isSafeInteger(querySlots)||querySlots<0||new Set(injectionLevels).size!==injectionLevels.length||
 injectionLevels.some(l=>!Number.isInteger(l)||l<1||l>logTall-capHeight))throw Error("GEOMETRY");
 const I=new Set(injectionLevels);let L=0;
 for(let l=0;l<=logTall-capHeight;l++)L+=Math.min(querySlots,2**(logTall-l))*(l===0?1:1+2*Number(I.has(l)));
 return L;
}

export function jointSupportBudget({t,w,a,digestBits=512}){
 if([t,w,a].some(v=>typeof v!=="bigint"||v<0n)||w>t||!Number.isInteger(digestBits)||digestBits<1||digestBits>4096)throw Error("BUDGET");
 const N=1n<<BigInt(digestBits),b=a>2n?a:2n;
 const S=b*t*(t-1n)/2n,S2=b*b*t*(t-1n)*(2n*t-1n)/6n;
 const sqrt=n=>{if(n<2n)return n;let l=0n,h=1n<<BigInt(Math.ceil(n.toString(2).length/2)+1);while(h-l>1n){const m=(l+h)>>1n;if(m*m>=n)h=m;else l=m;}return h;};
 const norm=sqrt(18n*w*S*N)+6n*sqrt(w*S2),num=norm*norm,den=N*N;
 const log=x=>{if(!x)return -Infinity;const k=Math.max(0,x.toString(2).length-53);return Math.log2(Number(x>>BigInt(k)))+k;};
 return {numerator:num<den?num:den,denominator:den,bits:Math.max(0,log(den)-log(num)),pq128Demonstrated:false};
}

export function localTests(extract){
 let roundTrips=0,disjoint=0,shared=0;
 for(let a=1;a<=4;a++)for(let k=1;k<=4;k++){
  const keys=Array.from({length:k},(_,i)=>({key:"k"+i,geometry:"leaf",caps:[Array.from({length:a},(_,j)=>i*a+j)],payload:[i,0,1]}));
  const e=encodeActive(keys);
  if(JSON.stringify(decodeActive(e))!==JSON.stringify(keys)||e.roots.length!==a*k)throw Error("ENCODE");
  // Single leaf record makes any one of the a*k independent cap roots
  // defined. It is a native depth-zero valid shape with canonical leaf.
  const req=keys.map(key=>({caps:key.caps[0],paths:key.caps[0].map((_,i)=>({cap:i,steps:[{tag:"leaf",n:1,canonicalBelow:2}]}))}));
  const s=exactSensitiveSet([],req,{tag:"leaf",input:[1]},Array.from({length:a*k+2},(_,i)=>i),extract);
  if(s.length!==a*k)throw Error("ROOT_LOWER_BOUND");
  roundTrips++;disjoint+=s.length;
  const sharedKeys=keys.map(x=>({...x,caps:[keys[0].caps[0].slice()]}));
  const se=encodeActive(sharedKeys);if(se.roots.length!==a||JSON.stringify(decodeActive(se))!==JSON.stringify(sharedKeys))throw Error("SHARED");
  shared+=se.roots.length;
 }
 let geometryChecks=0;
 for(let mask=0;mask<256;mask++){
  const indices=Array.from({length:8},(_,i)=>i).filter(i=>mask&(1<<i));
  for(let c=0;c<=3;c++)for(let s=0;s<(1<<(3-c));s++){
   const injectionLevels=Array.from({length:3-c},(_,i)=>i+1).filter(l=>s&(1<<(l-1)));
   const r=frontierCalls({logTall:3,capHeight:c,indices:[...indices,...indices],injectionLevels});
   if(r.total>frontierUpper({logTall:3,capHeight:c,querySlots:indices.length,injectionLevels})||r.cleanLift!==2*r.total||r.withOneCheckIo!==5*r.total)throw Error("BUDGET");
   geometryChecks++;
  }
 }
 return {roundTrips,disjoint,shared,geometryChecks};
}
