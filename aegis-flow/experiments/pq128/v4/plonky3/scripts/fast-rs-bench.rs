//! Standalone public synthetic benchmark: no dependencies or private input.
//! One fresh process per exponent and mode, no actual financial statement.
#![allow(dead_code)]
#[path="../src/fast_rs_native.rs"] mod fast_rs_native;
use std::{time::Instant,fs};
const P:u64=2_013_265_921;
fn next(s:&mut u64)->u32{*s=s.wrapping_mul(6364136223846793005).wrapping_add(1);((*s>>32)%P) as u32}
fn status_kib(key:&str)->Option<u64>{
    fs::read_to_string("/proc/self/status").ok()?.lines()
        .find(|l|l.starts_with(key))?.split_whitespace().nth(1)?.parse().ok()
}
fn main(){
    let exp:u32=std::env::args().nth(1).expect("domain exponent").parse().expect("integer exponent");
    assert!((12..=26).contains(&exp));
    if exp>20{assert_eq!(std::env::var("AEGIS_FAST_RS_ALLOW_LARGE").as_deref(),Ok("1"),"explicit large-run opt-in required");}
    let n=1usize<<exp;let d=n/8+1;let k=7*n/32;
    let mut seed=71u64;
    let mut p:Vec<u32>=(0..d).map(|_|next(&mut seed)).collect();*p.last_mut().unwrap()=1;
    let mut w=fast_rs_native::eval_word(&p,n).unwrap();
    // Odd stride permutes the entire domain. Nonzero changes at exactly K
    // positions, reproducible seed, not an adversarial worst-case profile.
    for j in 0..k{let i=(31337usize*j+13)&(n-1);w[i]=if u64::from(w[i])+1==P{0}else{w[i]+1};}
    let before=status_kib("VmRSS:");
    #[cfg(feature="fast-rs-operation-count")] fast_rs_native::reset();
    let start=Instant::now();
    let recovered=fast_rs_native::decode(&w,d,k,n).expect("algorithm or capacity failure").expect("expected candidate");
    let elapsed=start.elapsed().as_secs_f64();
    #[cfg(feature="fast-rs-operation-count")] let counts=fast_rs_native::counts();
    assert_eq!(recovered,p,"exact recovery");
    let peak=status_kib("VmHWM:");
    println!("AEGIS_FAST_RS_BENCH {{\"domain\":{},\"degree_exclusive\":{},\"errors\":{},\"instrumented\":{},\"decode_seconds\":{:.6},\"rss_before_kib\":{},\"process_peak_rss_kib\":{},\"exact_recovery\":true,\"full_financial_witness\":false,\"pq128\":false}}",
        n,d,k,cfg!(feature="fast-rs-operation-count"),elapsed,before.map_or("null".into(),|x|x.to_string()),peak.map_or("null".into(),|x|x.to_string()));
    #[cfg(feature="fast-rs-operation-count")]
    println!("AEGIS_FAST_RS_COUNTS {{\"domain\":{},\"add\":{},\"sub\":{},\"mul\":{},\"ntt_calls\":{},\"butterflies\":{},\"max_ntt\":{},\"worst_case\":false}}",
        n,counts[0],counts[1],counts[2],counts[3],counts[4],counts[5]);
}
