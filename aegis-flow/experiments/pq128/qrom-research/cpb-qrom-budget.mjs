// Exact-integer ideal-QROM CPB arithmetic; never a concrete SHA512 certification.
export function mmcsGeometryBudget({logTall,capHeight,querySlots,injectionLevels=[],targetLevel=0}){
 const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
 if(!int(logTall,1,27)||!int(capHeight,0,logTall)||!int(querySlots,1,4096)||
 !Array.isArray(injectionLevels)||new Set(injectionLevels).size!==injectionLevels.length)throw Error('INVALID_GEOMETRY');
 const depth=logTall-capHeight;
 if(!injectionLevels.every(l=>int(l,1,depth))||!int(targetLevel,0,depth)||
 (targetLevel!==0&&!injectionLevels.includes(targetLevel)))throw Error('INVALID_TARGET_LAYER');
 // Dense schedule identical to the bounded compiler's public geometry;
 // extrapolated above its implemented limits, NOT an executable full tree.
 const n=l=>1n<<BigInt(logTall-l);
 let merge=0n;for(let l=1;l<=depth;l++)merge+=n(l);
 const inject=injectionLevels.reduce((a,l)=>a+n(l),0n);
 const leaf=BigInt(querySlots)*BigInt(1+injectionLevels.length);
 const d=1+depth-targetLevel+injectionLevels.filter(l=>l>=targetLevel).length;
 // One nativeByteCap XOR oracle calls each leaf twice and each cap hash
 // four times (compute/uncompute of each of the two cap calls).
 const callsPerExtractor=2n*leaf+4n*(merge+inject);
 // Common live test, preceding dephasings, optional answer dephasing,
 // label compute/uncompute on either side of challenge. Extra two
 // extractor calls and four global queries are conservative slack.
 const extra=(2n*BigInt(d)+8n)*callsPerExtractor+4n;
 return {depth,pathHashes:d,leafHashes:leaf,mergeHashes:merge,injectionHashes:inject,callsPerExtractor,reductionOverhead:extra,
 boundedCompilerGeometry:logTall<=5&&querySlots<=8,
 fullNativeGeometryVerified:false};
}

export function floorCubeRoot(n){
 if(typeof n!=='bigint'||n<0n)throw Error('CUBE_ROOT_INPUT');
 let lo=0n,hi=1n<<BigInt(Math.ceil(n.toString(2).length/3)+1);
 while(hi-lo>1n){const m=(hi+lo)>>1n;if(m*m*m<=n)lo=m;else hi=m;}
 return lo;
}

export function log2Big(n){
 if(n<=0n)throw Error('LOG_INPUT');
 const b=n.toString(2),k=Math.max(0,b.length-53);
 return Math.log2(Number(n>>BigInt(k)))+k;
}

export function assessCpbQrom({geometry,adversaryQueries,digestBits=512,targetAdvantageBits=128,invocations=1n}){
 if(typeof adversaryQueries!=='bigint'||adversaryQueries<0n||typeof invocations!=='bigint'||invocations<1n||
 !Number.isInteger(digestBits)||digestBits<1||digestBits>4096||
 !Number.isInteger(targetAdvantageBits)||targetAdvantageBits<1||targetAdvantageBits>4096)throw Error('INVALID_BUDGET');
 const g=mmcsGeometryBudget(geometry),q=adversaryQueries+g.reductionOverhead;
 const total=q<4n?4n:q;
 // Uniform 1251 constant covers both domain-size regimes (q>=4).
 const factor=2502n*BigInt(g.pathHashes)*invocations;
 const numerator=factor*total**3n,denominator=1n<<BigInt(digestBits);
 const exactPass=(numerator<<BigInt(targetAdvantageBits))<=denominator;
 const maxTotal=floorCubeRoot(digestBits>=targetAdvantageBits?
   (1n<<BigInt(digestBits-targetAdvantageBits))/factor:0n);
 const maxAdversary=maxTotal>=g.reductionOverhead&&maxTotal>=4n?maxTotal-g.reductionOverhead:null;
 const minDigest=( (numerator<<BigInt(targetAdvantageBits))-1n ).toString(2).length;
 return {...g,adversaryQueries,totalQueries:total,invocations,numerator,denominator,
  advantageBits:Math.max(0,digestBits-log2Big(numerator)),
  targetAdvantageBits,minimumIdealDigestBits:minDigest,maxAdversaryQueries:maxAdversary,
  maxAdversaryLog2:maxAdversary!==null&&maxAdversary>0n?log2Big(maxAdversary):null,
  idealModelNumericScreenPassed:exactPass,concreteSha512CollapsingProved:false,
  fullNativeAcceptanceEquivalence:false,pq128Demonstrated:false,productionReady:false};
}
