//! Typed, read-only replay of the SAME pinned Plonky3 0.8.0 transcript
//! drivers used by batch-stark, HidingFriPcs and FRI. This is an observation
//! of a previously ACCEPTED native proof, not an oracle extractor/QROM proof.
use std::collections::BTreeMap;
use p3_air::symbolic::AirLayout;
use p3_batch_stark::{
    BatchProof,BatchShape,BatchVerifierTranscript,CommonData,
    verifier::commitments_with_opening_points,
    symbolic::get_log_num_quotient_chunks,
};
use p3_field::{BasedVectorSpace,PrimeField32,PrimeCharacteristicRing,Field,TwoAdicField,ExtensionField};
use p3_fri::{FriParameters,FriShape,PcsShape,PcsVerifierTranscript};
use p3_fri::VerifierTranscript as FriVerifierTranscript;
use p3_lookup::{Lookups,logup::LogUpGadget};
use p3_uni_stark::{StarkConfig,StarkGenericConfig};
use serde_json::{Value,json};
use crate::{E,F,Pcs,EXT_DIM,LOG_BLOWUP,QUERIES,RANDOM_CODEWORDS};
use crate::audit_challenger::{AuditedChallenger,ChallengeEvent};
use crate::wired_r1cs::{WiredAir,PREP_WIDTH,GATE_WIDTH};

type SC=StarkConfig<Pcs,E,AuditedChallenger>;
fn coeffs(value:&E)->Vec<u32>{
    let basis: &[F]=<E as BasedVectorSpace<F>>::as_basis_coefficients_slice(value);
    basis.iter().map(|f|f.as_canonical_u32()).collect()
}
// Evaluate the exact pinned verifier's Horner fold, including all native
// lookup constraints in their actual verifier-owned order.
pub(crate) fn native_ali_fold(air:&WiredAir,lookups:&[p3_lookup::Lookup<F>],
    main:&[E],main_next:&[E],prep:&[E],prep_next:&[E],
    perm:&[E],perm_next:&[E],challenges:&[E],terminals:&[E],
    selectors:[E;3],rho:E)->E{
    use p3_air::RowWindow;
    use p3_matrix::{dense::RowMajorMatrixView,stack::VerticalPair};
    use p3_batch_stark::folder::VerifierConstraintFolderWithLookups;
    use p3_uni_stark::VerifierConstraintFolder;
    use p3_lookup::LookupProtocol;
    let public=air.public_values();
    let preprocessed=VerticalPair::new(RowMajorMatrixView::new_row(prep),RowMajorMatrixView::new_row(prep_next));
    let mut folder=VerifierConstraintFolderWithLookups::<SC>{
        inner:VerifierConstraintFolder{
            main:VerticalPair::new(RowMajorMatrixView::new_row(main),RowMajorMatrixView::new_row(main_next)),
            preprocessed,
            preprocessed_window:RowWindow::from_two_rows(prep,prep_next),
            periodic_values:&[],public_values:&public,
            is_first_row:selectors[0],is_last_row:selectors[1],is_transition:selectors[2],
            alpha:rho,accumulator:E::ZERO,
        },
        permutation:VerticalPair::new(RowMajorMatrixView::new_row(perm),RowMajorMatrixView::new_row(perm_next)),
        permutation_challenges:challenges,permutation_values:terminals,
    };
    LogUpGadget::new().eval_air_and_lookups(air,&mut folder,lookups);
    folder.inner.accumulator
}
fn params()->FriParameters<()> {
    FriParameters{
        log_blowup:LOG_BLOWUP,log_final_poly_len:0,max_log_arity:1,
        num_queries:QUERIES,batch_proof_of_work_bits:0,
        commit_proof_of_work_bits:0,query_proof_of_work_bits:0,
        mmcs:()
    }
}

// Reconstruct hash operations and the pruned boundary from the public
// multiproof shape. The clean lift charges one forward and one inverse
// call per operation. This does not perform extraction or restoration.
fn mmcs_opening_cost(
    indices: &std::collections::BTreeSet<usize>,
    height: usize,
    cap_roots: usize,
    matrix_heights: &[usize],
    actual_boundary: usize,
) -> Result<Value, ()> {
    if !cap_roots.is_power_of_two() || cap_roots.ilog2() as usize > height {
        return Err(());
    }
    let depth = height - cap_roots.ilog2() as usize;
    let mut leaf = indices.len();
    let mut node = 0;
    let mut boundary = 0;
    let mut children = indices.len();
    for level in 1..=depth {
        let parents = indices.iter().map(|index| index >> level)
            .collect::<std::collections::BTreeSet<_>>().len();
        node += parents;
        boundary += 2 * parents - children;
        if matrix_heights.contains(&(height - level)) {
            leaf += parents;
            node += parents;
        }
        children = parents;
    }
    if boundary != actual_boundary {
        return Err(());
    }
    Ok(json!({
        "cap_roots": cap_roots,
        "leaf_hashes": leaf,
        "node_hashes": node,
        "boundary_hashes": boundary,
        "clean_checkio_oracle_calls": 2 * (leaf + node),
    }))
}

/// Replays the entire transcript using public typed drivers. All shape and
/// opening checks are performed by the original verify_batch *before* entry.
/// The replay must agree with the actual observed native challenger events;
/// that equality is checked by the caller.
pub(crate) fn replay_verified(
    air:&WiredAir,proof:&BatchProof<SC>,common:&CommonData<SC>,
)->Result<(Value,Vec<ChallengeEvent>),()>{
    let replay_cfg=crate::audit_config_from_public_program(None);
    let mut challenger=replay_cfg.initialise_challenger();
    let shape=BatchShape{
        trace_widths:vec![GATE_WIDTH],
        public_value_counts:vec![32],
        preprocessed_widths:vec![PREP_WIDTH],
        has_preprocessed_commitment:common.preprocessed.is_some(),
        num_lookup_instances:1,
        lookup_pow_bits:0,
        has_randomization_commitment:true,
        ood_pow_bits:0,
    };
    let mut batch=BatchVerifierTranscript::<_,F,E,_>::new(&mut challenger,shape);
    batch.instance_bindings(&proof.degree_bits);
    batch.main_phase(proof.commitments.main.clone(),&[air.public_values()]);
    batch.preprocessed_phase(common.preprocessed.as_ref().map(|p|p.commitment.clone()));
    let lookup_gadget=LogUpGadget::new();
    // Replaying a previously accepted proof: every typed transcript result
    // must succeed. A disagreement is a hard audit rejection.
    let lookup_challenges=batch.lookup_phase(
        &common.lookups,&lookup_gadget,proof.lookup_pow_witness
    ).map_err(|_|())?;
    let terminal_values:Vec<E>=proof.lookup_terminals.iter().flatten()
        .map(|t|t.0).collect();
    let rho=batch.permutation_phase(
        proof.commitments.permutation.clone(),&terminal_values);
    batch.quotient_phase(proof.commitments.quotient_chunks.clone(),
        proof.commitments.random.clone());
    let zeta=batch.ood_phase(proof.ood_pow_witness).map_err(|_|())?;
    // This is the ACTUAL helper called inside verify_batch, with the
    // symbolic quotient sizing from the same compiled AIR.
    let lookups=common.lookups.first().ok_or(())?;
    let log_q=get_log_num_quotient_chunks::<F,E,_,_>(
        air,AirLayout::from_air::<F>(air),air.rows(),lookups,
        replay_cfg.is_zk(),&lookup_gadget);
    let (mut claims,quotient_domains,preprocessed_index)=
        commitments_with_opening_points(
            &replay_cfg,&[air.clone()],zeta,
            &proof.commitments,&proof.opened_values,common,&proof.degree_bits,
            &[PREP_WIDTH],[log_q].as_slice(),
        ).map_err(|_|())?;
    // Evaluate ALI/OOD independently of the transcript, using actual
    // packed lookup layout and bus-offset challenges returned by the driver.
    use p3_commit::{Pcs as _,PolynomialSpace};
    use p3_batch_stark::symbolic::{get_constraint_layout,get_symbolic_constraints};
    let domain=<Pcs as p3_commit::Pcs<E,AuditedChallenger>>::natural_domain_for_degree(replay_cfg.pcs(),air.rows());
    if domain.vanishing_poly_at_point(zeta)==E::ZERO{return Err(());}
    let sels=domain.selectors_at_point(zeta);
    let opened=&proof.opened_values.instances[0];
    let ov=&opened.base_opened_values;
    let recompose=|v:&[E]|->Result<Vec<E>,()>{
        if v.len()!= (lookups.len()+1)*EXT_DIM{return Err(());}
        v.chunks_exact(EXT_DIM).map(|c|<E as ExtensionField<F>>::from_ext_basis_coefficients(c).ok_or(())).collect()
    };
    let p_local=recompose(&opened.permutation_local)?;
    let p_next=recompose(&opened.permutation_next)?;
    let pre=ov.preprocessed_local().ok_or(())?;
    let fold=native_ali_fold(air,lookups,&ov.trace_local,&[E::ZERO;GATE_WIDTH],
        pre,&[E::ZERO;PREP_WIDTH],&p_local,&p_next,&lookup_challenges[0],
        &terminal_values,[sels.is_first_row,sels.is_last_row,sels.is_transition],rho);
    let quotient=p3_uni_stark::recompose_quotient_from_chunks::<SC>(&quotient_domains[0],&ov.quotient_chunks,zeta);
    if fold*sels.inv_vanishing!=quotient{return Err(());}
    let layout=AirLayout::from_air::<F>(air);
    let count=get_constraint_layout::<F,E,_,_>(air,layout,lookups,&lookup_gadget).total_constraints();
    let (base_c,ext_c)=get_symbolic_constraints::<F,E,_,_>(air,layout,lookups,&lookup_gadget);
    let full_degree=base_c.iter().map(|c|c.degree_multiple_with_transition(1))
        .chain(ext_c.iter().map(|c|c.degree_multiple_with_transition(1))).max().ok_or(())?;
    let n=air.rows();
    let c=quotient_domains[0].len();
    let trace_cap=2*n-1;
    let folded_degree=full_degree.checked_mul(trace_cap).ok_or(())?;
    let recomposed_degree=(c+1).checked_mul(n).ok_or(())?-1;
    let identity_degree=folded_degree.max(n.checked_add(recomposed_degree).ok_or(())?);
    // Native DEEP verifies quotient degree <2n. Its inverse therefore
    // only guarantees input degree <=2n, not <2n.
    let relaxed_trace_degree=n.checked_mul(2).ok_or(())?;
    let relaxed_folded_degree=full_degree.checked_mul(relaxed_trace_degree).ok_or(())?;
    let relaxed_recomposed_degree=(c+1).checked_mul(n).ok_or(())?;
    let relaxed_identity_degree=relaxed_folded_degree.max(n.checked_add(relaxed_recomposed_degree).ok_or(())?);
    let ali_ood_audit=json!({
        "native_fold_replay_matches_quotient":true,
        "actual_lookup_columns":lookups.len(),"constraint_count":count,
        "rho_root_bound":count.saturating_sub(1),
        "actual_lookup_challenges":lookup_challenges[0].iter().map(coeffs).collect::<Vec<_>>(),
        "trace_rows":n,"quotient_chunks":c,"full_symbolic_degree_multiple":full_degree,
        "folded_degree_upper":folded_degree,"recomposed_degree_upper":recomposed_degree,
        "ood_identity_degree_upper":identity_degree,
        "relaxed_deep_inverse_input_degree_upper":relaxed_trace_degree,
        "relaxed_deep_inverse_folded_degree_upper":relaxed_folded_degree,
        "relaxed_deep_inverse_recomposed_degree_upper":relaxed_recomposed_degree,
        "relaxed_deep_inverse_ood_identity_degree_upper":relaxed_identity_degree,
        "relaxed_degree_is_conditional_not_a_protocol_change":true,
        "fold_at_zeta":coeffs(&fold),"quotient_at_zeta":coeffs(&quotient),
        "full_polynomial_extraction_proved":false,"rrbr_knowledge_proved":false
    });
    // Reproduce the exact HidingFriPcs::verify_with_preprocessing
    // augmentation of each point with random-codeword values, including
    // the public preprocessing exemption.
    let random=&proof.opening_proof.0;
    if random.len()!=claims.len(){return Err(());}
    for (ci,(claim,random_claim)) in claims.iter_mut().zip(random.iter()).enumerate(){
        if claim.matrices.len()!=random_claim.len(){return Err(());}
        for (matrix,random_matrix) in claim.matrices.iter_mut().zip(random_claim.iter()){
            if matrix.points.len()!=random_matrix.len(){return Err(());}
            let expected=if preprocessed_index==Some(ci){0}else{RANDOM_CODEWORDS};
            for (point,random_point) in matrix.points.iter_mut().zip(random_matrix.iter()){
                if random_point.len()!=expected{return Err(());}
                point.values.extend(random_point);
            }
        }
    }
    let pp=params();
    let mut input_heights:Vec<usize>=claims.iter()
        .flat_map(|c|c.matrices.iter().map(|m|
            m.domain.size().ilog2() as usize+LOG_BLOWUP)).collect();
    input_heights.sort_unstable_by(|a,b|b.cmp(a));input_heights.dedup();
    if input_heights.is_empty(){return Err(());}
    let global_height=input_heights[0];
    let fri_shape=FriShape::new(&pp,&input_heights,global_height);
    let log_arities=fri_shape.log_arities.clone();
    let mut ladder=BTreeMap::<usize,usize>::new();
    let mut terms=Vec::new();
    for (ci,claim) in claims.iter().enumerate(){
        for (mi,matrix) in claim.matrices.iter().enumerate(){
            let h=matrix.domain.size().ilog2() as usize+LOG_BLOWUP;
            for (pi,point) in matrix.points.iter().enumerate(){
                let offset=ladder.entry(h).or_insert(0usize);
                let begin=*offset;
                *offset=offset.checked_add(point.values.len()).ok_or(())?;
                terms.push(json!({
                    "commitment_index":ci,"matrix_index":mi,"opening_index":pi,
                    "input_log_height":h,"domain_rows":matrix.domain.size(),
                    "point_basis":coeffs(&point.point),
                    "alpha_ladder_offset":begin,
                    "polynomial_count":point.values.len(),
                    "hiding_random_codewords":
                        if preprocessed_index==Some(ci){0}else{RANDOM_CODEWORDS},
                    "symbolic_quotient":"sum_j gamma^(offset+j)*(p_j(z)-p_j(X))/(z-X)"
                }));
            }
        }
    }
    let (gamma,betas,indices)=batch.delegate(|chal|{
        let mut pcs=PcsVerifierTranscript::<_,F,E>::new(
            chal,PcsShape::from_claims(&pp,&claims));
        pcs.claimed_openings(&claims).map_err(|_|())?;
        let gamma=pcs.batch_phase(Some(proof.opening_proof.1.batch_pow_witness))
            .map_err(|_|())?;
        let (betas,indices)=pcs.delegate(|chal|{
            let mut fri=FriVerifierTranscript::<_,F,E>::new(chal,fri_shape);
            let betas=fri.commit_rounds(
                &proof.opening_proof.1.commit_phase_commits,
                &proof.opening_proof.1.commit_pow_witnesses
            ).map_err(|_|())?;
            let indices=fri.query_phase(
                &proof.opening_proof.1.final_poly,
                Some(proof.opening_proof.1.query_pow_witness)
            ).map_err(|_|())?;
            fri.finish();
            Ok::<_,()>( (betas,indices) )
        })?;
        pcs.finish();
        Ok::<_,()>( (gamma,betas,indices) )
    })?;
    batch.finish();
    // Exact query-point/denominator map from p3-fri 0.8.0:
    // verifier::open_inputs -> (index >> (max_height-h)), reverse_bits_len,
    // x = F::GENERATOR * two_adic_generator(h)^rev, denominator = z - x.
    // These values are public challenges only, never opened wire values.
    // Use a bounded export to prevent audit CLI memory amplification.
    let total_openings:usize=claims.iter().map(|c|c.matrices.iter()
        .map(|m|m.points.len()).sum::<usize>()).sum();
    let max_denominators=200_000usize;
    if indices.len().checked_mul(total_openings).ok_or(())?>max_denominators{
        return Err(());
    }
    let mut actual_denominators=Vec::with_capacity(indices.len()*total_openings);
    for (qi,&index) in indices.iter().enumerate(){
        if index >= (1usize<<global_height){return Err(());}
        for (ci,claim) in claims.iter().enumerate(){
            for (mi,matrix) in claim.matrices.iter().enumerate(){
                let h=matrix.domain.size().ilog2() as usize+LOG_BLOWUP;
                if h==0||h>global_height||h>=usize::BITS as usize{return Err(());}
                let reduced=index>>(global_height-h);
                let reversed=reduced.reverse_bits()>>(usize::BITS as usize-h);
                let x=F::GENERATOR *
                    F::two_adic_generator(h).exp_u64(reversed as u64);
                for (pi,point) in matrix.points.iter().enumerate(){
                    let denominator=point.point-E::from(x);
                    if denominator.is_zero(){return Err(());}
                    actual_denominators.push(json!({
                        "query":qi,"query_index":index,
                        "commitment_index":ci,"matrix_index":mi,"opening_index":pi,
                        "log_height":h,"reduced_index":reduced,
                        "bit_reversed_index":reversed,
                        "query_x_canonical":x.as_canonical_u32(),
                        "z_basis":coeffs(&point.point),
                        "denominator_basis":coeffs(&denominator)
                    }));
                }
            }
        }
    }
    // Independently replay the exact DEEP combination on authenticated
    // native rows. Compare columnwise vs factorized dot products. Export
    // only counts, not witness-dependent reduced-opening values.
    let input=&proof.opening_proof.1.input_openings;
    if input.len()!=claims.len(){return Err(());}
    let mut checked=0usize;
    for (qi,&index) in indices.iter().enumerate(){
        let mut offsets=BTreeMap::<usize,usize>::new();
        let mut direct=BTreeMap::<usize,E>::new();
        let mut factored=BTreeMap::<usize,E>::new();
        for (ci,claim) in claims.iter().enumerate(){
            let rows=input[ci].opened_values.get(qi).ok_or(())?;
            if rows.len()!=claim.matrices.len(){return Err(());}
            for (mi,matrix) in claim.matrices.iter().enumerate(){
                let h=matrix.domain.size().ilog2() as usize+LOG_BLOWUP;
                let reduced=index>>(global_height-h);
                let rev=reduced.reverse_bits()>>(usize::BITS as usize-h);
                let x=E::from(F::GENERATOR*F::two_adic_generator(h).exp_u64(rev as u64));
                let row=&rows[mi];
                for point in &matrix.points{
                    if row.len()!=point.values.len()||point.point==x{return Err(());}
                    let off=offsets.entry(h).or_default();
                    let mut power=gamma.exp_u64(*off as u64);
                    let inv=(point.point-x).inverse();
                    let mut a=E::ZERO;
                    let mut b=E::ZERO;
                    for (&y,&v) in point.values.iter().zip(row.iter()){
                        *direct.entry(h).or_default()+=power*(y-E::from(v))*inv;
                        a+=power*y;b+=power*E::from(v);
                        power*=gamma;
                        checked=checked.checked_add(1).ok_or(())?;
                    }
                    *factored.entry(h).or_default()+=(a-b)*inv;
                    *off=off.checked_add(row.len()).ok_or(())?;
                }
            }
        }
        if offsets!=ladder||direct!=factored{return Err(());}
        // Replay binary FRI with native normalized subgroup coordinates
        // and the beta^2 injection at each lower input height.
        let mut idx=index;
        let mut height=global_height;
        let mut value=*direct.get(&height).ok_or(())?;
        for (round,(&beta,&arity)) in betas.iter().zip(&log_arities).enumerate(){
            if arity!=1||height==0{return Err(());}
            let siblings=proof.opening_proof.1.commit_phase_openings.get(round)
                .ok_or(())?.sibling_values.get(qi).ok_or(())?;
            if siblings.len()!=1{return Err(());}
            let (lo,hi)=if idx&1==0{(value,siblings[0])}else{(siblings[0],value)};
            idx>>=1;height-=1;
            let rev=if height==0{0}else{idx.reverse_bits()>>(usize::BITS as usize-height)};
            let s=E::from(F::two_adic_generator(height+1).exp_u64(rev as u64));
            let half=E::from(F::from_u32(2)).inverse();
            value=(lo+hi)*half+beta*(lo-hi)*half*s.inverse();
            if let Some(&injected)=direct.get(&height){value+=beta*beta*injected;}
        }
        if height!=LOG_BLOWUP||proof.opening_proof.1.final_poly.len()!=1||
            value!=proof.opening_proof.1.final_poly[0]{return Err(());}

        // Native constant-height case requires zero, not merely a
        // degree-zero polynomial. This is checked in open_inputs.
        if direct.get(&LOG_BLOWUP).is_some_and(|v|*v!=E::ZERO){return Err(());}
    }
    let max_ladder=ladder.values().copied().max().ok_or(())?;
    let deep_batch_audit=json!({
        "schema":"AEGIS_NATIVE_DEEP_BATCH_AUDIT_V1",
        "actual_polynomial_terms_by_height":ladder,
        "max_ladder":max_ladder,"gamma_root_bound":max_ladder.saturating_sub(1),
        "authenticated_query_column_terms_checked":checked,
        "columnwise_equals_factored":true,
        "native_fri_fold_replay_matches_final_constant":true,
        "native_fri_fold_equivalence_proved":false,
        "fixed_decoded_polynomials_assumed":true,
        "rrbr_knowledge_proved":false,"pq128_demonstrated":false
    });
    // Count authenticated row slots, distinct projected indices and
    // commitments directly from the accepted typed verifier schedule.
    // These are NOT counts of quantum rewinding experiments.
    let mut mmcs_rows=Vec::new();
    let mut row_slots=0usize;
    let mut distinct_rows=0usize;
    for (ci,claim) in claims.iter().enumerate(){
        let matrix_heights: Vec<_> = claim.matrices.iter()
            .map(|m| m.domain.size().ilog2() as usize + LOG_BLOWUP).collect();
        let h = *matrix_heights.iter().max().ok_or(())?;
        let unique:std::collections::BTreeSet<_>=indices.iter().map(|&q|q>>(global_height-h)).collect();
        row_slots=row_slots.checked_add(indices.len()).ok_or(())?;
        distinct_rows=distinct_rows.checked_add(unique.len()).ok_or(())?;
        mmcs_rows.push(json!({
            "kind":"pcs_input","commitment_index":ci,
            "public_preprocessed":preprocessed_index==Some(ci),
            "log_rows":h,"rows":1usize.checked_shl(h as u32).ok_or(())?,
            "matrix_count":claim.matrices.len(),
            "query_slots":indices.len(),"distinct_projected_rows":unique.len(),
            "opening_cost":mmcs_opening_cost(
                &unique, h, claim.commitment.num_roots(), &matrix_heights,
                input[ci].opening_proof.1.sibling_hashes.len(),
            )?
        }));
    }
    let mut h=global_height;
    for (i,&arity) in log_arities.iter().enumerate(){
        h=h.checked_sub(arity).ok_or(())?;
        let unique:std::collections::BTreeSet<_>=indices.iter().map(|&q|q>>(global_height-h)).collect();
        row_slots=row_slots.checked_add(indices.len()).ok_or(())?;
        distinct_rows=distinct_rows.checked_add(unique.len()).ok_or(())?;
        mmcs_rows.push(json!({
            "kind":"fri_fold","commitment_index":i,"public_preprocessed":false,
            "log_rows":h,"rows":1usize.checked_shl(h as u32).ok_or(())?,
            "matrix_count":1,"query_slots":indices.len(),"distinct_projected_rows":unique.len(),
            "opening_cost":mmcs_opening_cost(
                &unique, h, proof.opening_proof.1.commit_phase_commits.get(i).ok_or(())?.num_roots(), &[h],
                proof.opening_proof.1.commit_phase_openings.get(i).ok_or(())?.opening_proof.1.sibling_hashes.len(),
            )?
        }));
    }
    if proof.opening_proof.1.input_openings.len()!=claims.len()||
        proof.opening_proof.1.commit_phase_openings.len()!=log_arities.len() {return Err(());}
    let mmcs_cpb_inventory=json!({
        "schema":"AEGIS_NATIVE_MMCS_CPB_INVENTORY_V2",
        "input_commitments":claims.len(),"fri_commitments":log_arities.len(),
        "multiproof_batches":mmcs_rows.len(),"authenticated_row_slots":row_slots,
        "distinct_projected_rows":distinct_rows,"commitments":mmcs_rows,
        "actual_quantum_cpb_invocations":null,
        "rbr_knowledge_soundness_proved":false,"pq128_demonstrated":false
    });
    let events=challenger.events();
    let export=json!({
        "schema":"AEGIS_VERIFIER_TYPED_TRANSCRIPT_REPLAY_V1",
        "ali_ood_audit":ali_ood_audit,
        "deep_batch_audit":deep_batch_audit,
        "mmcs_cpb_inventory":mmcs_cpb_inventory,
        "replay_driver":"p3_batch_stark::BatchVerifierTranscript + p3_fri::PcsVerifierTranscript + p3_fri::VerifierTranscript",
        "rho_basis":coeffs(&rho),
        "zeta_basis":coeffs(&zeta),
        "pcs_batch_gamma_basis":coeffs(&gamma),
        "fri_fold_beta_bases":betas.iter().map(coeffs).collect::<Vec<_>>(),
        "fri_query_indices":indices,
        "fri_input_log_heights":input_heights,
        "fri_derived_log_arities":log_arities,
        "fri_index_bits":global_height,
        "preprocessed_commitment_index":preprocessed_index,
        "quotient_chunk_domain_counts":quotient_domains.iter().map(Vec::len).collect::<Vec<_>>(),
        "batch_polynomial_terms":terms,
        "batch_ladder_lengths_by_height":ladder,
        "actual_pcs_query_denominator_evaluations":actual_denominators,
        "pcs_denominator_computation":"p3-fri 0.8.0 verifier::open_inputs, independently recomputed from typed domains and queries",
        "denominator_evaluations_exported":true,
        "denominator_evaluations_came_from_upstream_verifier_hook":false,
        "hiding_random_codewords_per_private_point":RANDOM_CODEWORDS,
        "native_transcript_bytes_and_samples_consistent":false,
        "pcs_quantum_oracle_extraction_proved":false,
        "pq128_demonstrated":false
    });
    Ok((export,events))
}
