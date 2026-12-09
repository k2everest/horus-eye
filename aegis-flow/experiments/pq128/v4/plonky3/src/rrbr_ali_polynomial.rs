//! Coefficient-level ALI/quotient/OOD knowledge-state reference.
//! Dense small-instance laboratory. Inputs are fixed, decoded polynomials;
//! no claim to extract them from partial committed codewords.
use crate::{E,F};
use p3_field::{Field,PrimeCharacteristicRing};
type Poly=Vec<E>;
fn trim(mut p:Poly)->Poly{while p.last()==Some(&E::ZERO){p.pop();}p}
fn add(a:&[E],b:&[E])->Poly{
    let mut c=vec![E::ZERO;a.len().max(b.len())];
    for (i,&x) in a.iter().enumerate(){c[i]+=x;}
    for (i,&x) in b.iter().enumerate(){c[i]+=x;}trim(c)
}
fn scale(a:&[E],v:E)->Poly{trim(a.iter().map(|&x|x*v).collect())}
fn mul(a:&[E],b:&[E])->Poly{
    if a.is_empty()||b.is_empty(){return vec![];}
    let mut c=vec![E::ZERO;a.len()+b.len()-1];
    for (i,&x) in a.iter().enumerate(){for (j,&y) in b.iter().enumerate(){c[i+j]+=x*y;}}
    trim(c)
}
fn eval(a:&[E],x:E)->E{a.iter().rev().fold(E::ZERO,|v,&c|v*x+c)}
fn vanishing(n:usize,shift:E)->Poly{
    let mut z=vec![E::ZERO;n+1];z[0]=-E::ONE;z[n]=shift.exp_u64(n as u64).inverse();z
}
fn remainder_on_h(p:&[E],n:usize)->Poly{
    let mut r=vec![E::ZERO;n];for (i,&v) in p.iter().enumerate(){r[i%n]+=v;}trim(r)
}
fn fold(residuals:&[Poly],rho:E)->Poly{
    residuals.iter().fold(vec![],|v,c|add(&scale(&v,rho),c))
}
fn state_before_rho(residuals:&[Poly],n:usize)->bool{
    n.is_power_of_two()&&!residuals.is_empty()&&residuals.iter().all(|p|remainder_on_h(p,n).is_empty())
}
fn state_after_rho(residuals:&[Poly],n:usize,rho:E)->bool{
    n.is_power_of_two()&&!residuals.is_empty()&&remainder_on_h(&fold(residuals,rho),n).is_empty()
}
// Actual Plonky3 coset interpolation weights, NOT monomial X^(jn).
fn recompose(n:usize,shifts:&[E],chunks:&[Poly])->Option<Poly>{
    if !n.is_power_of_two()||n>4096||shifts.is_empty()||shifts.len()!=chunks.len()||
       shifts.iter().any(|s|*s==E::ZERO)||chunks.iter().any(|p|trim(p.clone()).len()>2*n){return None;}
    let zs:Vec<_>=shifts.iter().map(|&s|vanishing(n,s)).collect();
    let mut total=vec![];
    for (i,&s) in shifts.iter().enumerate(){
        let mut weight=vec![E::ONE];
        for (j,z) in zs.iter().enumerate(){
            if i==j{continue;}
            let d=eval(z,s);if d==E::ZERO{return None;}
            weight=mul(&weight,&scale(z,d.inverse()));
        }
        total=add(&total,&mul(&weight,&chunks[i]));
    }
    Some(total)
}
fn identity_residual(folded:&[E],n:usize,q:&[E])->Poly{
    add(folded,&scale(&mul(&vanishing(n,E::ONE),q),-E::ONE))
}
fn state_after_quotient(folded:&[E],n:usize,shifts:&[E],chunks:&[Poly])->bool{
    recompose(n,shifts,chunks).is_some_and(|q|identity_residual(folded,n,&q).is_empty())
}
fn state_after_zeta(folded:&[E],n:usize,shifts:&[E],chunks:&[Poly],zeta:E)->bool{
    let Some(q)=recompose(n,shifts,chunks) else{return false;};
    let z=eval(&vanishing(n,E::ONE),zeta);
    z!=E::ZERO&&eval(folded,zeta)==z*eval(&q,zeta)
}
#[test]
fn exact_ali_and_ood_states_over_native_extension(){
    let e=|x|E::from(F::from_u32(x));
    let n=4;let r=e(17);
    let z=vanishing(n,E::ONE);
    let honest=vec![mul(&z,&vec![e(2),e(3)]),mul(&z,&vec![e(7)])];
    assert!(state_before_rho(&honest,n));assert!(state_after_rho(&honest,n,r));
    // Invalid fixed residuals can cancel at one bad rho, not all rho.
    let invalid=vec![vec![E::ONE],vec![-r]];
    assert!(!state_before_rho(&invalid,n));assert!(state_after_rho(&invalid,n,r));
    assert!(!state_after_rho(&invalid,n,r+E::ONE));
    let shifts=[e(2),e(3)];
    let chunks=vec![vec![e(4),e(5)],vec![e(8),e(9),e(11)]];
    let q=recompose(n,&shifts,&chunks).unwrap();
    for (i,&s) in shifts.iter().enumerate(){assert_eq!(eval(&q,s),eval(&chunks[i],s));}
    let f=mul(&z,&q);
    assert!(state_after_quotient(&f,n,&shifts,&chunks));
    assert!(state_after_zeta(&f,n,&shifts,&chunks,e(19)));
    assert!(!state_after_zeta(&f,n,&shifts,&chunks,E::ONE));
    let bad=add(&f,&vec![-e(19),E::ONE]);
    assert!(!state_after_quotient(&bad,n,&shifts,&chunks));
    assert!(state_after_zeta(&bad,n,&shifts,&chunks,e(19)));
    assert!(!state_after_zeta(&bad,n,&shifts,&chunks,e(20)));
    // Independent malicious hiding chunks may reach degree (c+1)n-1.
    let mut high=vec![E::ZERO;2*n];high[2*n-1]=E::ONE;
    let high_q=recompose(n,&shifts,&[high.clone(),vec![]]).unwrap();
    assert_eq!(high_q.len()-1,3*n-1);
    high.push(E::ONE);
    assert!(recompose(n,&shifts,&[high,vec![]]).is_none());
}
