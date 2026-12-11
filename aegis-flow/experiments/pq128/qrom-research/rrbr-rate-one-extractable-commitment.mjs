// Research-only packed Regev reference and generic rate-1 OT FLC adapter.
function req(v,e){if(!v)throw Error(e);}
function ceil(a,b){return (a+b-1n)/b;}
function packedProfile({n=2048n,w=2720n,k=32n,t=8n,b=1n,B=32n,h=200n}={}){
 for(let v of [n,w,k,t,b,B,h])req(typeof v==="bigint"&&v>0n,"INPUT");
 req(k<=48n&&t<k&&b<=k&&h<=4096n,"SHAPE");
 let l=ceil(w,t),D=n+l,q=1n<<k,slack=2n*h+(b===1n?0n:1n),m=ceil(k*D+slack,b);
 if(b>1n){let f=D+slack+BigInt((b-1n).toString(2).length);if(f>m)m=f;}
 let noise=m*((1n<<b)-1n)*B;
 return {n,w,k,t,b,B,h,l,m,q,noise,spacing:1n<<(k-t),correct:2n*noise<(1n<<(k-t)),keyBits:m*D*k,ctBits:D*k,terms:m*D,randomBits:m*b,paddingBits:l*t-w,lifetimeHidingBits:h-32n,hardnessCertified:false,pq128:false};
}
function scan(){let xs=[];for(let k=24n;k<=40n;k++)for(let t=1n;t<k;t++)for(let b=1n;b<=12n;b++){let v=packedProfile({k,t,b});if(v.correct)xs.push(v);}return xs;}
function mod(x,q){let z=x%q;return z<0n?z+q:z;}
function shape(p){let {n,l,m,k,t,b,B}=p;req([n,l,m,k,t,b,B].every(Number.isSafeInteger)&&n>0&&l>0&&m>0&&k>=2&&k<=48&&t>=1&&t<k&&b>=1&&b<=k&&B>=1&&m*(n+l)<=200000,"SHAPE");let q=1n<<BigInt(k);req(2n*BigInt(m)*((1n<<BigInt(b))-1n)*BigInt(B)<q/(1n<<BigInt(t)),"NOISE");return q;}
function matrix(rows,cols,q,rng){return Array.from({length:rows},()=>Array.from({length:cols},()=>{let v=rng(q);req(typeof v==="bigint"&&v>=0n&&v<q,"RNG");return v;}));}
function valid(M,r,c,q){return Array.isArray(M)&&M.length===r&&M.every(a=>Array.isArray(a)&&a.length===c&&a.every(v=>typeof v==="bigint"&&v>=0n&&v<q));}
function setup(p,mode,rng){let q=shape(p);req(mode==="hide"||mode==="extract","MODE");if(mode==="hide")return {pp:matrix(p.m,p.n+p.l,q,rng),td:null};let A=matrix(p.m,p.n,q,rng),S=matrix(p.n,p.l,q,rng);return {pp:A.map(a=>[...a,...Array.from({length:p.l},(_,j)=>{let e=0n;for(let z=0;z<p.B;z++){let [x,y]=matrix(1,2,2n,rng)[0];e+=x-y;}return mod(a.reduce((v,x,i)=>v+x*S[i][j],e),q);})]),td:S};}
function commitPacked(p,M,w,r){let q=shape(p),R=1n<<BigInt(p.b),P=1n<<BigInt(p.t);req(valid(M,p.m,p.n+p.l,q)&&valid([w],1,p.l,P)&&valid([r],1,p.m,R),"OPENING");return Array.from({length:p.n+p.l},(_,j)=>mod(M.reduce((s,row,i)=>s+row[j]*r[i],j<p.n?0n:w[j-p.n]*(q/P)),q));}
function decrypt(p,S,c){let q=shape(p),P=1n<<BigInt(p.t),d=q/P;req(valid(S,p.n,p.l,q)&&valid([c],1,p.n+p.l,q),"CIPHERTEXT");return Array.from({length:p.l},(_,j)=>mod((mod(c[p.n+j]-S.reduce((z,row,i)=>z+row[j]*c[i],0n),q)+d/2n)/d,P));}
function eq(a,b){return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);}
function flc(backend,t,total){req(Number.isSafeInteger(t)&&t>0&&Number.isSafeInteger(total)&&total>0&&total%t===0,"BLOCKS");const count=total/t;return {
 commit(pp,w,coins){req(Array.isArray(w)&&w.length===total&&w.every(x=>x===0||x===1)&&Array.isArray(coins)&&coins.length===count,"MESSAGE");return Array.from({length:count},(_,j)=>backend.send(pp.ot1,w.slice(j*t,(j+1)*t),pp.u,coins[j]));},
 verify(pp,c,index,bit,opening){try{if(!Array.isArray(c)||c.length!==count||!Number.isSafeInteger(index)||index<0||index>=total||![0,1].includes(bit)||!opening||!Array.isArray(opening.block)||opening.block.length!==t||!opening.block.every(x=>x===0||x===1)||opening.block[index%t]!==bit)return false;let j=Math.floor(index/t);return backend.valid(pp.ot1,opening.block,pp.u,opening.coins)===true&&backend.equal(c[j],backend.send(pp.ot1,opening.block,pp.u,opening.coins));}catch{return false;}},
 extract(td,c){req(Array.isArray(c)&&c.length===count,"COMMITMENT");return c.flatMap(z=>{let m=backend.receive(td,z);req(Array.isArray(m)&&m.length===t&&m.every(x=>x===0||x===1),"DECODE");return m;});}
};}
function rateBudget({w=2720n,block=2720n,overhead=null,A=1n<<32n,otErrorBits=null}={}){
 req(typeof w==="bigint"&&w>0n&&typeof block==="bigint"&&block>0n&&block<=w&&typeof A==="bigint"&&A>0n,"PROFILE");
 let blocks=ceil(w,block),padding=blocks*block-w;
 if(overhead!==null)req(typeof overhead==="bigint"&&overhead>=0n,"OVERHEAD");
 if(otErrorBits!==null)req(typeof otErrorBits==="bigint"&&otErrorBits>=0n&&otErrorBits<=4096n,"ERROR");
 return {w,block,blocks,padding,commitmentBits:overhead===null?null:blocks*(block+overhead),localOpeningMessageBits:block,modeSwitchCount:1n,senderPrivacyMultiplicity:A*blocks,privacyNumerator:otErrorBits===null?null:A*blocks,privacyDenominator:otErrorBits===null?null:1n<<otErrorBits,backendInstantiated:false,pq128:false};}
export {packedProfile,scan,setup,commitPacked,decrypt,flc,rateBudget,eq};
