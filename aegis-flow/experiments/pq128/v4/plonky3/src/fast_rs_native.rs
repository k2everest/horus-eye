//! Experimental exact BabyBear Gao decoder. Canonical u32 coefficients,
//! natural-order coefficients / bit-reversed evaluation rows. No prover
//! candidate, no external oracle. Not a full RRBR or privacy theorem.
const P:u64=2_013_265_921;
const G:u32=31;
const MAX_NTT:usize=1<<27;
const SMALL:usize=32;
type Poly=Vec<u32>;
type Mat=[Poly;4];
type Error=&'static str;

// Optional single-thread instrumentation, compiled out of the timing build.
// Counts actual field operations (pow/inv include their mul calls), not gates.
#[cfg(feature="fast-rs-operation-count")]
mod instrumentation {
    use std::cell::Cell;
    thread_local! {
        pub static ADD:Cell<u64>=const{Cell::new(0)};
        pub static SUB:Cell<u64>=const{Cell::new(0)};
        pub static MUL:Cell<u64>=const{Cell::new(0)};
        pub static NTT:Cell<u64>=const{Cell::new(0)};
        pub static BUTTERFLIES:Cell<u64>=const{Cell::new(0)};
        pub static MAX_NTT:Cell<u64>=const{Cell::new(0)};
    }
    pub fn reset(){ADD.set(0);SUB.set(0);MUL.set(0);NTT.set(0);BUTTERFLIES.set(0);MAX_NTT.set(0);}
    pub fn counts()->[u64;6]{[ADD.get(),SUB.get(),MUL.get(),NTT.get(),BUTTERFLIES.get(),MAX_NTT.get()]}
}
#[cfg(feature="fast-rs-operation-count")]
pub(crate) use instrumentation::{reset,counts};
macro_rules! bump {
    ($counter:ident,$v:expr)=>{{
        #[cfg(feature="fast-rs-operation-count")]
        instrumentation::$counter.set(instrumentation::$counter.get().checked_add($v).expect("operation count overflow"));
    }};
}

#[inline] fn add(a:u32,b:u32)->u32{bump!(ADD,1);let x=a+b;if x>=P as u32{x-P as u32}else{x}}
#[inline] fn sub(a:u32,b:u32)->u32{bump!(SUB,1);if a>=b{a-b}else{a+P as u32-b}}
#[inline] fn mul(a:u32,b:u32)->u32{bump!(MUL,1);(u64::from(a)*u64::from(b)%P) as u32}
fn pow(mut a:u32,mut n:u64)->u32{let mut z=1;while n!=0{if n&1==1{z=mul(z,a);}a=mul(a,a);n>>=1;}z}
fn inv(a:u32)->u32{assert_ne!(a,0);pow(a,P-2)}
fn trim(a:&mut Poly){while a.last()==Some(&0){a.pop();}}
fn reversed(a:&mut [u32]){
    let mut j=0usize;for i in 1..a.len(){let mut k=a.len()>>1;while j&k!=0{j^=k;k>>=1;}j^=k;if i<j{a.swap(i,j);}}
}
fn ntt(a:&mut [u32],back:bool)->Result<(),Error>{
    let n=a.len();if !n.is_power_of_two()||n>MAX_NTT{return Err("NTT capacity");}
    bump!(NTT,1);
    bump!(BUTTERFLIES,(n as u64/2)*u64::from(n.ilog2()));
    #[cfg(feature="fast-rs-operation-count")]
    instrumentation::MAX_NTT.set(instrumentation::MAX_NTT.get().max(n as u64));
    reversed(a);let mut m=2;while m<=n{
        let mut w=pow(G,(P-1)/m as u64);if back{w=inv(w);}
        for block in a.chunks_exact_mut(m){let (lo,hi)=block.split_at_mut(m/2);let mut u=1;
            for (x,y) in lo.iter_mut().zip(hi.iter_mut()){let t=mul(u,*y);let v=*x;*x=add(v,t);*y=sub(v,t);u=mul(u,w);}
        }m*=2;
    }
    if back{let v=inv(n as u32);for x in a{*x=mul(*x,v);}}
    Ok(())
}
fn plus(a:&[u32],b:&[u32],minus:bool)->Poly{
    let f=if minus{sub}else{add};let mut c=(0..a.len().max(b.len())).map(|i|
        f(*a.get(i).unwrap_or(&0),*b.get(i).unwrap_or(&0))).collect();trim(&mut c);c
}
fn product(a:&[u32],b:&[u32])->Result<Poly,Error>{
    if a.is_empty()||b.is_empty(){return Ok(vec![]);}
    let n=a.len().checked_add(b.len()).and_then(|v|v.checked_sub(1)).ok_or("product overflow")?;
    if a.len().min(b.len())<=16{
        let mut c=vec![0;n];for (i,&x) in a.iter().enumerate(){for (j,&y) in b.iter().enumerate(){c[i+j]=add(c[i+j],mul(x,y));}}trim(&mut c);return Ok(c);
    }
    let len=n.checked_next_power_of_two().ok_or("NTT overflow")?;
    if len>MAX_NTT{return Err("NTT product capacity");}
    let mut x=a.to_vec();x.resize(len,0);let mut y=b.to_vec();y.resize(len,0);
    ntt(&mut x,false)?;ntt(&mut y,false)?;
    for (v,w) in x.iter_mut().zip(y){*v=mul(*v,w);}
    ntt(&mut x,true)?;x.truncate(n);trim(&mut x);
    // Do not retain the full padded allocation in recursive matrices.
    x.shrink_to_fit();Ok(x)
}
fn inverse_series(a:&[u32],n:usize)->Result<Poly,Error>{
    if a.first().copied().unwrap_or(0)==0||n==0{return Err("series inverse");}
    let mut b=vec![inv(a[0])];while b.len()<n{
        let m=(2*b.len()).min(n);
        let mut ab=product(&a[..m.min(a.len())],&b)?;ab.resize(m,0);
        for v in &mut ab{*v=sub(0,*v);}ab[0]=add(ab[0],2);
        b=product(&b,&ab)?;b.resize(m,0);
    }Ok(b)
}
fn divrem(a:&[u32],b:&[u32])->Result<(Poly,Poly),Error>{
    if b.is_empty(){return Err("division by zero");}
    if a.len()<b.len(){return Ok((vec![],a.to_vec()));}
    let n=a.len()-b.len()+1;
    if n<=16||b.len()<=16{
        let mut r=a.to_vec();let mut q=vec![0;n];let v=inv(*b.last().unwrap());
        while r.len()>=b.len(){let i=r.len()-b.len();let k=mul(*r.last().unwrap(),v);q[i]=k;
            for (j,&w) in b.iter().enumerate(){r[i+j]=sub(r[i+j],mul(k,w));}trim(&mut r);
        }trim(&mut q);return Ok((q,r));
    }
    let ar:Poly=a.iter().rev().take(n).copied().collect();
    let br:Poly=b.iter().rev().take(n).copied().collect();
    let mut q=product(&ar,&inverse_series(&br,n)?)?;q.resize(n,0);q.reverse();trim(&mut q);
    let r=plus(a,&product(&q,b)?,true);
    if r.len()>=b.len(){return Err("division invariant");}Ok((q,r))
}
fn eye()->Mat{[vec![1],vec![],vec![],vec![1]]}
fn dot(a:&[u32],b:&[u32],c:&[u32],d:&[u32])->Result<Poly,Error>{Ok(plus(&product(a,b)?,&product(c,d)?,false))}
fn apply(m:&Mat,a:&[u32],b:&[u32])->Result<(Poly,Poly),Error>{
    Ok((dot(&m[0],a,&m[1],b)?,dot(&m[2],a,&m[3],b)?))
}
fn compose(a:&Mat,b:&Mat)->Result<Mat,Error>{Ok([
    dot(&a[0],&b[0],&a[1],&b[2])?,dot(&a[0],&b[1],&a[1],&b[3])?,
    dot(&a[2],&b[0],&a[3],&b[2])?,dot(&a[2],&b[1],&a[3],&b[3])?])}
fn step(r:Mat,q:&[u32])->Result<Mat,Error>{
    let [a,b,c,d]=r;let x=plus(&a,&product(q,&c)?,true);let y=plus(&b,&product(q,&d)?,true);Ok([c,d,x,y])
}
fn high(a:&[u32],k:usize)->&[u32]{&a[k.min(a.len())..]}
/// Exact prefix of EEA that crosses degree ceil(deg(a)/2).
fn hgcd(a:&[u32],b:&[u32])->Result<Mat,Error>{
    if a.is_empty()||a.len()<=b.len(){return Err("half gcd ordering");}
    let n=a.len()-1;let m=n.div_ceil(2);if b.len()<=m{return Ok(eye());}
    if n<=SMALL{
        let mut a=a.to_vec();let mut b=b.to_vec();let mut r=eye();
        while b.len()>m{let(q,e)=divrem(&a,&b)?;r=step(r,&q)?;a=b;b=e;}return Ok(r);
    }
    let r=hgcd(high(a,m),high(b,m))?;
    let(c,d)=apply(&r,a,b)?;if d.len()<=m{return Ok(r);}
    let(q,e)=divrem(&c,&d)?;let s=step(r,&q)?;
    if e.len()<=m{return Ok(s);}
    let k=(2*m).checked_sub(d.len()-1).ok_or("half gcd split")?;
    let t=hgcd(high(&d,k),high(&e,k))?;
    compose(&t,&s)
}
/// Exact first remainder with degree < stop and its original b cofactor.
fn partial(a:&[u32],b:&[u32],stop:usize)->Result<(Poly,Poly),Error>{
    if a.len()<=b.len()||stop<(a.len()-1).div_ceil(2)||stop>=a.len(){return Err("partial geometry");}
    if b.len()<=stop{return Ok((b.to_vec(),vec![1]));}
    let k=2*stop-(a.len()-1);let r=hgcd(high(a,k),high(b,k))?;
    let(c,d)=apply(&r,a,b)?;
    if d.len()>stop||c.len()<=stop{return Err("partial crossing invariant");}
    let [_,_,_,v]=r;Ok((d,v))
}
pub(crate) fn eval_word(p:&[u32],n:usize)->Result<Poly,Error>{
    if p.len()>n||!n.is_power_of_two()||n>MAX_NTT{return Err("evaluation shape");}
    let mut a=vec![0;n];let mut v=1;for (x,&c) in a.iter_mut().zip(p){*x=mul(c,v);v=mul(v,G);}
    ntt(&mut a,false)?;reversed(&mut a);Ok(a)
}
/// None is mathematically no candidate within the specified radius; Err is
/// unsupported capacity or invariant failure and MUST NOT become None.
pub(crate) fn decode(word:&[u32],d:usize,t:usize,max_points:usize)->Result<Option<Poly>,Error>{
    let n=word.len();
    if !n.is_power_of_two()||n>1<<26||n>max_points||d==0||d>n||t>(n-d)/2||
        word.iter().any(|&x|u64::from(x)>=P){return Err("decode input/capacity");}
    if word.iter().all(|&x|x==0){return Ok(Some(vec![]));}
    let mut r=word.to_vec();reversed(&mut r);ntt(&mut r,true)?;
    let mut v=1;let z=inv(G);for x in &mut r{*x=mul(*x,v);v=mul(v,z);}trim(&mut r);
    let mut m=vec![0;n+1];m[0]=sub(0,pow(G,n as u64));m[n]=1;
    let (a,b)=partial(&m,&r,(n+d).div_ceil(2))?;
    drop(m);drop(r);
    if b.is_empty()||b.len()-1>(n-d)/2{return Ok(None);}
    let (p,rem)=divrem(&a,&b)?;if !rem.is_empty()||p.len()>d{return Ok(None);}
    let ev=eval_word(&p,n)?;
    Ok((ev.iter().zip(word).filter(|(a,b)|a!=b).count()<=t).then_some(p))
}
fn execution_values(p:&[u32],n:usize)->Result<Poly,Error>{
    let mut a=vec![0;n];for(i,&x)in p.iter().enumerate(){a[i%n]=add(a[i%n],x);}ntt(&mut a,false)?;Ok(a)
}
#[derive(Debug,PartialEq,Eq)]
pub(crate) struct MainCandidate{pub(crate) columns:[Poly;2],pub(crate) joint_errors:usize}
/// Read deterministic zero-completed main columns from a single D. The two
/// columns are decoded sequentially; other masking columns still need separate
/// joint-cover certification for the complete IOP state.
pub(crate) fn recover_main(n:usize,max_points:usize,mut row:impl FnMut(usize)->Result<[u32;2],Error>)
 ->Result<Option<MainCandidate>,Error>{
    let top=n.checked_mul(16).ok_or("domain overflow")?;
    if n<2||!n.is_power_of_two()||top>1<<26||top>max_points{return Err("main capacity");}
    let k=7*top/32;let d=2*n+1;
    let mut a=Vec::with_capacity(top);let mut b=Vec::with_capacity(top);
    for i in 0..top{let [x,y]=row(i)?;a.push(x);b.push(y);}
    let Some(p)=decode(&a,d,k,max_points)?else{return Ok(None);};
    let Some(q)=decode(&b,d,k,max_points)?else{return Ok(None);};
    let mut bad=vec![false;top];
    for (word,poly) in [(&a,&p),(&b,&q)]{
        let ev=eval_word(poly,top)?;for i in 0..top{bad[i]|=word[i]!=ev[i];}
    }
    let joint_errors=bad.into_iter().filter(|&x|x).count();
    if joint_errors>k{return Ok(None);}
    Ok(Some(MainCandidate{columns:[execution_values(&p,n)?,execution_values(&q,n)?],joint_errors}))
}

#[cfg(test)]
mod tests{
    use super::*;
    fn next(s:&mut u64)->u32{*s=s.wrapping_mul(6364136223846793005).wrapping_add(1);((*s>>32)%P)as u32}
    #[test]
    fn fast_rs_partial_matches_classical(){
        let mut seed=19;for degree in [1usize,2,3,31,32,33,63,64,65,127,128,257,512]{
            for j in 0..16{
                let mut a:Poly=(0..degree+1).map(|_|next(&mut seed)).collect();
                let mut b:Poly=(0..degree-j%degree).map(|_|next(&mut seed)).collect();
                *a.last_mut().unwrap()=1;*b.last_mut().unwrap()=1;
                let stop=degree.div_ceil(2)+j%(degree/2).max(1);
                let actual=partial(&a,&b,stop).unwrap();let mut x=vec![];let mut y=vec![1];
                while b.len()>stop{let(q,e)=divrem(&a,&b).unwrap();let z=plus(&x,&product(&q,&y).unwrap(),true);a=b;b=e;x=y;y=z;}
                assert_eq!(actual,(b,y));
            }
        }
    }
    #[test]
    fn fast_rs_native_65536_points(){
        let n=4096;let top=16*n;let k=7*top/32;let mut seed=71;
        let p:Poly=(0..2*n+1).map(|_|next(&mut seed)).collect();
        let q:Poly=(0..2*n+1).map(|_|next(&mut seed)).collect();
        let mut a=eval_word(&p,top).unwrap();let mut b=eval_word(&q,top).unwrap();
        // Multiplicative odd stride permutes indices of the power-of-two domain.
        for j in 0..k{let i=(31337*j+13)%top;a[i]=add(a[i],1);b[i]=add(b[i],2);}
        let c=recover_main(n,top,|i|Ok([a[i],b[i]])).unwrap().unwrap();
        assert_eq!(c.joint_errors,k);assert_eq!(c.columns,[execution_values(&p,n).unwrap(),execution_values(&q,n).unwrap()]);
        let extra=(31337*k+13)%top;b[extra]=add(b[extra],1);
        // Keep each column within K while making the joint cover K+1.
        b[13]=sub(b[13],2);
        assert!(recover_main(n,top,|i|Ok([a[i],b[i]])).unwrap().is_none());
        assert!(recover_main(n,top/2,|_|panic!("must reject before read")).is_err());
    }
    #[test]
    fn fast_rs_zero_completion_and_outside_radius(){
        let p=vec![1,2,3,4,5];let mut w=eval_word(&p,32).unwrap();
        for i in 0..4{w[i]=add(w[i],1);}
        assert_eq!(decode(&w,5,3,32).unwrap(),None);
        assert_eq!(decode(&w,5,4,32).unwrap(),Some(p));
        assert_eq!(decode(&[0;32],5,3,32).unwrap(),Some(vec![]));
        assert!(decode(&[P as u32;32],5,3,32).is_err());
    }
}

// Authenticated erasure recovery. The caller must authenticate the rows
// against ONE fixed commitment and bind the same trusted domain/geometry.
// Missing positions are erasures, not zero-completed errors.
fn locator(points:&[u32])->Result<Poly,Error>{
    if points.is_empty(){return Ok(vec![1]);}
    if points.len()==1{return Ok(vec![sub(0,points[0]),1]);}
    let m=points.len()/2;
    product(&locator(&points[..m])?,&locator(&points[m..])?)
}
#[derive(Debug,PartialEq,Eq)]
pub(crate) struct ErasureMainCandidate{
    pub(crate) columns:[Poly;2],
    pub(crate) known_errors:usize,
}
/// Recover the unique shared-radius candidate on authenticated positions.
/// None means no candidate within the stated error radius on supplied rows.
/// Insufficient openings, unsupported geometry and resource failures are Err.
pub(crate) fn recover_main_erasures(n:usize,t:usize,max_points:usize,
    rows:&[(usize,[u32;2])])->Result<Option<ErasureMainCandidate>,Error>{
    let top=n.checked_mul(16).ok_or("erasure domain overflow")?;
    if n<2||!n.is_power_of_two()||top>1<<26||top>max_points||rows.len()>top{
        return Err("erasure geometry/capacity");
    }
    let d=2*n+1;
    let need=d.checked_add(t.checked_mul(2).ok_or("radius overflow")?).ok_or("radius overflow")?;
    if rows.len()<need{return Err("insufficient authenticated positions");}
    let mut seen=vec![false;top];
    for &(i,v) in rows{
        if i>=top||seen[i]||v.iter().any(|&x|u64::from(x)>=P){return Err("duplicate or malformed row");}
        seen[i]=true;
    }
    let omega=pow(G,(P-1)/top as u64);
    let mut points=vec![0;top];let mut x=G;
    for v in &mut points{*v=x;x=mul(x,omega);}
    reversed(&mut points);
    let missing:Poly=points.into_iter().zip(&seen).filter_map(|(x,s)|(!*s).then_some(x)).collect();
    let z=locator(&missing)?;drop(missing);
    let z_eval=eval_word(&z,top)?;
    // Z vanishes precisely on the erased points. P*Z has degree <d+e.
    if z_eval.iter().zip(&seen).any(|(&z,s)|(z!=0)!=*s){return Err("locator invariant");}
    let mut polys=[vec![],vec![]];
    for c in 0..2{
        let mut word=vec![0;top];
        for &(i,v) in rows{word[i]=mul(v[c],z_eval[i]);}
        let Some(weighted)=decode(&word,d+top-rows.len(),t,max_points)?else{return Ok(None);};
        let (p,r)=divrem(&weighted,&z)?;
        if !r.is_empty()||p.len()>d{return Ok(None);}
        polys[c]=p;
    }
    let ev0=eval_word(&polys[0],top)?;let ev1=eval_word(&polys[1],top)?;
    let known_errors=rows.iter().filter(|(i,v)|[ev0[*i],ev1[*i]]!=*v).count();
    if known_errors>t{return Ok(None);}
    Ok(Some(ErasureMainCandidate{columns:[execution_values(&polys[0],n)?,execution_values(&polys[1],n)?],known_errors}))
}
#[test]
fn fast_rs_native_erasure_joint_radius(){
    let n=16;let top=16*n;let d=2*n+1;let t=7;
    let p:Poly=(0..d).map(|i|(i*i+1) as u32).collect();
    let q:Poly=(0..d).map(|i|(i+2) as u32).collect();
    let a=eval_word(&p,top).unwrap();let b=eval_word(&q,top).unwrap();
    let mut rows:Vec<_>=(0..d+2*t).map(|j|{let i=(13+31*j)%top;(i,[a[i],b[i]])}).collect();
    for r in &mut rows[..t]{r.1[0]=add(r.1[0],1);r.1[1]=add(r.1[1],1);}
    let v=recover_main_erasures(n,t,top,&rows).unwrap().unwrap();
    assert_eq!(v.known_errors,t);
    assert_eq!(v.columns,[execution_values(&p,n).unwrap(),execution_values(&q,n).unwrap()]);
    // Shift an error in just the second column: both columns individually
    // have t errors, but their union is t+1.
    rows[0].1[1]=sub(rows[0].1[1],1);rows[t].1[1]=add(rows[t].1[1],1);
    assert!(recover_main_erasures(n,t,top,&rows).unwrap().is_none());
    assert!(recover_main_erasures(n,t,top,&rows[..rows.len()-1]).is_err());
    rows[1]=rows[0];
    assert!(recover_main_erasures(n,t,top,&rows).is_err());
}
