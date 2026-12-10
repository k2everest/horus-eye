//! Derive the algebraic screen from the trusted public program, without
//! building financial trace/LDE/prover data. Not a composed RRBR proof.
use crate::{LOG_BLOWUP,p3_babybear16_spike::{SpikeBase as F,SpikeExtension16 as E},
    indexed_mmcs_e16::{self as indexed,QUERIES,RANDOM_CODEWORDS},
    semantic_round_binding::SemanticPlan,explicit_prefix_challenger::E16Challenger,
    semantic_prefix_replay_e16::SC,wired_r1cs::{WiredAir,PublicProgram,GATE_WIDTH,PREP_WIDTH}};
use p3_air::{BaseAir,symbolic::AirLayout};
use p3_batch_stark::symbolic::{get_constraint_layout,get_symbolic_constraints,
    get_max_constraint_degree,get_log_num_quotient_chunks,get_log_num_quotient_chunks_for_domain};
use p3_commit::{Pcs,PolynomialSpace};
use p3_lookup::{Lookups,LookupProtocol,logup::LogUpGadget};
use p3_uni_stark::StarkGenericConfig;
use serde_json::{Value,json};

pub(crate) fn shape(air:&WiredAir)->Value{
    let (g,w)=air.trusted_counts();
    let n=air.rows();let folds=n.ilog2()+1;
    let cfg=SC::new(indexed::pcs(None,None),E16Challenger::new(
        SemanticPlan::e16(folds,folds+LOG_BLOWUP as u32),None));
    let zk=cfg.is_zk();assert_eq!(zk,1);
    let layout=AirLayout::from_air::<F>(air);
    let domain=<indexed::IndexedPcs as Pcs<E,E16Challenger>>::natural_domain_for_degree(cfg.pcs(),n);
    let gadget=LogUpGadget::new();
    let unpacked=Lookups::<F>::from_air::<E,_>(air);
    let interactions:usize=unpacked.iter().map(|l|l.elements.len()).sum();
    assert_eq!(interactions,4);
    let free_log=get_log_num_quotient_chunks_for_domain::<F,E,_,_>(air,layout,domain,&unpacked,zk,&gadget);
    let free=(1usize<<free_log)+1-zk;
    let lookups=unpacked.pack_same_bus_with_degree(free,|l|
        gadget.constraint_degree_with_transition(l,domain.transition_degree_multiple()));
    let m=get_constraint_layout::<F,E,_,_>(air,layout,&lookups,&gadget).total_constraints();
    let deg=get_max_constraint_degree::<F,E,_,_>(air,layout,n,&lookups,&gadget);
    let (base,ext)=get_symbolic_constraints::<F,E,_,_>(air,layout,&lookups,&gadget);
    let full=base.iter().map(|c|c.degree_multiple_with_transition(1))
        .chain(ext.iter().map(|c|c.degree_multiple_with_transition(1)))
        .max().unwrap().max(deg)
        .max(<WiredAir as BaseAir<F>>::max_constraint_degree(air).unwrap_or(0));
    let qlog=get_log_num_quotient_chunks::<F,E,_,_>(air,layout,n,&lookups,zk,&gadget);
    let chunks=1usize<<(qlog+zk);
    assert!(chunks>1);
    assert!(<WiredAir as BaseAir<F>>::main_next_row_columns(air).is_empty());
    assert!(<WiredAir as BaseAir<F>>::preprocessed_next_row_columns(air).is_empty());
    // Exact widths in commitments_with_opening_points after hiding codeword
    // augmentation. All domains are 2n in this single-instance profile.
    let permutation_width=16*(lookups.len()+1);
    let ladder=16+RANDOM_CODEWORDS+GATE_WIDTH+RANDOM_CODEWORDS+
        chunks*(16+RANDOM_CODEWORDS)+PREP_WIDTH+2*(permutation_width+RANDOM_CODEWORDS);
    let native_batched=p3_batch_stark::num_batched_openings(
        GATE_WIDTH,false,PREP_WIDTH,false,chunks,lookups.len(),16,
        p3_uni_stark::OpeningShape::hiding(RANDOM_CODEWORDS));
    assert_eq!(ladder,native_batched);
    let N=n*2*(1usize<<LOG_BLOWUP);
    let K=7*N/32;
    // Native hiding_pcs uses 2*(extension_degree * max(points,1) + num_queries).
    let mask_required=2*(16*2+QUERIES);assert!(n>=mask_required);
    json!({
        "schema":"AEGIS_V5_E16_NATIVE_ALGEBRAIC_SHAPE_V1",
        "gates":g,"wires":w,"trace_rows":n,"lde_rows":N,"folds":folds,
        "interactions":interactions,"packed_lookups":lookups.len(),
        "constraints":m,"constraint_degree":deg,"full_selector_degree":full,
        "quotient_chunks":chunks,"gamma_terms":ladder,"max_points_per_matrix":2,
        "extension":16,"queries":QUERIES,"random_codewords":RANDOM_CODEWORDS,
        "coverage_K":K,"mask_height":n,"native_hiding_budget_required":mask_required,
        "proof_generated_by_shape_audit":false,"native_rrbr_proved":false,
        "privacy_proved":false,"pq128_demonstrated":false
    })
}

#[test]
fn native_e16_financial_public_algebraic_shape(){
    let input=std::env::var_os("AEGIS_E16_PUBLIC_PROGRAM").expect("trusted synthetic financial program");
    let output=std::env::var_os("AEGIS_E16_SHAPE_REPORT").expect("report path");
    let air=WiredAir::new(PublicProgram::from_bytes(&std::fs::read(input).unwrap()).unwrap());
    let report=shape(&air);
    assert_eq!(report["gates"],3_062_634);
    assert_eq!(report["wires"],3_062_706);
    assert_eq!(report["trace_rows"],4_194_304);
    std::fs::write(output,serde_json::to_vec_pretty(&report).unwrap()).unwrap();
    println!("AEGIS_E16_NATIVE_ALGEBRAIC_SHAPE {}",report);
}
