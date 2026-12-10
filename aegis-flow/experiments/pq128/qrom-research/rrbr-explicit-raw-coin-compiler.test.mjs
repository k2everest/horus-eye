import test from 'node:test';
import {compilerBudget} from './rrbr-explicit-raw-coin-compiler.mjs';
function req(v,e){if(!v)throw Error(e);}
function property(D,M){
 const entries=Object.entries(D);
 for(const [key,y] of entries){
  if(key==="root"){if(y===0)return true;continue;}
  const [tag,prior,s]=key.split(":");if(tag!=="next")continue;
  const p=Number(prior),msg=Number(s);
  if(D.root===p&&p!==0&&y===(p+msg)%M)return true;
 }
 return false;
}
function checks(){
 let n=0;
 for(const M of [2,3,4,5]){
  const keys=["root",...Array.from({length:M},(_,p)=>Array.from({length:2},(_,s)=>"next:"+p+":"+s)).flat()];
  // Exhaust sparse partial databases of <=2 records, every insertion.
  const dbs=[{}];for(let i=0;i<keys.length;i++)for(let y=0;y<M;y++){
   dbs.push({[keys[i]]:y});for(let j=i+1;j<keys.length;j++)for(let z=0;z<M;z++)dbs.push({[keys[i]]:y,[keys[j]]:z});
  }
  for(const D of dbs)for(const k of keys){if(k in D)continue;let flips=0;
   for(let y=0;y<M;y++){let D2={...D,[k]:y};if(property(D2,M)!==property(D,M))flips++;
    if(property(D,M))req(property(D2,M),"FS_MONOTONIC");n++;}
   req(flips<=1+Object.keys(D).length,"LOCAL_DENSITY");
  }
 }
 // A sparse binary tree lookup only changes if an inserted output
 // matches a root or a previously recorded child pointer.
 const roots=[2,4],nodes=[{out:2,children:[1,3]}],refs=new Set([...roots,...nodes.flatMap(x=>x.children)]);
 function extract(D,target,depth){const v=D.find(x=>x.out===target);if(!v)return "0";if(!depth)return v.leaf??"0";if(!v.children)return "0";return v.children.map(x=>extract(D,x,depth-1)).join("");}
 for(let y=0;y<8;y++){if(nodes.some(x=>x.out===y)||refs.has(y))continue;let D=[...nodes,{out:y,leaf:"1"}];for(let root of roots)req(extract(nodes,root,1)===extract(D,root,1),"STABLE");n++;}
 const b=compilerBudget({queries:1n<<64n,terminalRecords:1n<<20n,referenceBound:224n,rrbrNumerator:0n});req(b.C1===6n&&b.C2===675n&&b.totalNumerator<b.denominator,"CONSTANTS");n++;
 req(compilerBudget({queries:0n,terminalRecords:0n,referenceBound:0n,rrbrNumerator:0n}).totalNumerator===0n,"ZERO");n++;
 return n;
}
test('toy full-prefix insertion stability and explicit compiler constants',()=>req(checks()===85566,'CHECK_COUNT'));
