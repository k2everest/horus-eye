//! Exact finite-dimensional DEEP batching reference over native BabyBear E8.
//! This is NOT a decoder for arbitrary partial committed words.
use crate::{E,F};
use p3_field::{Field,PrimeCharacteristicRing};
use std::collections::BTreeMap;
type Poly=Vec<E>;
#[derive(Clone)]
struct Claim{h:usize,p:Poly,z:E,a:E}
fn trim(mut p:Poly)->Poly{while p.last()==Some(&E::ZERO){p.pop();}p}
fn eval(p:&[E],x:E)->E{p.iter().rev().fold(E::ZERO,|v,&c|v*x+c)}
fn add(a:&[E],b:&[E])->Poly{
    let mut c=vec![E::ZERO;a.len().max(b.len())];
    for (i,&v) in a.iter().enumerate(){c[i]+=v;}
    for (i,&v) in b.iter().enumerate(){c[i]+=v;}trim(c)
}
fn mul(a:&[E],b:&[E])->Poly{
    if a.is_empty()||b.is_empty(){return vec![];}
    let mut c=vec![E::ZERO;a.len()+b.len()-1];
    for (i,&v) in a.iter().enumerate(){for (j,&w) in b.iter().enumerate(){c[i+j]+=v*w;}}trim(c)
}
fn scale(a:&[E],s:E)->Poly{trim(a.iter().map(|&v|v*s).collect())}
fn div_linear(p:&[E],z:E)->(Poly,E){
    if p.is_empty(){return (vec![],E::ZERO);}
    let mut q=vec![E::ZERO;p.len()-1];
    let mut carry=E::ZERO;
    for i in (1..p.len()).rev(){carry=p[i]+z*carry;q[i-1]=carry;}
    (trim(q),p[0]+z*carry)
}
fn shape(claims:&[Claim])->bool{
    !claims.is_empty()&&claims.iter().all(|c|c.h<=12&&trim(c.p.clone()).len()<=1usize<<c.h)
}
fn before_gamma(claims:&[Claim])->bool{
    shape(claims)&&claims.iter().all(|c|eval(&c.p,c.z)==c.a)
}
// The aggregate rational function decomposes uniquely as
// polynomial + sum_z residue(z)/(X-z).
// Native formula (a-p(X))/(z-X)=(p(X)-a)/(X-z).
fn aggregate(claims:&[Claim],gamma:E)->Option<BTreeMap<usize,(Poly,Vec<(E,E)>)>>{
    if !shape(claims){return None;}
    let mut out=BTreeMap::<usize,(Poly,Vec<(E,E)>)>::new();
    let mut powers=BTreeMap::<usize,E>::new();
    for c in claims{
        let power=powers.entry(c.h).or_insert(E::ONE);
        let (q,v)=div_linear(&c.p,c.z);
        let (poly,poles)=out.entry(c.h).or_default();
        *poly=add(poly,&scale(&q,*power));
        let res=*power*(v-c.a);
        if let Some((_,r))=poles.iter_mut().find(|(z,_)|*z==c.z){*r+=res;}
        else{poles.push((c.z,res));}
        *power*=gamma;
    }
    Some(out)
}
fn after_gamma(claims:&[Claim],gamma:E)->bool{
    aggregate(claims,gamma).is_some_and(|a|a.values().all(|(_,poles)|poles.iter().all(|(_,r)|*r==E::ZERO)))
}
fn direct_at(claims:&[Claim],gamma:E,h:usize,x:E)->Option<E>{
    let mut power=E::ONE;let mut sum=E::ZERO;
    for c in claims.iter().filter(|c|c.h==h){
        if x==c.z{return None;}
        sum+=power*(eval(&c.p,x)-c.a)*(x-c.z).inverse();
        power*=gamma;
    }
    Some(sum)
}
// A candidate of native FRI degree <n cannot agree with the rational
// function at > n-1+k distinct nonpole points unless all residues vanish.
// Degree <n-1 is intentionally NOT assumed of native FRI.
fn cleared_difference(claims:&[Claim],gamma:E,h:usize,candidate:&[E])->Option<(Poly,usize)>{
    if h>12||trim(candidate.to_vec()).len()>1usize<<h{return None;}
    let a=aggregate(claims,gamma)?;
    let (poly,poles)=a.get(&h)?;
    let l:Vec<_>=poles.iter().map(|(z,_)|vec![-*z,E::ONE]).collect();
    let den=l.iter().fold(vec![E::ONE],|a,v|mul(&a,v));
    let mut r=mul(&add(poly,&scale(candidate,-E::ONE)),&den);
    for (i,(_,v)) in poles.iter().enumerate(){
        let term=l.iter().enumerate().filter(|(j,_)|*j!=i)
            .fold(vec![E::ONE],|a,(_,x)|mul(&a,x));
        r=add(&r,&scale(&term,*v));
    }
    Some((r,(1usize<<h)-1+poles.len()))
}
#[test]
fn native_extension_deep_batch_binding_and_degree_gap(){
    let e=|x|E::from(F::from_u32(x));
    let p=vec![e(3),e(5),e(7)];
    let z=e(37);
    let honest=vec![Claim{h:3,p:p.clone(),z,a:eval(&p,z)},
        Claim{h:2,p:p.clone(),z,a:eval(&p,z)},
        Claim{h:3,p:p.clone(),z:e(41),a:eval(&p,e(41))},
        Claim{h:3,p:p.clone(),z,a:eval(&p,z)}];
    assert!(before_gamma(&honest));
    for g in [E::ZERO,E::ONE,e(9)]{
        assert!(after_gamma(&honest,g));
        let a=aggregate(&honest,g).unwrap();
        for (&h,(q,_)) in &a{
            for x in 1..33{assert_eq!(direct_at(&honest,g,h,e(x)),Some(eval(q,e(x))));}
            assert!(cleared_difference(&honest,g,h,q).unwrap().0.is_empty());
        }
    }
    // Opposite false claims at the same pole cancel for gamma=1
    // (positions 0 and 2 at height 3); height 2 has independent ladder.
    let mut bad=honest.clone();bad[0].a+=E::ONE;bad[3].a-=E::ONE;
    assert!(!before_gamma(&bad));assert!(after_gamma(&bad,E::ONE));
    assert!(!after_gamma(&bad,e(2)));
    let a=aggregate(&bad,e(2)).unwrap();
    let (r,bound)=cleared_difference(&bad,e(2),3,&a[&3].0).unwrap();
    assert!(!r.is_empty()&&r.len()-1<=bound);
    assert_eq!(direct_at(&bad,e(2),3,z),None);
    // A nonzero residue cannot vanish as a polynomial identity after
    // multiplying denominators, even with an adaptively chosen candidate.
    for c in [vec![],vec![e(4)],vec![E::ONE;8]]{
        let (r,b)=cleared_difference(&bad,e(2),3,&c).unwrap();
        assert!(!r.is_empty()&&r.len()-1<=b);
    }
    // Different poles cannot cancel identically at gamma=1.
    let mut split=honest.clone();split[0].a+=E::ONE;split[2].a-=E::ONE;
    assert!(!after_gamma(&split,E::ONE));
    // Sharp gap: a word from p=X^n violates input degree <n, but its
    // correct DEEP quotient has degree n-1 and passes native RS_n.
    let mut high=vec![E::ZERO;9];high[8]=E::ONE;
    let (q,rem)=div_linear(&high,z);
    assert_eq!(rem,eval(&high,z));assert_eq!(q.len(),8);
    assert!(!shape(&[Claim{h:3,p:high,z,a:rem}]));
}
