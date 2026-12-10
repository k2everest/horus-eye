//! Pinned single-instance E8/zero-PoW/binary FRI semantic coordinate plan.
//! Test-only. Schedule must originate from verifier-owned geometry.
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub(crate) struct SemanticPlan { pub folds:u32,pub query_bits:u32,pub queries:u32,pub extension:u32 }
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub(crate) struct Coordinate {
    pub round:u32,pub stage:u8,pub draw:u32,pub coefficient:u32,
    pub cap_count:u32,pub is_bits:bool,
}
impl SemanticPlan {
    pub fn new(folds:u32,query_bits:u32,queries:u32)->Self {
        assert!((1..=24).contains(&folds) && query_bits==folds+3 &&
            query_bits<=27 && queries==320,"unsupported V5 semantic profile");
        Self{folds,query_bits,queries,extension:8}
    }
    pub fn e16(folds:u32,query_bits:u32)->Self {
        assert!((1..=24).contains(&folds)&&query_bits==folds+3&&query_bits<=27);
        Self{folds,query_bits,queries:768,extension:16}
    }
    pub fn scalar_samples(self)->u32 { self.extension*(5+self.folds) }
    pub fn total_samples(self)->u32 { self.scalar_samples()+self.queries }
    pub fn coordinate(self,n:u32)->Option<Coordinate>{
        if n>=self.total_samples(){return None;}
        if n>=self.scalar_samples(){
            return Some(Coordinate{round:4+self.folds,stage:7,draw:n-self.scalar_samples(),
                coefficient:0,cap_count:5+self.folds,is_bits:true});
        }
        let draw=n/self.extension; let coefficient=n%self.extension;
        let (round,stage,ordinal,caps)=match draw {
            0=>(0,1,0,2), // lookup alpha
            1=>(0,2,1,2), // lookup beta, same logical round
            2=>(1,3,0,3), // ALI constraint fold
            3=>(2,4,0,5), // DEEP zeta
            4=>(3,5,0,5), // PCS batching gamma
            _=>(4+draw-5,6,draw-5,6+draw-5), // FRI fold
        };
        Some(Coordinate{round,stage,draw:ordinal,coefficient,cap_count:caps,is_bits:false})
    }
}
#[test]
fn semantic_coordinates_are_unique_and_group_logup(){
    use std::collections::BTreeSet;
    for folds in 1..=24 {
        let p=SemanticPlan::new(folds,folds+3,320);
        let mut keys=BTreeSet::new();
        for n in 0..p.total_samples(){
            let c=p.coordinate(n).unwrap();
            assert!(keys.insert((c.round,c.stage,c.draw,c.coefficient)));
            assert_eq!(c.is_bits,n>=p.scalar_samples());
        }
        assert!(p.coordinate(p.total_samples()).is_none());
        assert_eq!(p.coordinate(0).unwrap().round,p.coordinate(15).unwrap().round);
        assert_eq!(p.coordinate(16).unwrap().stage,3);
    }
}

#[test]
fn semantic_e16_coordinates_and_history_sizes(){
    use std::collections::BTreeSet;
    for folds in 1..=24{
        let p=SemanticPlan::e16(folds,folds+3);
        let mut keys=BTreeSet::new();
        for n in 0..p.total_samples(){
            let c=p.coordinate(n).unwrap();
            assert!(keys.insert((c.round,c.stage,c.draw,c.coefficient)));
            assert_eq!(c.is_bits,n>=p.scalar_samples());
        }
        assert_eq!(p.coordinate(31).unwrap().round,0);
        assert_eq!(p.coordinate(32).unwrap().stage,3);
        assert!(p.coordinate(p.total_samples()).is_none());
    }
    let p=SemanticPlan::e16(23,26);
    assert_eq!(p.scalar_samples(),448);
    assert_eq!(4*p.scalar_samples()+p.queries,2560);
}
