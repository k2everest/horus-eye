// Research-only inventory and fixed-tuple global CPB composition.
export function inventoryFromGeometry({inputHeights,publicIndex,foldArities,globalHeight,indices}){
 if(!Array.isArray(inputHeights)||!inputHeights.length||!Array.isArray(foldArities)||!Array.isArray(indices)||!indices.length||
 !Number.isInteger(globalHeight)||globalHeight<1||globalHeight>27||
 inputHeights.some(h=>!Number.isInteger(h)||h<1||h>globalHeight)||Math.max(...inputHeights)!==globalHeight||
 !Number.isInteger(publicIndex)||publicIndex<0||publicIndex>=inputHeights.length||
 indices.some(i=>!Number.isInteger(i)||i<0||i>=2**globalHeight))throw Error('INVENTORY_SHAPE');
 const add=(kind,i,h,pub)=>({kind,index:i,logRows:h,rows:2**h,publicPreprocessed:pub,
 querySlots:indices.length,distinctProjectedRows:new Set(indices.map(q=>Math.floor(q/2**(globalHeight-h)))).size});
 const commits=inputHeights.map((h,i)=>add('pcs_input',i,h,i===publicIndex));
 let h=globalHeight;
 foldArities.forEach((a,i)=>{if(!Number.isInteger(a)||a<1||a>h)throw Error('FOLD_ARITY');h-=a;commits.push(add('fri_fold',i,h,false));});
 return {commits,multiproofBatches:commits.length,privateBatches:commits.filter(x=>!x.publicPreprocessed).length,
 authenticatedRowSlots:commits.reduce((a,c)=>a+c.querySlots,0),distinctProjectedRows:commits.reduce((a,c)=>a+c.distinctProjectedRows,0),
 actualQuantumCpbInvocations:null,rbrKnowledgeSoundnessProved:false,pq128Demonstrated:false};
}

// One terminal clean CheckIO pass for binary Merkle batches whose
// matrices all share a height within each commitment. Bound each level
// uniformly over the sampled indices, regardless of how they were chosen.
export function terminalCheckIoUpperBound({
 inputHeights,publicIndex,foldArities,globalHeight,querySlots,capHeight=3,
}={}){
 if(!Number.isSafeInteger(querySlots)||querySlots<1||querySlots>4096)
  throw new TypeError('CHECKIO_QUERY_SLOTS');
 if(!Number.isSafeInteger(capHeight)||capHeight<0||capHeight>27)
  throw new TypeError('CHECKIO_CAP_HEIGHT');
 const geometry=inventoryFromGeometry({
  inputHeights,publicIndex,foldArities,globalHeight,indices:[0],
 });
 const commitments=geometry.commits.map(({kind,index,logRows})=>{
  let forwardHashes=0;
  for(let level=Math.min(capHeight,logRows);level<=logRows;level++)
   forwardHashes+=Math.min(querySlots,2**level);
  return {kind,index,logRows,forwardHashes,cleanCheckIoCalls:2*forwardHashes};
 });
 return {
  commitments,
  maxModeledCleanCheckIoCalls:commitments.reduce((n,c)=>n+c.cleanCheckIoCalls,0),
  quantumExtractionOracleCalls:null,
  quantumStateRestorationOracleCalls:null,
  pq128Demonstrated:false,
 };
}

export function interactiveCompilerDiagnostic({inputHeights,publicIndex,foldArities,globalHeight,querySlots}){
 if(!Number.isInteger(querySlots)||querySlots<1||querySlots>4096)throw Error('QUERY_SLOTS');
 // Geometry-only upper envelope: one hypothetical VC per cap. This
 // does not instantiate the source theorem's interactive IOP mapping.
 const g=inventoryFromGeometry({inputHeights,publicIndex,foldArities,globalHeight,indices:Array.from({length:querySlots},(_,i)=>i%2**globalHeight)});
 const weights=g.commits.map(c=>{
   const L=BigInt(c.rows),q=BigInt(Math.min(querySlots,c.rows));
   return {...c,hypotheticalTheoremWeight:L*(q+5n)};
 });
 return {weights,allWeight:weights.reduce((a,c)=>a+c.hypotheticalTheoremWeight,0n),
 privateWeight:weights.filter(c=>!c.publicPreprocessed).reduce((a,c)=>a+c.hypotheticalTheoremWeight,0n),
 multiproofBatches:g.multiproofBatches,privateBatches:g.privateBatches,authenticatedRowSlots:g.authenticatedRowSlots,
 theoremInstantiationProved:false,actualQuantumCpbInvocations:null};
}

export function jointSector({records,targets,decode}){
 const results=targets.map(t=>decode({...t,records}));
 return {kind:results.every(r=>r.kind==='complete')?'complete':results.some(r=>r.kind==='ambiguous')?'ambiguous':'missing',
 answer:results.every(r=>r.kind==='complete')?JSON.stringify(results.map(r=>r.answer)):null,results};
}

export function checkJointSectorBlocks(decode){
 const domain=[...['0000','0001','0100','0101'].map(payload=>({domain:'node',payload})),...['00','01'].map(payload=>({domain:'leaf',payload}))];
 const outputs=[null,'00','01','02'];
 const plan=child=>[{domain:'node',payloadBytes:2,child},{domain:'leaf',payloadBytes:1,child:null}];
 const targets=[{cap:'00',plan:plan(0),digestBytes:1},{cap:'01',plan:plan(1),digestBytes:1}];
 let blocks=0,completeBlocks=0,missingBlocks=0,ambiguousBlocks=0;
 for(let n=0;n<outputs.length**domain.length;n++){
   const db=domain.map((r,i)=>({...r,output:outputs[Math.floor(n/outputs.length**i)%outputs.length]})).filter(r=>r.output!==null);
   for(const x of domain){
     const rest=db.filter(r=>r.domain!==x.domain||r.payload!==x.payload);
     const base=jointSector({records:rest,targets,decode});
     const v=outputs.map(y=>({y,...jointSector({records:y===null?rest:[...rest,{...x,output:y}],targets,decode})}));
     const good=v.filter(t=>t.kind==='complete');
     if(base.kind==='complete'){
       if(good.some(t=>t.answer!==base.answer)||v.filter(t=>t.kind!=='complete').length>4)throw Error('JOINT_COMPLETE');
       completeBlocks++;
     }else if(base.kind==='missing'){
       if(good.length>1)throw Error('JOINT_MISSING');
       missingBlocks++;
     }else{
       if(good.length)throw Error('JOINT_AMBIGUOUS');
       ambiguousBlocks++;
     }
     blocks++;
   }
 }
 return {blocks,completeBlocks,missingBlocks,ambiguousBlocks};
}

export function ceilSqrt(n){
 if(n<0n)throw Error('SQRT');if(n<2n)return n;
 let lo=0n,hi=1n<<BigInt(Math.ceil(n.toString(2).length/2)+1);
 while(hi-lo>1n){const m=(lo+hi)>>1n;if(m*m>=n)hi=m;else lo=m;}return hi;
}

export function jointBudget({Q,C,D,digestBits=512,advantageBits=128}){
 if(typeof Q!=='bigint'||Q<0n||typeof C!=='bigint'||C<1n||typeof D!=='bigint'||D<1n||D>C||
 !Number.isInteger(digestBits)||digestBits<1||digestBits>4096||!Number.isInteger(advantageBits)||advantageBits<1||advantageBits>4096)throw Error('JOINT_BUDGET');
 const N=1n<<BigInt(digestBits),q=Q+2n*C+4n;
 const residual=4n*ceilSqrt(2n*D*N),regime=q>=64n*D;
 const numerator=8n*q**3n+9n*residual,denominator=9n*N;
 const log=n=>{const k=Math.max(0,n.toString(2).length-53);return Math.log2(Number(n>>BigInt(k)))+k;};
 return {q,residual,numerator,denominator,regime,bits:regime?Math.max(0,log(denominator)-log(numerator)):null,
 conditionalNumericScreenPassed:regime&&(numerator<<BigInt(advantageBits))<=denominator,
 jointExtractorImplemented:false,adaptiveRewindingCompositionProved:false,rbrKnowledgeSoundnessProved:false,pq128Demonstrated:false};
}
