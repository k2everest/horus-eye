//! Test-only V5 prefix-addressed Fiat-Shamir challenger. Not production or PQ128.
//! Native typed-driver labels are not exposed by the challenger traits: round
//! here means an observation epoch, not a certified BCS interaction round.
use p3_challenger::{CanObserve, CanSample, CanSampleBits, CanSampleUniformBits,
    FieldChallenger, GrindingChallenger, ResamplingError};
use p3_field::{BasedVectorSpace, PrimeCharacteristicRing, PrimeField32};
use p3_symmetric::{Hash, MerkleCap};
use sha2::{Digest, Sha512};
use crate::F;
use crate::semantic_round_binding::{SemanticPlan,Coordinate};
use std::sync::{Arc,Mutex};

#[derive(Clone,Debug,PartialEq,Eq)]
pub(crate) enum BindingEvent {
    Frame(u8,Vec<u8>),
    Hash(Coordinate,u32,[u8;64]),
}
pub(crate) type BindingLog=Arc<Mutex<Vec<BindingEvent>>>;

const DOMAIN: &[u8] = b"AEGIS_V5_P3_EXPLICIT_PREFIX_SHA512_V1\0";
const CONTEXT: &[u8] = b"AEGIS_V5_WIRED_PREFIX_LAB_V1";
const P: u128 = 2013265921;
const RETRIES: u32 = 4;
const MAX_PREFIX: usize = 16 * 1024 * 1024;
const MAX_SAMPLES: u32 = 1 << 20;
const MAX_DIM: usize = 16;
const FIELD: u8 = 3;
const BITS: u8 = 4;

#[derive(Clone, Debug)]
struct RawRound {
    first_sample: u32,
    round: u32,
    blocks: Vec<[u8;64]>,
}

#[derive(Clone, Debug)]
pub(crate) struct ExplicitPrefixChallenger {
    transcript: Vec<u8>,
    round: u32,
    index: u32,
    samples: u32,
    after_sample: bool,
    plan: Option<SemanticPlan>,
    vector_mode: bool,
    vector_prefix: Vec<u8>,
    round_anchor: Option<(u32,usize)>,
    full_history: bool,
    raw_round: Option<RawRound>,
    history_rounds: u32,
    history_blocks: usize,
    caps: u32,
    log: Option<BindingLog>,
}
impl ExplicitPrefixChallenger {
    pub(crate) fn new() -> Self {
        let mut t = Self { transcript: Vec::new(), round: 0, index: 0,
            samples: 0, after_sample: false, plan:None,vector_mode:false,vector_prefix:Vec::new(),round_anchor:None,full_history:false,raw_round:None,history_rounds:0,history_blocks:0,caps:0,log:None };
        t.frame(0, CONTEXT);
        t
    }
    pub(crate) fn with_plan(plan:SemanticPlan,log:Option<BindingLog>)->Self{
        let mut c=Self::new();
        c.plan=Some(plan);
        c.log=log;
        let mut payload=if plan.extension==16{
            b"V5_E16_SEMANTIC_COORDINATE_PLAN_V1".to_vec()
        }else{b"V5_SEMANTIC_COORDINATE_PLAN_V1".to_vec()};
        for v in [plan.folds,plan.query_bits,plan.queries]{
            payload.extend_from_slice(&v.to_be_bytes());
        }
        if plan.extension==16{payload.extend_from_slice(&plan.extension.to_be_bytes());}
        c.frame(6,&payload);
        c
    }
    pub(crate) fn with_vector_plan(plan:SemanticPlan,log:Option<BindingLog>)->Self{
        let mut c=Self::with_plan(plan,log);
        c.vector_mode=true;
        c.vector_prefix=c.transcript.clone();
        c
    }
    // Separate experimental wire domain: existing V5 modes unchanged.
    pub(crate) fn with_full_history_plan(plan:SemanticPlan,log:Option<BindingLog>)->Self {
        let mut c=Self::with_vector_plan(plan,log);
        c.full_history=true;
        c
    }
    fn append_vector_frame(&mut self,kind:u8,bytes:&[u8]){
        assert!(bytes.len()<=MAX_PREFIX-5 &&
            self.vector_prefix.len()<=MAX_PREFIX-5-bytes.len(),"vector prefix size limit");
        self.vector_prefix.push(kind);
        self.vector_prefix.extend_from_slice(&(bytes.len() as u32).to_be_bytes());
        self.vector_prefix.extend_from_slice(bytes);
    }
    fn prefetch_raw_round(&mut self,plan:SemanticPlan,first:Coordinate){
        assert!(self.raw_round.is_none());
        assert_eq!(first.round,self.history_rounds);
        assert_eq!(first.cap_count,self.caps);
        let mut prefix_hash=Sha512::new();
        prefix_hash.update(if plan.extension==16{
            b"AEGIS_V5_P3_E16_FULL_RAW_HISTORY_SHA512_V1\0".as_slice()
        }else{b"AEGIS_V5_P3_FULL_RAW_HISTORY_SHA512_V1\0".as_slice()});
        prefix_hash.update((self.vector_prefix.len() as u64).to_be_bytes());
        prefix_hash.update(&self.vector_prefix);
        let mut blocks=Vec::new();
        let mut n=self.samples;
        while let Some(c)=plan.coordinate(n){
            if c.round!=first.round{break;}
            assert_eq!(c.cap_count,self.caps);
            let retries=if c.is_bits{1}else{RETRIES};
            for retry in 0..retries{
                let mut h=prefix_hash.clone();
                h.update(c.round.to_be_bytes());
                h.update([c.stage]);
                h.update(c.draw.to_be_bytes());
                h.update(c.coefficient.to_be_bytes());
                h.update(retry.to_be_bytes());
                let digest:[u8;64]=h.finalize().into();
                self.record(BindingEvent::Hash(c,retry,digest));
                blocks.push(digest);
            }
            n+=1;
        }
        assert!(!blocks.is_empty());
        self.raw_round=Some(RawRound{first_sample:self.samples,round:first.round,blocks});
    }
    fn bind_finished_raw_round(&mut self){
        let plan=self.plan.expect("full history plan");
        let round=self.raw_round.as_ref().expect("round cache").round;
        if plan.coordinate(self.samples).is_some_and(|c|c.round==round){return;}
        let completed=self.raw_round.take().unwrap();
        assert_eq!(completed.round,self.history_rounds);
        // Complete raw vectors, in sample-major/retry-minor order, not digests
        // of vectors and not merely the accepted samples. Includes unused retries.
        let mut payload=Vec::with_capacity(8+64*completed.blocks.len());
        payload.extend_from_slice(&round.to_be_bytes());
        payload.extend_from_slice(&(completed.blocks.len() as u32).to_be_bytes());
        for block in &completed.blocks{payload.extend_from_slice(block);}
        self.append_vector_frame(7,&payload);
        self.frame(7,&payload);
        self.history_rounds+=1;
        self.history_blocks+=completed.blocks.len();
    }
    pub(crate) fn assert_complete(&self){
        if let Some(p)=self.plan {
            assert_eq!(self.samples,p.total_samples());
            if self.full_history{
                assert!(self.raw_round.is_none());
                assert_eq!(self.history_rounds,5+p.folds);
                assert_eq!(self.history_blocks,(4*p.scalar_samples()+p.queries) as usize);
            }
        }
    }
    fn record(&self,e:BindingEvent){
        if let Some(l)=&self.log { l.lock().unwrap().push(e); }
    }
    fn check_coordinate(&self,kind:u8,dimension:u32)->Option<Coordinate>{
        let p=self.plan?;
        let c=p.coordinate(self.samples).expect("unexpected extra native challenge");
        assert_eq!(self.caps,c.cap_count,"unexpected commitment count");
        if c.is_bits {assert_eq!(kind,BITS);assert_eq!(dimension,p.query_bits);}
        else {assert_eq!(kind,FIELD);assert_eq!(dimension,1,"typed codec must sample base coefficients");}
        Some(c)
    }
    fn frame(&mut self, kind: u8, payload: &[u8]) {
        assert!(payload.len() <= MAX_PREFIX &&
            self.transcript.len() <= MAX_PREFIX - payload.len() &&
            MAX_PREFIX - payload.len() - self.transcript.len() >= 5,
            "explicit prefix size limit");
        self.transcript.push(kind);
        self.transcript.extend_from_slice(&(payload.len() as u32).to_be_bytes());
        self.transcript.extend_from_slice(payload);
        if self.log.is_some(){self.record(BindingEvent::Frame(kind,payload.to_vec()));}
    }
    fn absorb(&mut self, kind: u8, bytes: &[u8]) {
        if self.after_sample {
            self.round = self.round.checked_add(1).expect("round overflow");
            self.index = 0;
            self.after_sample = false;
        }
        if self.vector_mode {
            let plan=self.plan.expect("vector plan required");
            if self.samples>0 {
                let prev=plan.coordinate(self.samples-1).expect("previous coordinate");
                let next=plan.coordinate(self.samples).expect("observation after last challenge");
                assert_ne!(prev.round,next.round,"observation inside logical vector round");
            }
            self.append_vector_frame(kind,bytes);
        }
        self.frame(kind, bytes);
    }
    fn start_sample(&mut self) {
        assert!(self.samples < MAX_SAMPLES, "sample limit");
        if self.vector_mode {
            let coord=self.plan.unwrap().coordinate(self.samples).expect("unexpected sample");
            if let Some((round,len))=self.round_anchor {
                if round==coord.round {assert_eq!(len,self.vector_prefix.len(),"vector prefix changed");}
            }
            self.round_anchor=Some((coord.round,self.vector_prefix.len()));
            if self.full_history && self.raw_round.is_none(){
                self.prefetch_raw_round(self.plan.unwrap(),coord);
            }
        }
    }
    fn finish_sample(&mut self, kind: u8, bytes: &[u8]) {
        self.frame(kind, bytes);
        self.samples += 1;
        self.index = self.index.checked_add(1).expect("sample index overflow");
        self.after_sample = true;
        if self.full_history{self.bind_finished_raw_round();}
    }
    // Domain || prefix length || prefix || epoch || sample index ||
    // kind || dimension/bit width || coefficient index || rejection counter.
    fn digest(&self, kind: u8, dimension: u32, coefficient: u32, retry: u32) -> [u8;64] {
        let mut h = Sha512::new();
        if self.vector_mode {
            let c=self.check_coordinate(kind,dimension).expect("vector coordinate");
            assert_eq!(coefficient,0);
            assert!(retry<RETRIES && (!c.is_bits||retry==0));
            if self.full_history {
                let cache=self.raw_round.as_ref().expect("prefetch before sample");
                assert_eq!(cache.round,c.round);
                let stride=if c.is_bits{1}else{RETRIES};
                let i=(self.samples-cache.first_sample)*stride+retry;
                return cache.blocks[i as usize];
            }
            h.update(b"AEGIS_V5_P3_VECTOR_PREFIX_SHA512_V1\0");
            h.update((self.vector_prefix.len() as u64).to_be_bytes());
            h.update(&self.vector_prefix);
            h.update(c.round.to_be_bytes());
            h.update([c.stage]);
            h.update(c.draw.to_be_bytes());
            h.update(c.coefficient.to_be_bytes());
            h.update(retry.to_be_bytes());
            let digest:[u8;64]=h.finalize().into();
            self.record(BindingEvent::Hash(c,retry,digest));
            return digest;
        }
        h.update(if self.plan.is_some(){b"AEGIS_V5_P3_SEMANTIC_PREFIX_SHA512_V1\0".as_slice()}else{DOMAIN});
        h.update((self.transcript.len() as u64).to_be_bytes());
        h.update(&self.transcript);
        h.update(self.round.to_be_bytes());
        h.update(self.index.to_be_bytes());
        h.update([kind]);
        h.update(dimension.to_be_bytes());
        h.update(coefficient.to_be_bytes());
        h.update(retry.to_be_bytes());
        let coordinate=self.check_coordinate(kind,dimension);
        if let Some(c)=coordinate{
            h.update(c.round.to_be_bytes());
            h.update([c.stage]);
            h.update(c.draw.to_be_bytes());
            h.update(c.coefficient.to_be_bytes());
        }
        let digest:[u8;64]=h.finalize().into();
        if let Some(c)=coordinate{self.record(BindingEvent::Hash(c,retry,digest));}
        digest
    }
    fn coefficient_with(mut next: impl FnMut(u32) -> u128) -> Option<(u32,u32)> {
        let threshold = 0u128.wrapping_sub(P) % P;
        for retry in 0..RETRIES {
            let candidate = next(retry);
            if candidate >= threshold { return Some(((candidate % P) as u32, retry)); }
        }
        None
    }
    fn cap<const N: usize>(&mut self, cap: &MerkleCap<F,[u64;N]>) {
        let roots = cap.roots();
        assert!(N <= MAX_PREFIX/8 && roots.len() <= (MAX_PREFIX-8)/(8*N.max(1)));
        let mut payload = Vec::new();
        payload.extend_from_slice(&(N as u32).to_be_bytes());
        payload.extend_from_slice(&(roots.len() as u32).to_be_bytes());
        for root in roots { for word in root { payload.extend_from_slice(&word.to_be_bytes()); } }
        self.caps=self.caps.checked_add(1).expect("commitment count overflow");
        self.absorb(2, &payload);
    }
}
impl CanObserve<F> for ExplicitPrefixChallenger {
    fn observe(&mut self, value: F) { self.absorb(1, &value.as_canonical_u32().to_be_bytes()); }
}
impl<const N: usize> CanObserve<&MerkleCap<F,[u64;N]>> for ExplicitPrefixChallenger {
    fn observe(&mut self, cap: &MerkleCap<F,[u64;N]>) { self.cap(cap); }
}
impl<const N: usize> CanObserve<MerkleCap<F,[u64;N]>> for ExplicitPrefixChallenger {
    fn observe(&mut self, cap: MerkleCap<F,[u64;N]>) { self.cap(&cap); }
}
impl<const N: usize> CanObserve<Hash<F,u64,N>> for ExplicitPrefixChallenger {
    fn observe(&mut self, hash: Hash<F,u64,N>) {
        assert!(N <= (MAX_PREFIX-4)/8);
        let mut payload = Vec::new();
        payload.extend_from_slice(&(N as u32).to_be_bytes());
        for word in hash { payload.extend_from_slice(&word.to_be_bytes()); }
        self.absorb(5, &payload);
    }
}
impl<EF: BasedVectorSpace<F>> CanSample<EF> for ExplicitPrefixChallenger {
    fn sample(&mut self) -> EF {
        self.start_sample();
        let dim = EF::DIMENSION;
        assert!((1..=MAX_DIM).contains(&dim), "unsupported extension dimension");
        let mut values = Vec::with_capacity(dim);
        let mut payload = (dim as u32).to_be_bytes().to_vec();
        for i in 0..dim {
            let (value,retry) = Self::coefficient_with(|r| {
                let digest = self.digest(FIELD, dim as u32, i as u32, r);
                u128::from_be_bytes(digest[..16].try_into().unwrap())
            }).expect("explicit prefix rejection exhausted");
            payload.extend_from_slice(&value.to_be_bytes());
            payload.extend_from_slice(&retry.to_be_bytes());
            values.push(F::from_u32(value));
        }
        self.finish_sample(FIELD, &payload);
        EF::from_basis_coefficients_fn(|i| values[i])
    }
}
impl CanSampleBits<usize> for ExplicitPrefixChallenger {
    fn sample_bits(&mut self, bits: usize) -> usize {
        self.start_sample();
        assert!(bits <= 30, "bit width outside BabyBear lab profile");
        let digest = self.digest(BITS, bits as u32, 0, 0);
        let value = u32::from_be_bytes(digest[..4].try_into().unwrap()) & ((1u32 << bits)-1);
        let mut payload = (bits as u32).to_be_bytes().to_vec();
        payload.extend_from_slice(&value.to_be_bytes());
        self.finish_sample(BITS, &payload);
        value as usize
    }
}
impl CanSampleUniformBits<F> for ExplicitPrefixChallenger {
    fn sample_uniform_bits<const RESAMPLE: bool>(&mut self, bits: usize) -> Result<usize,ResamplingError> {
        Ok(self.sample_bits(bits))
    }
}
impl FieldChallenger<F> for ExplicitPrefixChallenger {}
impl GrindingChallenger for ExplicitPrefixChallenger {
    type Witness = F;
    fn grind(&mut self, bits: usize) -> F {
        assert_eq!(bits,0,"only zero PoW supported");
        F::ZERO
    }
    fn check_witness(&mut self, bits: usize, witness: F) -> bool {
        bits == 0 && witness == F::ZERO
    }
}

#[test]
fn explicit_prefix_sha512_known_vector_and_replay() {
    use crate::E;
    let mut c = ExplicitPrefixChallenger::new();
    c.observe(F::from_u32(7));
    assert_eq!(hex::encode(c.digest(FIELD,1,0,0)),
      "b03a6bded5cecb407c78c0916a82796a4c66d3ba6d922b7e820d30023eaa8bb827e1609cefb9ba0db7d6d484510c0bb4c727fc13e64eb4211953874c89ba96a7");
    let mut v = c.clone();
    let a:F = c.sample();
    assert_eq!(a.as_canonical_u32(),496086959);
    let b:F = v.sample(); assert_eq!(a,b);
    let a:E = c.sample(); let b:E = v.sample(); assert_eq!(a,b);
    assert_eq!(c.sample_bits(20),v.sample_bits(20));
    c.observe(F::from_u32(8)); v.observe(F::from_u32(8));
    assert_eq!(c.round,1); assert_eq!(c.index,0);
    assert_eq!(c.digest(FIELD,1,0,0),v.digest(FIELD,1,0,0));
    v.observe(F::from_u32(9));
    assert_ne!(c.digest(FIELD,1,0,0),v.digest(FIELD,1,0,0));
    assert_ne!(c.digest(FIELD,1,0,0),c.digest(FIELD,1,0,1));
    assert_ne!(c.digest(FIELD,1,0,0),c.digest(BITS,1,0,0));
    assert_ne!(c.digest(FIELD,1,0,0),c.digest(FIELD,8,0,0));
}
#[test]
fn explicit_prefix_rejection_is_bounded_and_zero_pow_is_canonical() {
    assert_eq!(0u128.wrapping_sub(P)%P,663890614);
    assert_eq!(ExplicitPrefixChallenger::coefficient_with(|_|0),None);
    assert_eq!(ExplicitPrefixChallenger::coefficient_with(|r|if r==3 {P} else {0}),Some((0,3)));
    let mut c=ExplicitPrefixChallenger::new();
    let before=c.transcript.clone();
    assert_eq!(c.grind(0),F::ZERO);
    assert!(!c.check_witness(0,F::ONE));
    assert!(c.check_witness(0,F::ZERO));
    assert!(!c.check_witness(1,F::ZERO));
    assert_eq!(before,c.transcript);
}

#[test]
fn vector_prefix_ignores_previous_samples_and_rejects_midround_absorb(){
    use std::panic::{catch_unwind,AssertUnwindSafe};
    let p=SemanticPlan::new(13,16,320);
    let mut c=ExplicitPrefixChallenger::with_vector_plan(p,None);
    c.caps=2; // isolated coordinate test; native caps checked in WiredAir test
    let prefix=c.vector_prefix.clone();
    let _:F=c.sample();
    assert_eq!(c.vector_prefix,prefix);
    assert!(catch_unwind(AssertUnwindSafe(||c.observe(F::ONE))).is_err());
    let mut a=ExplicitPrefixChallenger::with_vector_plan(p,None);
    a.caps=2;
    let mut b=a.clone();
    a.samples=1;b.samples=1;
    // A prior sample frame is audit data only, not a key coordinate.
    b.transcript.push(42);
    assert_eq!(a.digest(FIELD,1,0,0),b.digest(FIELD,1,0,0));
    assert_ne!(a.digest(FIELD,1,0,0),a.digest(FIELD,1,0,1));
}

#[test]
fn full_raw_history_binds_unused_retry_and_preserves_round_anchor(){
    let p=SemanticPlan::new(13,16,320);
    let mut a=ExplicitPrefixChallenger::with_full_history_plan(p,None);
    a.caps=2;
    a.start_sample();
    assert_eq!(a.raw_round.as_ref().unwrap().blocks.len(),64);
    let prefix=a.vector_prefix.clone();
    let mut b=a.clone();
    // Mutate an unused tail bit of retry 3 for coefficient zero. This cannot
    // change any decoded coefficient, even if retry 3 happens to be used.
    b.raw_round.as_mut().unwrap().blocks[3][63]^=1;
    for i in 0..16{
        let x:F=a.sample();let y:F=b.sample();
        assert_eq!(x,y);
        if i<15{assert_eq!(a.vector_prefix,prefix);assert_eq!(b.vector_prefix,prefix);}
    }
    assert_eq!(a.history_rounds,1);assert_eq!(a.history_blocks,64);
    assert!(a.raw_round.is_none());assert_ne!(a.vector_prefix,b.vector_prefix);
    a.caps=3;b.caps=3;
    a.observe(F::ONE);b.observe(F::ONE);
    a.start_sample();b.start_sample();
    assert_ne!(a.digest(FIELD,1,0,0),b.digest(FIELD,1,0,0));
}

// Separate native field-type adapter. Existing E8 constructors and byte
// format stay intact. The strict typed codec samples one base coefficient at a time.
#[cfg(feature="indexed-e16-overlay")]
mod e16_adapter{
    use super::*;
    use crate::p3_babybear16_spike::SpikeBase as B;
    #[derive(Clone,Debug)]
    pub(crate) struct E16Challenger(ExplicitPrefixChallenger);
    impl E16Challenger{
        pub(crate) fn new(plan:SemanticPlan,log:Option<BindingLog>)->Self{
            assert_eq!(plan.extension,16);
            Self(ExplicitPrefixChallenger::with_full_history_plan(plan,log))
        }
        pub(crate) fn assert_complete(&self){self.0.assert_complete();}
    }
    impl CanObserve<B> for E16Challenger{
        fn observe(&mut self,x:B){self.0.observe(F::from_u32(x.as_canonical_u32()));}
    }
    impl<const N:usize> CanObserve<MerkleCap<B,[u64;N]>> for E16Challenger{
        fn observe(&mut self,cap:MerkleCap<B,[u64;N]>){self.0.cap(&MerkleCap::new(cap.into_roots()));}
    }
    impl<const N:usize> CanObserve<&MerkleCap<B,[u64;N]>> for E16Challenger{
        fn observe(&mut self,cap:&MerkleCap<B,[u64;N]>){self.0.cap(&MerkleCap::new(cap.roots().to_vec()));}
    }
    impl<const N:usize> CanObserve<Hash<B,u64,N>> for E16Challenger{
        fn observe(&mut self,hash:Hash<B,u64,N>){
            let w:[u64;N]=hash.into();self.0.observe(Hash::<F,u64,N>::from(w));
        }
    }
    impl<EF:BasedVectorSpace<B>> CanSample<EF> for E16Challenger{
        fn sample(&mut self)->EF{
            // Do not collapse multiple scalar coordinates into one cache access.
            EF::from_basis_coefficients_fn(|_|{
                let v:F=self.0.sample();B::from_u32(v.as_canonical_u32())
            })
        }
    }
    impl CanSampleBits<usize> for E16Challenger{
        fn sample_bits(&mut self,bits:usize)->usize{self.0.sample_bits(bits)}
    }
    impl CanSampleUniformBits<B> for E16Challenger{
        fn sample_uniform_bits<const RESAMPLE:bool>(&mut self,bits:usize)->Result<usize,ResamplingError>{
            Ok(self.sample_bits(bits))
        }
    }
    impl FieldChallenger<B> for E16Challenger{}
    impl GrindingChallenger for E16Challenger{
        type Witness=B;
        fn grind(&mut self,bits:usize)->B{assert_eq!(bits,0);B::ZERO}
        fn check_witness(&mut self,bits:usize,w:B)->bool{bits==0&&w==B::ZERO}
    }
}
#[cfg(feature="indexed-e16-overlay")]
pub(crate) use e16_adapter::E16Challenger;
