// Classical labels of a controlled reversible path selection. NOT a
// quantum circuit, oracle extractor or proof of concrete SHA-512 collapsing.
const bad=()=>{throw new TypeError('INVALID_FIXED_POSITION_GEOMETRY')};
const pow=n=>Number.isInteger(n)&&n>=0&&n<=24;
export function fixedPositionSuffix({logTall,logMatrix,capHeight,position,queries}){
  if(!pow(logTall)||!pow(logMatrix)||!pow(capHeight)||capHeight>logMatrix||
    logMatrix>logTall||!Number.isInteger(position)||position<0||
    position>=2**logMatrix||!Array.isArray(queries)||!queries.length||
    queries.length>4096||queries.some(q=>!Number.isInteger(q)||q<0||q>=2**logTall))
    bad();
  const shift=logTall-logMatrix;
  const matching=queries.filter(q=>Math.floor(q/2**shift)===position);
  if(!matching.length)bad();
  // Workspace only. Never measure selected query or query set.
  const selected=Math.min(...matching);
  const steps=[];
  for(let h=logMatrix;h>capHeight;h--){
    const local=Math.floor(position/2**(logMatrix-h));
    steps.push({height:h,child:local%2,parent:Math.floor(local/2)});
  }
  return {selected,capIndex:Math.floor(position/2**(logMatrix-capHeight)),
    steps,conditional_geometry_only:true,quantum_cpb_proved:false};
}
// Exact Schur mask for computational-basis dephasing in a finite label model.
export function dephasingMask(labels){
  if(!Array.isArray(labels)||!labels.length||labels.length>256||
     labels.some(x=>typeof x!=='string'))throw new TypeError('INVALID_LABELS');
  return labels.map(a=>labels.map(b=>Number(a===b)));
}
export function multiplyMasks(a,b){
  if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length||
     a.some((r,i)=>!Array.isArray(r)||!Array.isArray(b[i])||
       r.length!==a.length||b[i].length!==a.length||
       [...r,...b[i]].some(x=>x!==0&&x!==1)))throw new TypeError('INVALID_MASKS');
  return a.map((r,i)=>r.map((x,j)=>x*b[i][j]));
}
export function pathDeterminesAnswer(paths,answers){
  const p=dephasingMask(paths),a=dephasingMask(answers);
  if(paths.length!==answers.length)throw new TypeError('INVALID_LABELS');
  return JSON.stringify(multiplyMasks(p,a))===JSON.stringify(p);
}
