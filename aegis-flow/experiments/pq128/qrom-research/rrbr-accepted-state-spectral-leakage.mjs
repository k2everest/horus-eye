// Coherent Dirichlet spectral leakage witness and conditional budget.
function req(x,e){if(!x)throw Error(e);}
function filter(lambda,L){req(Number.isFinite(lambda)&&lambda>=0&&lambda<=1&&Number.isSafeInteger(L)&&L>=1,"INPUT");if(lambda===0)return 1;const t=Math.asin(Math.sqrt(lambda));return Math.sin(L*t)**2/(L*L*lambda);}
function leakageBudget({L,attempts=1n<<32n,reads=141283n,collapseBits=null,gatePerReflection=1n,queriesPerReflection=1n,deltaScope="per_read",targetBits=130n}){
 for(const x of [L,attempts,reads,gatePerReflection,queriesPerReflection,targetBits])req(typeof x==="bigint"&&x>=0n,"INPUT");
 req(L>0n&&(L&(L-1n))===0n&&attempts>0n&&attempts<=1n<<32n&&reads>0n&&gatePerReflection>0n&&queriesPerReflection>0n&&targetBits<=4096n&&["per_read","global"].includes(deltaScope),"SHAPE");
 if(collapseBits!==null)req(typeof collapseBits==="bigint"&&collapseBits>=0n&&collapseBits<=4096n,"COLLAPSE");
 // One final low-sector test per attempted receipt, comparing hybrid
 // full schedule with a baseline whose final state still has accepted weights.
 const scale=1n<< (collapseBits===null?0n:collapseBits);
 const hybridMultiplicity=deltaScope==="per_read"?attempts*reads:1n;
 const den=L*L*scale;
 const num=2n*attempts*scale+(collapseBits===null?0n:2n*hybridMultiplicity*L*L);
 const reflections=2n*(L-1n);
 return {L,attempts,reads,thresholdNumerator:1n,thresholdDenominator:16n*L*L,
  baselineNumerator:2n*attempts,baselineDenominator:L*L,
  hybridMultiplicity,collapseMissing:collapseBits===null,
  lowSectorUpperNumerator:collapseBits===null?null:num,lowSectorUpperDenominator:collapseBits===null?null:den,
  conditionalPass:collapseBits!==null&&(num<<targetBits)<=den,
  filterReflections:reflections,oneFilterGateEnvelope:reflections*gatePerReflection,
  oneFilterQueryEnvelope:reflections*queriesPerReflection,
  oneFilterQ64Pass:reflections*queriesPerReflection<=1n<<64n,
  originalBaselinePreservationRequired:true,collapseApplicabilityProved:false,nativeRepairProved:false,pq128Demonstrated:false};
}
function minPow2L(A,bits){req(typeof A==="bigint"&&A>0n&&typeof bits==="bigint"&&bits>=0n&&bits<=4096n,"INPUT");let L=1n;while(L*L< (2n*A<<bits))L*=2n;return L;}
function commutatorScreen({baselineHighThreshold,lowThreshold,intertwiningNorm,acceptedMass=1}){for(let x of [baselineHighThreshold,lowThreshold,intertwiningNorm,acceptedMass])req(Number.isFinite(x)&&x>=0,"INPUT");req(baselineHighThreshold>lowThreshold&&baselineHighThreshold<=1&&acceptedMass<=1,"GAP");let eta=intertwiningNorm/(baselineHighThreshold-lowThreshold);return Math.min(acceptedMass,(Math.sqrt(Math.min(acceptedMass,baselineHighThreshold))+eta*Math.sqrt(acceptedMass))**2);}
function avgMatrix(lambda,L){let t=Math.asin(Math.sqrt(lambda)),a=0,b=0;for(let j=0;j<L;j++){a+=Math.cos(2*j*t)/L;b+=Math.sin(2*j*t)/L;}return a*a+b*b;}
export {filter,leakageBudget,minPow2L,commutatorScreen,avgMatrix};
