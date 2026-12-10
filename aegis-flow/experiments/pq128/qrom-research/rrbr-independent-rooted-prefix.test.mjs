import test from 'node:test';
import {toPrefix,fromPrefix,routePrefix,prefixSimulationBudget} from './rrbr-independent-rooted-prefix.mjs';
function req(v,e){if(!v)throw Error(e);}
function canonical(entries){return entries.slice().sort((a,b)=>JSON.stringify(a[0]).localeCompare(JSON.stringify(b[0])));}
function checks(){
 let n=0;const width=1,genesis=["0"],addresses=["0a","1b","2c","3d","1e"],outputs=[null,"0","1","2","3"];
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(let code=0;code<outputs.length**addresses.length;code++){let t=code;const all=[];for(const x of addresses){let y=outputs[t%outputs.length];t=Math.floor(t/outputs.length);if(y!==null)all.push([x,y]);}
  const inv=new Map(all.map(([x,y])=>[y,x]));if(inv.size!==all.length||inv.has("0"))continue;
  function root(x){const seen=new Set();while(x!==undefined){if(seen.has(x))throw Error("cycle");seen.add(x);if(x[0]==="0")return true;x=inv.get(x[0]);}return false;}
  let rooted,free;try{rooted=all.filter(([x])=>root(x));free=all.filter(([x])=>!root(x));}catch{continue;}
  const b=toPrefix({rooted,free,width,genesis});req(equal(fromPrefix({...b,width,genesis}),{rooted:canonical(rooted),free:canonical(free)}),"ROUNDTRIP");
  for(const address of addresses){const r=routePrefix({address,prefix:b.prefix,width,genesis}),E=new Set(["0",address[0],...all.filter(([x])=>x!==address).flatMap(([x,y])=>[x[0],y])]);
   req((r.bank==="prefix")===root(address),"ROUTE");const old=all.find(([x])=>x===address)?.[1]??null;
   for(const y of outputs){if(y!==old&&(E.has(y)||E.has(old)))continue;
    const update=entries=>entries.filter(([x])=>x!==address),rr=update(rooted),ff=update(free);if(y!==null)(r.bank==="prefix"?rr:ff).push([address,y]);
    const next=toPrefix({rooted:rr,free:ff,width,genesis}),P=b.prefix.filter(([p])=>!(r.bank==="prefix"&&equal(p,r.label))),F=b.free.filter(([x])=>!(r.bank==="free"&&x===address));
    if(y!==null)(r.bank==="prefix"?P:F).push([r.label,y]);req(equal(next,{prefix:canonical(P),free:canonical(F)}),"LOCAL_INTERTWINING");
    req(equal(routePrefix({address,prefix:next.prefix,width,genesis}),r),"CLEAN_UNCOMPUTE");n++;
   }
  }
 }
 const p=[ [["0a"],"1"],[["0a","b"],"2"] ];const b={prefix:p,free:[],width,genesis};
 req(equal(routePrefix({...b,address:"2c"}),{bank:"prefix",label:["0a","b","c"]}),"EXPLICIT_PREFIX");n++;
 req(equal(routePrefix({...b,address:"3d"}),{bank:"free",label:"3d"}),"FREE_ROUTE");n++;
 // Changing hidden parent value changes raw routing even though the query
 // register is identical. Independent ordinary black-box access is not this interface.
 req(routePrefix({address:"1b",prefix:[ [["0a"],"2"] ],width,genesis}).bank==="free","HIDDEN_CONTROL");n++;
 const a=prefixSimulationBudget({slots:1n<<64n,hashMass:1n<<64n});req(a.rawToPrefixSquared===a.routedToPrefixSquared&&a.naiveSerialSquared>=a.rawToPrefixSquared,"SHARED_HYBRID");n++;
 req(prefixSimulationBudget({slots:0n,hashMass:0n}).rawToPrefixSquared===0n,"ZERO");n++;return n;
}
test('explicit-prefix coordinate bijection and protected local transitions',()=>req(checks()===413,'CHECK_COUNT'));
