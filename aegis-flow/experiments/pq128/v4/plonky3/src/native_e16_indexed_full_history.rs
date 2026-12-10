//! Native E16 + indexed MMCS + full history, synthetic WiredAir only.
use crate::{LOG_BLOWUP,p3_babybear16_spike::{SpikeBase as B,SpikeExtension16 as E,program_digest},
    indexed_mmcs_e16 as indexed,semantic_round_binding::SemanticPlan,
    explicit_prefix_challenger::{E16Challenger,BindingLog,BindingEvent},
    semantic_prefix_replay_e16::{self,SC},wired_r1cs::{Gate,PublicProgram,WiredAir,GATE_WIDTH}};
use p3_batch_stark::{StarkInstance,ProverData,prove_batch,verify_batch};
use p3_field::{PrimeCharacteristicRing,PrimeField32};
use p3_matrix::dense::RowMajorMatrix;
use p3_uni_stark::StarkGenericConfig;
use std::panic::{catch_unwind,AssertUnwindSafe};

#[test]
fn native_e16_indexed_full_history_768_wired(){
    let air=WiredAir::new(PublicProgram::from_parts(vec![
        Gate{op:1,a:2,b:3,z:4},Gate{op:2,a:4,b:0,z:5},Gate{op:4,a:5,b:1,z:0}
    ],6));
    let source=air.trace(&[0,1,1,1,1,1]).unwrap();
    let trace=RowMajorMatrix::new(source.values.iter().map(|x|B::new(x.as_canonical_u32())).collect::<Vec<_>>(),GATE_WIDTH);
    let public=air.public_values().iter().map(|x|B::new(x.as_canonical_u32())).collect::<Vec<_>>();
    let folds=air.rows().ilog2()+1;
    let plan=SemanticPlan::e16(folds,folds+LOG_BLOWUP as u32);
    let make=|public_seed,hash_log,binding_log|SC::new(indexed::pcs(public_seed,hash_log),
        E16Challenger::new(plan,binding_log));
    let cfg=make(None,None,None);
    let prep=make(Some(program_digest(&air)),None,None);
    let inst=[StarkInstance::<SC,_>{air:&air,trace:&trace,public_values:public.clone()}];
    let data=ProverData::from_instances(&prep,&inst).unwrap();
    let mut proof=prove_batch(&cfg,&inst,&data).expect("E16 indexed full history proof");
    assert_eq!(proof.opening_proof.1.commit_phase_commits.len(),folds as usize);
    assert_eq!(proof.opening_proof.1.commit_phase_openings.len(),folds as usize);
    assert!(proof.opened_values.instances[0].base_opened_values.quotient_chunks.iter().all(|c|c.len()==16));
    let trusted_degrees=[air.rows().ilog2() as usize+cfg.is_zk()];
    let independent=ProverData::<SC>::from_airs_and_degrees(
        &make(Some(program_digest(&air)),None,None),&[air.clone()],&trusted_degrees).unwrap();
    let actual:BindingLog=Default::default();
    let hash_log:indexed::Log=Default::default();
    verify_batch(&make(None,Some(hash_log.clone()),Some(actual.clone())),&[air.clone()],&proof,
        &[public.clone()],&independent.common).expect("E16 indexed proof and independent extraction");
    let replay:BindingLog=Default::default();
    semantic_prefix_replay_e16::replay(&air,&proof,&independent.common,plan,replay.clone()).unwrap();
    assert_eq!(*actual.lock().unwrap(),*replay.lock().unwrap());
    {
        let events=actual.lock().unwrap();let mut pending=Vec::new();
        let mut rounds=0u32;let mut hashes=0u32;let mut bit_draws=0u32;
        for event in events.iter(){match event{
            BindingEvent::Hash(c,retry,d)=>{
                assert_eq!(c.round,rounds);
                if c.is_bits{assert_eq!(*retry,0);bit_draws+=1;}
                pending.extend_from_slice(d);hashes+=1;
            }
            BindingEvent::Frame(7,bytes)=>{
                assert_eq!(u32::from_be_bytes(bytes[..4].try_into().unwrap()),rounds);
                assert_eq!(u32::from_be_bytes(bytes[4..8].try_into().unwrap()) as usize,pending.len()/64);
                assert_eq!(&bytes[8..],pending.as_slice());pending.clear();rounds+=1;
            }
            _=>{}
        }}
        assert_eq!(rounds,5+folds);
        assert_eq!(hashes,4*plan.scalar_samples()+plan.queries);
        assert_eq!(bit_draws,768);assert!(pending.is_empty());
    }
    {
        let records=hash_log.lock().unwrap();
        let slots:std::collections::BTreeSet<_>=records.iter().map(|e|e.0).collect();
        assert_eq!(slots,(0..5+folds).collect());
        let _db=crate::indexed_database_extraction::Database::new(&records).unwrap();
    }
    let reject=|proof:&_,public:&Vec<B>|{
        catch_unwind(AssertUnwindSafe(||verify_batch(&make(None,None,None),&[air.clone()],proof,
            &[public.clone()],&independent.common))).map_or(true,|x|x.is_err())
    };
    proof.opening_proof.1.final_poly[0]+=E::ONE;
    assert!(reject(&proof,&public));
    proof.opening_proof.1.final_poly[0]-=E::ONE;
    let mut bad_public=public.clone();bad_public[0]+=B::ONE;
    assert!(reject(&proof,&bad_public));
    std::mem::swap(&mut proof.commitments.main,&mut proof.commitments.quotient_chunks);
    assert!(reject(&proof,&public));
    std::mem::swap(&mut proof.commitments.main,&mut proof.commitments.quotient_chunks);
    verify_batch(&make(None,None,None),&[air],&proof,&[public],&independent.common).unwrap();
}
