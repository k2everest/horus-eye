// Deterministic verification of PUBLIC integer/finite-field certificates.
// Lucas primality uses complete n-1 factorizations and gcd witnesses; no
// probable-prime oracle, factor database or network service is trusted.
import {readFileSync} from 'node:fs';
const P=2013265921n,D=12,W=31n,ORDER=P**12n-1n;
const one=[1n,...Array(D-1).fill(0n)],mod=x=>(x%P+P)%P;
const fail=()=>{throw new TypeError('INVALID_BABYBEAR12_FIELD_CERTIFICATE');};
const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a;};
function integer(s,max=(1n<<64n)-1n){
 if(typeof s!=='string'||s.length>160||!/^(0|[1-9][0-9]*)$/.test(s))fail();
 const n=BigInt(s);if(n>max)fail();return n;
}
function dense(a,min,max){
 if(!Array.isArray(a))fail();const length=a.length;
 if(!Number.isSafeInteger(length)||length<min||length>max)fail();
 const copy=[];for(let i=0;i<length;i++){if(!Object.hasOwn(a,i))fail();copy.push(a[i]);}return copy;
}
export function power(a,n,p){let r=1n;for(;n;n>>=1n,a=a*a%p)if(n&1n)r=r*a%p;return r;}
function coordinates(raw){return dense(raw,D,D).map(v=>{
 if(!Number.isSafeInteger(v)||v<0||v>=Number(P))fail();return BigInt(v);
});}
function mul(a,b){
 const r=Array(2*D-1).fill(0n);
 for(let i=0;i<D;i++)for(let j=0;j<D;j++)r[i+j]+=a[i]*b[j];
 for(let i=2*D-2;i>=D;i--)r[i-D]+=W*r[i];
 return r.slice(0,D).map(mod);
}
function fieldPower(a,n){let r=[...one];for(;n;n>>=1n,a=mul(a,a))if(n&1n)r=mul(r,a);return r;}
const equal=(a,b)=>a.every((v,i)=>v===b[i]);
function factorization(raw,proved,target,primeLimit){
 const factors=dense(raw,1,64);let product=1n;const seen=new Set(),parsed=[];
 for(const item of factors){
  if(!item||typeof item!=='object')fail();
  const q=integer(item.prime,primeLimit),exponent=item.exponent;
  if(!proved.has(q)||seen.has(q)||!Number.isSafeInteger(exponent)||exponent<1||exponent>64)fail();
  seen.add(q);for(let j=0;j<exponent;j++){product*=q;if(product>target)fail();}
  parsed.push([q,exponent]);
 }
 if(product!==target)fail();return parsed;
}
export function verifyGroupFactorization(primeCertificates,groupFactorization,order,primeLimit){
 const nodes=dense(primeCertificates,1,128),proved=new Set();let previous=0n;
 for(const node of nodes){
  if(!node||typeof node!=='object')fail();const n=integer(node.prime,primeLimit);
  if(n<=previous)fail();previous=n;
  if(n===2n){if(node.witness!==null||dense(node.factors,0,0).length!==0)fail();proved.add(n);continue;}
  if(n<3n||(n&1n)===0n)fail();
  const fs=factorization(node.factors,proved,n-1n,primeLimit),a=integer(node.witness,n-1n);
  if(a<2n||power(a,n-1n,n)!==1n||fs.some(([q])=>gcd(power(a,(n-1n)/q,n)-1n,n)!==1n))fail();
  // Lucas/Pocklington criterion with F=n-1 proves n prime.
  proved.add(n);
 }
 if(!proved.has(P))fail();
 return {nodes,groupFactors:factorization(groupFactorization,proved,order,primeLimit)};
}
export function verifyBabyBear12FieldCertificate(candidate){
 const c=candidate===undefined?JSON.parse(readFileSync(new URL('./babybear12-field-certificate.json',import.meta.url),'utf8')):candidate;
 if(!c||typeof c!=='object'||c.schema!=='AEGIS_BABYBEAR12_FIELD_CERTIFICATE_V1'||
  c.prime!==P.toString()||c.degree!==D||c.nonresidue!==Number(W)||c.modulus!=='x^12-31'||
  integer(c.group_order,ORDER)!==ORDER||c.production_native_profile_selected!==false||c.pq128_demonstrated!==false)fail();
 const {nodes,groupFactors}=verifyGroupFactorization(c.prime_certificates,c.group_prime_factorization,ORDER);
 // 31 is primitive in Fp: the only prime divisors of p-1 are 2,3,5.
 if((P-1n)!==2n**27n*3n*5n||[2n,3n,5n].some(q=>power(W,(P-1n)/q,P)===1n))fail();
 // Binomial irreducibility: all prime divisors of 12 divide ord(31),
 // gcd(12,(p-1)/ord(31))=1, and 4|12 implies p=1 mod4.
 if(P%4n!==1n)fail();
 const g=coordinates(c.primitive_generator?.coordinates);
 if(!equal(fieldPower(g,ORDER),one)||groupFactors.some(([q])=>equal(fieldPower(g,ORDER/q),one)))fail();
 if(!Number.isSafeInteger(c.DTH_ROOT)||c.DTH_ROOT<0||c.DTH_ROOT>=Number(P))fail();
 const root=BigInt(c.DTH_ROOT);
 if(root!==power(W,(P-1n)/12n,P)||power(root,12n,P)!==1n||
    power(root,6n,P)===1n||power(root,4n,P)===1n)fail();
 let odd=ORDER,adicity=0;while((odd&1n)===0n){odd>>=1n;adicity++;}
 if(adicity!==29||c.extension_two_adicity!==adicity)fail();
 // Use the base-field generator fixed by the native BabyBear FFT. All
 // larger evaluation domains must fold into this same chain of roots.
 let previousRoot=[power(W,15n,P),...Array(D-1).fill(0n)];
 for(const bits of [28,29]){
  const r=coordinates(c.two_adic_extension_generators?.[bits]);
  if(!equal(mul(r,r),previousRoot)||!equal(fieldPower(r,1n<<BigInt(bits)),one)||
     equal(fieldPower(r,1n<<BigInt(bits-1)),one))fail();
  previousRoot=r;
 }
 return Object.freeze({schema:'AEGIS_BABYBEAR12_FIELD_CERTIFICATE_AUDIT_V1',
  prime:P.toString(),degree:D,modulus:'x^12-31',field_cardinality:(P**12n).toString(),
  field_cardinality_bits:12*Math.log2(Number(P)),
  prime_certificates_checked:nodes.length,group_prime_factors_checked:groupFactors.length,
  integer_prime_certificates_verified:true,full_group_factorization_verified:true,
  irreducible_binomial_verified:true,primitive_extension_generator_verified:true,
  primitive_generator:Object.freeze(g.map(Number)),frobenius_dth_root:Number(root),
  exact_two_adic_generators_verified:true,two_adic_chain_compatible_with_base:true,extension_two_adicity:adicity,
  mathematical_field_certificate_verified:true,
  // The field certificate establishes none of the full protocol properties.
  default_native_profile_selected:false,full_financial_proof_verified:false,
  qrom_security_proved:false,quantum_knowledge_proved:false,zero_knowledge_proved:false,
  pq128_demonstrated:false,production_ready:false});
}
if(process.argv[1]?.endsWith('/babybear12-field-certificate.mjs'))
 console.log(JSON.stringify(verifyBabyBear12FieldCertificate(),null,2));
