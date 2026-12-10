// Source-derived public native shape -> exact conditional bounds; no PQ128 claim.
import {rrbrScreen} from './rrbr-native-extracted-oracle-state.mjs';
function req(v,e){if(!v)throw Error(e);}
function nativeNumerators(s){
 const get=k=>{req(Number.isSafeInteger(s[k])&&s[k]>0,"SHAPE "+k);return BigInt(s[k]);};
 const n=get("trace_rows"),N=get("lde_rows"),w=get("wires"),g=get("gates"),m=get("constraints"),dM=get("full_selector_degree"),c=get("quotient_chunks"),L=get("gamma_terms")-1n,K=7n*N/32n,d=N/8n;
 req(N===16n*n&&get("coverage_K")===K&&3n*g<2013265921n&&w<2013265921n&&s.extension===16&&s.queries===768&&s.random_codewords===16&&s.interactions===4,"PROFILE");
 req(get("gamma_terms")===124n+32n*(c+get("packed_lookups")),"LADDER");
 req(c>1n&&d+1n+2n*K<=N,"DEGREE");
 const max=(a,b)=>a>b?a:b;
 const identity=max(2n*n*dM,(c+2n)*n);
 // Conservative extra zeta poles for two distinct point maps zeta and g*zeta.
 const pole=2n*N;
 return {top:N,extension:s.extension,queries:s.queries,folds:s.folds,
   lookupNumerator:6n*w-2n,aliNumerator:m-1n,oodNumerator:identity+pole,
   gammaNumerator:max((d+2n)*(d+2n*K+1n)*L,L*(K+1n)),
   foldNumerator:2n*(K+1n),identityNumerator:identity,poleNumerator:pole};
}
function maskBudget({maskHeight,queryCount,extensionDegree,pointCount}){
 for(const v of [maskHeight,queryCount,extensionDegree,pointCount])req(Number.isSafeInteger(v)&&v>=0,"MASK");
 req(maskHeight>0&&extensionDegree>0,"MASK");
 const conditions=queryCount+extensionDegree*pointCount;
 return {maxBaseLinearConditions:conditions,remainingMaskDimension:maskHeight-conditions,
 fixedPointMarginalUniform:maskHeight>=conditions,upstreamBudgetPass:maskHeight>=2*(queryCount+extensionDegree*Math.max(1,pointCount)),
 fullPrivacyProved:false};
}
export {nativeNumerators,maskBudget};
export function closure(s){
 const b=nativeNumerators(s),screen=rrbrScreen(b),terminal=screen.terms.terminal;
 const nonterminal=Object.entries(screen.terms).filter(([k])=>k!=='terminal');
 return {numerators:Object.fromEntries(Object.entries(b).filter(([k,v])=>typeof v==='bigint').map(([k,v])=>[k,v.toString()])),
   algebraicTermsBelowTerminal:nonterminal.every(([,x])=>x.n*terminal.d<=terminal.n*x.d),
   conditionalResidualComponentPass:screen.componentPass,
   conditionalBits:Object.fromEntries(Object.entries(screen.terms).map(([k,x])=>[k,Math.log2(Number(x.d>>BigInt(Math.max(0,x.d.toString(2).length-53))))+Math.max(0,x.d.toString(2).length-53)-(x.n===0n?-Infinity:Math.log2(Number(x.n>>BigInt(Math.max(0,x.n.toString(2).length-53))))+Math.max(0,x.n.toString(2).length-53))])),
   mask:maskBudget({maskHeight:s.mask_height,queryCount:s.queries,extensionDegree:s.extension,pointCount:s.max_points_per_matrix}),
   nativeRrbrProved:false,privacyProved:false,pq128Demonstrated:false};
}
