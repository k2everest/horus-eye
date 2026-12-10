//! Independent typed verifier replay for the test-only V5 profile.
use p3_batch_stark::{BatchProof,BatchShape,BatchVerifierTranscript,CommonData,
    verifier::commitments_with_opening_points,symbolic::get_log_num_quotient_chunks};
use p3_air::symbolic::AirLayout;
use p3_lookup::logup::LogUpGadget;
use p3_fri::{FriParameters,FriShape,PcsShape,PcsVerifierTranscript,
    VerifierTranscript as FriVerifierTranscript};
use p3_uni_stark::{StarkConfig,StarkGenericConfig};
use crate::LOG_BLOWUP;
use crate::p3_babybear16_spike::{SpikeBase as F,SpikeExtension16 as E};
use crate::indexed_mmcs_e16::{self as indexed,IndexedPcs as Pcs,QUERIES,RANDOM_CODEWORDS};
use p3_field::PrimeField32;
use crate::wired_r1cs::{WiredAir,GATE_WIDTH,PREP_WIDTH};
use crate::explicit_prefix_challenger::{E16Challenger,BindingLog};
use crate::semantic_round_binding::SemanticPlan;
pub(crate) type SC=StarkConfig<Pcs,E,E16Challenger>;

pub(crate) fn replay(air:&WiredAir,proof:&BatchProof<SC>,common:&CommonData<SC>,
    plan:SemanticPlan,log:BindingLog)->Result<(),()>{
    let cfg=SC::new(indexed::pcs(None,None),E16Challenger::new(plan,Some(log)));
    let mut challenger=cfg.initialise_challenger();
    let shape=BatchShape{
        trace_widths:vec![GATE_WIDTH],public_value_counts:vec![32],
        preprocessed_widths:vec![PREP_WIDTH],
        has_preprocessed_commitment:common.preprocessed.is_some(),
        num_lookup_instances:1,lookup_pow_bits:0,has_randomization_commitment:true,ood_pow_bits:0,
    };
    let mut batch=BatchVerifierTranscript::<_,F,E,_>::new(&mut challenger,shape);
    batch.instance_bindings(&proof.degree_bits);
    let public=air.public_values().iter().map(|v|F::new(v.as_canonical_u32())).collect::<Vec<_>>();
    batch.main_phase(proof.commitments.main.clone(),&[public]);
    batch.preprocessed_phase(common.preprocessed.as_ref().map(|p|p.commitment.clone()));
    let gadget=LogUpGadget::new();
    batch.lookup_phase(&common.lookups,&gadget,proof.lookup_pow_witness).map_err(|_|())?;
    let terminals:Vec<E>=proof.lookup_terminals.iter().flatten().map(|t|t.0).collect();
    batch.permutation_phase(proof.commitments.permutation.clone(),&terminals);
    batch.quotient_phase(proof.commitments.quotient_chunks.clone(),proof.commitments.random.clone());
    let zeta=batch.ood_phase(proof.ood_pow_witness).map_err(|_|())?;
    let lookups=common.lookups.first().ok_or(())?;
    let log_q=get_log_num_quotient_chunks::<F,E,_,_>(air,AirLayout::from_air::<F>(air),
        air.rows(),lookups,cfg.is_zk(),&gadget);
    let (mut claims,_,preprocessed_index)=commitments_with_opening_points(
        &cfg,&[air.clone()],zeta,&proof.commitments,&proof.opened_values,common,
        &proof.degree_bits,&[PREP_WIDTH],[log_q].as_slice()).map_err(|_|())?;
    let random=&proof.opening_proof.0;
    if random.len()!=claims.len(){return Err(());}
    for (ci,(claim,rc)) in claims.iter_mut().zip(random.iter()).enumerate(){
        if claim.matrices.len()!=rc.len(){return Err(());}
        for (matrix,rm) in claim.matrices.iter_mut().zip(rc.iter()){
            if matrix.points.len()!=rm.len(){return Err(());}
            for (point,rp) in matrix.points.iter_mut().zip(rm.iter()){
                if rp.len()!=if preprocessed_index==Some(ci){0}else{RANDOM_CODEWORDS}{return Err(());}
                point.values.extend(rp);
            }
        }
    }
    use p3_commit::PolynomialSpace;
    let pp=FriParameters{log_blowup:LOG_BLOWUP,log_final_poly_len:0,max_log_arity:1,
        num_queries:QUERIES,batch_proof_of_work_bits:0,commit_proof_of_work_bits:0,
        query_proof_of_work_bits:0,mmcs:()};
    let mut heights:Vec<usize>=claims.iter().flat_map(|c|c.matrices.iter()
        .map(|m|m.domain.size().ilog2() as usize+LOG_BLOWUP)).collect();
    heights.sort_unstable_by(|a,b|b.cmp(a));heights.dedup();
    let native_shape=crate::native_e16_algebraic_audit::shape(air);
    let mut ladder=std::collections::BTreeMap::<usize,usize>::new();
    for c in &claims{for m in &c.matrices{
        let h=m.domain.size().ilog2() as usize+LOG_BLOWUP;
        for point in &m.points{*ladder.entry(h).or_default()+=point.values.len();}
    }}
    assert_eq!(ladder.len(),1,"single-height audited profile");
    assert_eq!(*ladder.values().max().unwrap() as u64,native_shape["gamma_terms"].as_u64().unwrap());
    assert_eq!(proof.opened_values.instances[0].base_opened_values.quotient_chunks.len() as u64,
        native_shape["quotient_chunks"].as_u64().unwrap());
    let height=*heights.first().ok_or(())?;
    let fs=FriShape::new(&pp,&heights,height);
    if fs.log_arities.len()!=plan.folds as usize||fs.log_arities.iter().any(|&a|a!=1)||
        height!=plan.query_bits as usize||fs.num_queries!=plan.queries as usize{return Err(());}
    batch.delegate(|chal|{
        let mut pcs=PcsVerifierTranscript::<_,F,E>::new(chal,PcsShape::from_claims(&pp,&claims));
        pcs.claimed_openings(&claims).map_err(|_|())?;
        pcs.batch_phase(Some(proof.opening_proof.1.batch_pow_witness)).map_err(|_|())?;
        pcs.delegate(|chal|{
            let mut fri=FriVerifierTranscript::<_,F,E>::new(chal,fs);
            fri.commit_rounds(&proof.opening_proof.1.commit_phase_commits,
                &proof.opening_proof.1.commit_pow_witnesses).map_err(|_|())?;
            fri.query_phase(&proof.opening_proof.1.final_poly,
                Some(proof.opening_proof.1.query_pow_witness)).map_err(|_|())?;
            fri.finish(); Ok::<_,()>(())
        })?;
        pcs.finish();Ok::<_,()>(())
    })?;
    batch.finish();
    challenger.assert_complete();
    Ok(())
}
