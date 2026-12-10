import test from 'node:test';
import {coverage,attempts,cutoff,makeCollector} from './rrbr-uniform-authenticated-opening-acquisition.mjs';
function req(v,e){if(!v)throw Error(e);}
function checks(){let n=0;
 // enumerate all 2^8 acceptance predicates on uniform 3-bit proposals.
 // For any covered subset, accepted submass is <= unconditional proposal mass.
 for(let mask=1;mask<256;mask++){let p=0;for(let x=0;x<8;x++)p+=(mask>>x)&1;for(let S=0;S<16;S++){let total=0,acc=0;for(let x=0;x<8;x++){let u=x>>1,v=x&1;if((S>>u&1)&&(S>>v&1)){total++;acc+=(mask>>x)&1;}}req(acc<=total&&acc<=p,"DOMINATION");n++;}}
 for(let bits of [0n,16n,64n,128n,162n]){let v=coverage({pBits:bits});req(v.positiveRate&&v.coverageExponent>=162n,"COVERAGE");req((v.batches-1n)*v.rate-(1n<<26n)<162n,"MINIMAL");n++;}
 req(!coverage({pBits:768n}).positiveRate,"NO_RATE");n++;
 let f=cutoff({});req((f.numerator<<130n)===f.denominator,"LIFETIME");n++;
 let c=makeCollector("a",8,4,3,b=>b.proof===true),bad=f=>{let ok=false;try{f();}catch{ok=true;}req(ok,"REJECT");};
 c.add({cap:"a",rows:[[0,1,0],[1,0,1]],proof:true});
 bad(()=>c.add({cap:"b",rows:[[2,1,1]],proof:true}));bad(()=>c.add({cap:"a",rows:[[0,0,0]],proof:true}));bad(()=>c.add({cap:"a",rows:[[2,1,1]],proof:false}));
 req(c.size()===2&&c.batches()===1,"ATOMIC");c.add({cap:"a",rows:[[1,0,1],[2,1,1]],proof:true});req(c.size()===3&&c.batches()===2,"DEDUP");n+=5;
 return n;}
test('adaptive accepted-submass coverage and authenticated collector',()=>req(checks()===4092,"COUNT"));
