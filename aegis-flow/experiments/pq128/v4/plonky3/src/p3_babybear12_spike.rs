//! Certified degree-12 alternative, compiled only in isolated test builds.
//! It shares the experimental BabyBear-prime base with the E16 spike and
//! requires temporary generic Monty31 multiplication and matrix packing patches.
//! No runtime suite, financial authorization, ZK or PQ128 qualification.
use p3_field::{extension::BinomialExtensionField,PrimeCharacteristicRing,
    Field,TwoAdicField,PrimeField32};
use p3_monty_31::BinomialExtensionData;
use crate::p3_babybear16_spike::{SpikeBase,BabyBear16SpikeParameters};

pub(crate) type E12=BinomialExtensionField<SpikeBase,12>;
// Every constant below has a public, deterministically verified certificate
// in qrom-research/babybear12-field-certificate.json. In particular, 3+t is
// primitive for the FULL multiplicative group, not only its 2-adic subgroup.
impl BinomialExtensionData<12> for BabyBear16SpikeParameters{
    const W:SpikeBase=SpikeBase::new(31);
    const DTH_ROOT:SpikeBase=SpikeBase::new(782862608);
    const EXT_GENERATOR:[SpikeBase;12]=SpikeBase::new_array([
        3,1,0,0,0,0,0,0,0,0,0,0,
    ]);
    const EXT_TWO_ADICITY:usize=29;
    type ArrayLike=[[SpikeBase;12];2];
    const TWO_ADIC_EXTENSION_GENERATORS:Self::ArrayLike=SpikeBase::new_2d_array([
        [0,0,0,0,0,0,1340157138,0,0,0,0,0],
        [0,0,0,0,0,0,0,0,0,29791,0,0],
    ]);
}

#[cfg(test)]
mod tests{
    use super::*;
    use p3_field::BasedVectorSpace;
    const P:u128=2_013_265_921;
    const GROUP_ORDER:[u64;6]=[
        9259400858032930816,16574073558788472846,14796352833372435479,
        9115367775759997942,797060375895467237,2075941418623575,
    ];
    const FACTORS:[u64;18]=[
        2,3,5,7,13,31,97,1171,7459,12241,103237,345769,32472031,
        4255128421,14532807769,1706804017873,3939008426310247,265669909633273909,
    ];
    fn field(a:[u32;12])->E12{E12::new(a.map(SpikeBase::new))}
    fn coords(a:E12)->[u32;12]{
        let basis=<E12 as BasedVectorSpace<SpikeBase>>::as_basis_coefficients_slice(&a);
        core::array::from_fn(|i|basis[i].as_canonical_u32())
    }
    // Independent integer schoolbook arithmetic. u128 prevents overflow in
    // unreduced coefficient sums and the subsequent x^12 ->31 reduction.
    fn reference_mul(a:[u32;12],b:[u32;12])->[u32;12]{
        let mut out=[0u128;23];
        for i in 0..12{for j in 0..12{out[i+j]+=u128::from(a[i])*u128::from(b[j]);}}
        for i in (12..23).rev(){out[i-12]+=31*out[i];}
        core::array::from_fn(|i|(out[i]%P) as u32)
    }
    fn exponent_divided_by(q:u64)->[u64;6]{
        let mut out=[0u64;6];let mut carry=0u128;
        for i in (0..6).rev(){
            let value=(carry<<64)|u128::from(GROUP_ORDER[i]);
            out[i]=(value/u128::from(q)) as u64;carry=value%u128::from(q);
        }
        assert_eq!(carry,0);out
    }
    fn native_pow(mut a:E12,exponent:[u64;6])->E12{
        let mut result=E12::ONE;
        for limb in exponent{for bit in 0..64{
            if (limb>>bit)&1==1{result*=a;}
            a=a.square();
        }}result
    }

    #[test]
    #[ignore="requires isolated generic Monty31 patch; research field only"]
    fn native_degree12_matches_independent_integer_arithmetic_and_certified_full_generator(){
        let mut t=[0u32;12];t[1]=1;
        assert_eq!(field(t).exp_u64(12),E12::from_u32(31));
        for seed in 1u64..=96{
            let a=core::array::from_fn(|i|((seed*(i as u64+37)*1234567+11*i as u64)%P as u64) as u32);
            let b=core::array::from_fn(|i|((seed*(i as u64+7)*7654321+19*i as u64)%P as u64) as u32);
            let x=field(a);let y=field(b);
            assert_eq!(coords(x*y),reference_mul(a,b));
            assert_eq!(coords(x.square()),reference_mul(a,a));
            assert_eq!(x*x.try_inverse().unwrap(),E12::ONE);
        }
        assert_eq!(E12::ZERO.try_inverse(),None);
        let g=E12::GENERATOR;
        assert_eq!(coords(g),[3,1,0,0,0,0,0,0,0,0,0,0]);
        assert_eq!(native_pow(g,GROUP_ORDER),E12::ONE);
        for q in FACTORS{assert_ne!(native_pow(g,exponent_divided_by(q)),E12::ONE);}
    }

    #[test]
    #[ignore="requires isolated generic Monty31 patch; research field only"]
    fn native_degree12_has_certified_two_adic_generators(){
        assert_eq!(<E12 as TwoAdicField>::TWO_ADICITY,29);
        for bits in 1..=29 {
            let root=<E12 as TwoAdicField>::two_adic_generator(bits);
            assert_eq!(root.exp_u64(1u64<<bits),E12::ONE);
            assert_ne!(root.exp_u64(1u64<<(bits-1)),E12::ONE);
            assert_eq!(root.square(),E12::two_adic_generator(bits-1));
        }
    }

    #[test]
    #[ignore="requires isolated high-dimension matrix patch; all 12 coordinates are checked"]
    fn native_degree12_matrix_dot_product_matches_independent_integer_reference(){
        use p3_field::{ExtensionField,PackedFieldExtension,PackedValue};
        use p3_matrix::{Matrix,dense::RowMajorMatrix};
        #[cfg(feature = "parallel-sha512-research")]
        use p3_maybe_rayon::prelude::*;
        type PackedBase=<SpikeBase as Field>::Packing;
        type PackedExtension=<E12 as ExtensionField<SpikeBase>>::ExtensionPacking;
        let lanes=PackedBase::WIDTH;
        assert_eq!(<PackedExtension as BasedVectorSpace<PackedBase>>::DIMENSION,12);
        // Cross SIMD boundaries, including incomplete final packs. The vector
        // deliberately has nonzero padding AND an extra pack: neither belongs
        // to the matrix product and both must be ignored by the matrix API.
        for width in [1,lanes,lanes+1,2*lanes+3,3*lanes]{
            let height=5;
            let values:Vec<u32>=(0..height*width).map(|i|
                (P-1-((i as u128+1)*104729)%P) as u32).collect();
            let matrix=RowMajorMatrix::new(values.iter().copied().map(SpikeBase::new).collect(),width);
            let packed_len=width.div_ceil(lanes);
            let weights:Vec<[u32;12]>=(0..(packed_len+1)*lanes).map(|column|
                core::array::from_fn(|coordinate|
                    (P-1-((column as u128+7)*(coordinate as u128+13)*65537)%P) as u32)
            ).collect();
            let packed_weights:Vec<PackedExtension>=(0..packed_len+1).map(|pack|
                PackedExtension::from_ext_fn(|lane|field(weights[pack*lanes+lane]))
            ).collect();
            let actual:Vec<E12>=matrix.rowwise_packed_dot_product::<E12>(&packed_weights).collect();
            assert_eq!(actual.len(),height);
            for (row,result) in actual.iter().enumerate(){
                // This oracle uses only integer modular dot products, not
                // extension multiplication or the implementation's packing.
                let expected:[u32;12]=core::array::from_fn(|coordinate|{
                    let mut sum=0u128;
                    for column in 0..width{
                        sum=(sum+u128::from(values[row*width+column])
                            *u128::from(weights[column][coordinate]))%P;
                    }
                    sum as u32
                });
                assert_eq!(coords(*result),expected,"width {width}, row {row}");
            }
        }
    }

    use p3_challenger::{HashChallenger,SerializingChallenger32};
    use p3_commit::ExtensionMmcs;
    use p3_dft::Radix2Bowers;
    use p3_fri::{FriParameters,HidingFriPcs};
    use p3_merkle_tree::MerkleTreeHidingMmcs;
    use p3_uni_stark::{StarkConfig,StarkGenericConfig};
    use rand::rngs::StdRng;
    type MM=MerkleTreeHidingMmcs<SpikeBase,u64,crate::FH,crate::Compress,StdRng,2,8,16>;
    type FMM=ExtensionMmcs<SpikeBase,E12,MM>;
    type CH=SerializingChallenger32<SpikeBase,HashChallenger<u8,crate::Sha512Hash,64>>;
    type PCS=HidingFriPcs<SpikeBase,Radix2Bowers,MM,FMM,StdRng>;
    type Config12=StarkConfig<PCS,E12,CH>;
    fn config12(public_digest:Option<&[u8;64]>)->Config12{
        let leaf=crate::Sha512Words(b"AEGIS_E12_LEAF_RESEARCH_V1\0");
        let node=crate::Sha512Words(b"AEGIS_E12_NODE_RESEARCH_V1\0");
        let mmcs=MM::new(crate::FH::new(leaf),crate::Compress::new(node),3,
            crate::pcs_rng(public_digest,b"E12_TEST_PREP_MMCS"));
        let fri=FriParameters{log_blowup:3,log_final_poly_len:0,max_log_arity:1,
            num_queries:512,batch_proof_of_work_bits:0,commit_proof_of_work_bits:0,
            query_proof_of_work_bits:0,mmcs:FMM::new(mmcs.clone())};
        let pcs=PCS::new(Radix2Bowers::default(),mmcs,fri,12,
            crate::pcs_rng(public_digest,b"E12_TEST_PREP_PCS"));
        let challenger=CH::new(HashChallenger::new(b"AEGIS_E12_STARK_RESEARCH_V1".to_vec(),
            crate::Sha512Hash(b"AEGIS_E12_TRANSCRIPT_RESEARCH_V1\0")));
        Config12::new(pcs,challenger)
    }
    #[test]
    #[ignore="isolated generic Monty31 patch; legitimate PCS round trip only"]
    fn native_hiding_pcs_degree12_commit_open_verify(){
        use p3_challenger::CanObserve;
        use p3_commit::{Pcs,OpeningRequest,CommitmentOpening,MatrixOpening,PointOpening};
        use p3_matrix::dense::RowMajorMatrix;
        let config=config12(None);let pcs=config.pcs();
        let domain=Pcs::<E12,CH>::natural_domain_for_degree(pcs,8192);
        let trace=RowMajorMatrix::new((0..4096*2)
            .map(|i|SpikeBase::new((i as u32*37+11)%0x78000001)).collect::<Vec<_>>(),2);
        let (commitment,data)=Pcs::<E12,CH>::commit(pcs,[(domain,trace)]).unwrap();
        let mut point=[0u32;12];point[0]=73;point[1]=5;let z=field(point);
        let mut prover=config.initialise_challenger();prover.observe(commitment.clone());
        let (values,proof)=Pcs::<E12,CH>::open(pcs,
            vec![OpeningRequest{prover_data:&data,points:vec![vec![z]]}],&mut prover).unwrap();
        assert_eq!(values[0][0][0].len(),2);
        assert_eq!(proof.1.commit_phase_commits.len(),13);
        assert_eq!(proof.1.commit_phase_openings.len(),13);assert_eq!(proof.1.final_poly.len(),1);
        let claim=CommitmentOpening{commitment:commitment.clone(),matrices:vec![MatrixOpening{
            domain,points:vec![PointOpening{point:z,values:values[0][0][0].clone()}]}]};
        let mut verifier=config.initialise_challenger();verifier.observe(commitment);
        Pcs::<E12,CH>::verify(pcs,vec![claim],&proof,&mut verifier).unwrap();
    }

    #[test]
    #[ignore="isolated generic Monty31 patch; actual WiredAir engine on a small public circuit"]
    fn native_wired_air_degree12_proves_and_independently_verifies(){
        use crate::wired_r1cs::{Gate,PublicProgram,WiredAir};
        use p3_batch_stark::{ProverData,StarkInstance,prove_batch,verify_batch};
        use p3_matrix::dense::RowMajorMatrix;
        let program=PublicProgram::from_gates(vec![
            Gate{op:1,a:2,b:3,z:4},Gate{op:2,a:4,b:0,z:5},
            Gate{op:4,a:5,b:1,z:0},
        ],6).unwrap();
        let air=WiredAir::new(program);
        let original=air.trace(&[0,1,1,1,1,1]).unwrap();
        let trace=RowMajorMatrix::new(original.values.iter()
            .map(|x|SpikeBase::from_u32(x.as_canonical_u32())).collect(),original.width);
        let public:Vec<SpikeBase>=air.public_values().iter()
            .map(|x|SpikeBase::from_u32(x.as_canonical_u32())).collect();
        // This program is fixed public test data. Deterministic RNG is used
        // ONLY to rebuild its public preprocessing; private phases use SysRng.
        let program_digest=crate::p3_babybear16_spike::program_digest(&air);
        let private_config=config12(None);
        let preprocessing=config12(Some(&program_digest));
        let instances=[StarkInstance::<Config12,_>{air:&air,trace:&trace,public_values:public.clone()}];
        let data=ProverData::from_instances(&preprocessing,&instances).unwrap();
        let proof=prove_batch(&private_config,&instances,&data).unwrap();
        let independently_built=ProverData::<Config12>::from_airs_and_degrees(
            &config12(Some(&program_digest)),&[air.clone()],&proof.degree_bits).unwrap();
        assert_eq!(proof.degree_bits,vec![13]);
        assert_eq!(proof.opening_proof.1.commit_phase_commits.len(),13);
        assert_eq!(proof.opening_proof.1.final_poly.len(),1);
        verify_batch(&private_config,&[air],&proof,&[public],&independently_built.common).unwrap();
    }
}
