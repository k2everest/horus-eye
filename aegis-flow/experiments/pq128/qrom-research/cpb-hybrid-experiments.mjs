// Conditional proof bookkeeping, not a concrete hash security estimator.
export function compileHybridPlan({logTall,capHeight,level,index,injectionLevels,groupElements}){
 const integer=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
 if(!integer(logTall,1,5)||!integer(capHeight,0,logTall)||!integer(level,0,logTall-capHeight)||
 !integer(index,0,2**(logTall-level)-1)||!integer(groupElements,1,512)||
 !Array.isArray(injectionLevels)||new Set(injectionLevels).size!==injectionLevels.length||
 injectionLevels.some(x=>!integer(x,1,logTall-capHeight))||
 (level!==0&&!injectionLevels.includes(level)))throw Error('HYBRID_GEOMETRY');
 const depth=logTall-capHeight;
 const up=[];
 if(level>0)up.push({level,index,kind:'inject',child:1});
 for(let l=level+1;l<=depth;l++){
   const j=index>>(l-level);
   up.push({level:l,index:j,kind:'merge',child:(index>>(l-level-1))&1});
   if(injectionLevels.includes(l))up.push({level:l,index:j,kind:'inject',child:0});
 }
 const top=up.slice().reverse().map(p=>({...p,domain:'AEGIS_V4_P3_NODE_SHA512_V2\0',payloadBytes:128}));
 top.push({level,index,kind:'leaf',child:null,domain:'AEGIS_V4_P3_LEAF_SHA512_V2\0',payloadBytes:Math.ceil(groupElements/2)*8});
 return {capIndex:index>>(depth-level),path:top,hybrids:top.length,
 conditionalOnly:true,concreteSha512CollapsingProved:false,pq128Demonstrated:false};
}

export function dephase(matrix,labels){
 if(!Array.isArray(labels)||!Array.isArray(matrix)||matrix.length!==labels.length||matrix.some(row=>!Array.isArray(row)||row.length!==labels.length))throw Error('DEPHASE_SHAPE');
 return matrix.map((row,i)=>row.map((x,j)=>labels[i]===labels[j]?x:0));
}

export function checkPathRefinesAnswer(path,answer){
 if(path.length!==answer.length)throw Error('LABEL_SHAPE');
 for(let i=0;i<path.length;i++)for(let j=0;j<path.length;j++)
   if(path[i]===path[j]&&answer[i]!==answer[j])return false;
 return true;
}

export function composeDephasings(matrix,labels){
 return labels.reduce((m,l)=>dephase(m,l),matrix);
}

export function conditionalBound(advantages){
 if(!Array.isArray(advantages)||!advantages.length||advantages.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1))throw Error('INVALID_ADVANTAGE');
 return {upperBound:Math.min(1,2*advantages.reduce((a,b)=>a+b,0)),assumptionsRequired:true,pq128Demonstrated:false};
}
