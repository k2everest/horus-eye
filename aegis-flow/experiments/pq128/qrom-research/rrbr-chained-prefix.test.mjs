import test from 'node:test';
import {canonicalHistory,exceptionalOutputs,validateKnownHistory,chainBudget} from './rrbr-chained-prefix.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){
 let count=0;const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),h=n=>n.toString(16).padStart(2,"0");
 const records=[{input:"fa01",output:"12"},{input:"1202",output:"34"},{input:"3403",output:"56"}],args={seed:"fa",digestBytes:1,maxDepth:8};
 req(validateKnownHistory({...args,addresses:["fa01","1202","3403","5604"],records}),"COMPLETE_CHAIN");count++;
 const amb=[{input:"fa01",output:"fa"}];
 req(canonicalHistory({...args,address:"fa02",records:amb}).candidates.length===2,"GENESIS_AMBIGUITY");count++;
 req(!validateKnownHistory({...args,addresses:["fa01","1202","3403"],records:records.slice(1)}),"MISSING");count++;
 const cyclic=[{input:"1201",output:"34"},{input:"3402",output:"12"}];
 req(canonicalHistory({...args,address:"1201",records:cyclic}).stop==="cycle","CYCLE");count++;
 // Arbitrary finite databases, collisions, genesis aliases, missing links; exact insertion stability.
 const fixtures=[records,amb,cyclic,[],[{input:"fa01",output:"12"},{input:"0011",output:"12"}]];
 const addresses=["fa01","fa02","1201","1202","3403","5604","abcd",""];
 for(const D of fixtures){
  const allowed=new Set(exceptionalOutputs({addresses,records:D,digestBytes:1}));
  req(allowed.size<=addresses.length+D.length,"SUPPORT");
  const before=addresses.map(address=>canonicalHistory({...args,address,records:D}));
  for(const input of ["0000","0001","1200","fa00","ab01","3401"])if(!D.some(r=>r.input===input))
   for(let y=0;y<256;y++)if(!allowed.has(h(y))){
    const after=addresses.map(address=>canonicalHistory({...args,address,records:[...D,{input,output:h(y)}]}));
    req(equal(before,after),"INSERTION_STABILITY");count++;
   }
 }
 const b=chainBudget({slots:1n<<64n,hashMass:1n<<64n});req(b.squaredNumerator<b.squaredDenominator,"BUDGET");count++;
 const z=chainBudget({slots:0n,hashMass:0n});req(z.squaredNumerator===0n,"ZERO");count++;
 return count;
}
test('backward-chain recovery and exhaustive finite insertion stability',()=>req(checks()===7530,'CHECK_COUNT'));
