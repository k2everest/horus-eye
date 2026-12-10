//! Isolated native indexed-hasher experiment. Not wired into PCS/FRI.
//! The verifier, not the proof or mutable call counter, must select the slot.
use p3_symmetric::{CryptographicHasher,SerializingHasher,CompressionFunctionFromHasher};
use p3_merkle_tree::MerkleTreeHidingMmcs;
use rand::{rngs::StdRng,SeedableRng};
use sha2::{Digest,Sha512};
use crate::{F,SALT_ELEMS};

#[derive(Clone,Copy,Debug,PartialEq,Eq)]
enum Slot { Main, PublicPreprocessed, Permutation, Quotient, Randomization, Fri(u32) }
impl Slot {
    fn index(self)->u32{match self{
        Self::Main=>0,Self::PublicPreprocessed=>1,Self::Permutation=>2,
        Self::Quotient=>3,Self::Randomization=>4,
        Self::Fri(n)=>{assert!(n<24);5+n}
    }}
}
#[derive(Clone,Copy,Debug)]
struct IndexedWords { slot:Slot, node:bool }
impl IndexedWords{
    fn init(&self)->Sha512{
        let mut h=Sha512::new();
        h.update(b"AEGIS_V5_INDEXED_MMCS_SHA512_V1\0");
        h.update(self.slot.index().to_be_bytes());
        h.update([u8::from(self.node)]);
        h
    }
    fn finish(h:Sha512)->[u64;8]{
        let d:[u8;64]=h.finalize().into();
        std::array::from_fn(|i|u64::from_le_bytes(d[i*8..i*8+8].try_into().unwrap()))
    }
}
impl CryptographicHasher<u64,[u64;8]> for IndexedWords{
    fn hash_iter<I:IntoIterator<Item=u64>>(&self,input:I)->[u64;8]{
        let mut h=self.init();
        for w in input{h.update(w.to_le_bytes());}
        Self::finish(h)
    }
    fn hash_iter_slices<'a,I:IntoIterator<Item=&'a [u64]>>(&self,input:I)->[u64;8]{
        let mut h=self.init();
        for words in input{for w in words{h.update(w.to_le_bytes());}}
        Self::finish(h)
    }
}
type IndexedMmcs=MerkleTreeHidingMmcs<F,u64,SerializingHasher<IndexedWords>,
    CompressionFunctionFromHasher<IndexedWords,2,8>,StdRng,2,8,SALT_ELEMS>;
fn test_mmcs(slot:Slot)->IndexedMmcs{
    // Identical test-only salts across slots isolate the effect of domains.
    // Never use this deterministic RNG for private production commitments.
    IndexedMmcs::new(SerializingHasher::new(IndexedWords{slot,node:false}),
        CompressionFunctionFromHasher::new(IndexedWords{slot,node:true}),
        3,StdRng::seed_from_u64(42))
}
#[test]
fn native_mmcs_slots_have_distinct_domains_and_reject_cross_openings(){
    use p3_commit::{Mmcs,BatchOpeningRef};
    use p3_field::PrimeCharacteristicRing;
    use p3_matrix::{Dimensions,dense::RowMajorMatrix};
    let slots=[Slot::Main,Slot::PublicPreprocessed,Slot::Permutation,Slot::Quotient,
        Slot::Randomization,Slot::Fri(0),Slot::Fri(1),Slot::Fri(23)];
    let mut seen=std::collections::BTreeSet::new();
    let dimensions=[Dimensions{width:2,height:16},Dimensions{width:3,height:8}];
    for &slot in &slots{
        for node in [false,true]{
            let h=IndexedWords{slot,node};
            assert!(seen.insert(h.hash_iter([1u64,2,3])));
            assert_eq!(h.hash_iter([1u64,2,3]),h.hash_iter_slices([&[1u64,2][..],&[3u64][..]]));
        }
        let mmcs=test_mmcs(slot);
        let tall=RowMajorMatrix::new((0..32).map(|i|F::from_u32(i+1)).collect::<Vec<_>>(),2);
        let short=RowMajorMatrix::new((0..24).map(|i|F::from_u32(i+200)).collect::<Vec<_>>(),3);
        let (root,data)=mmcs.commit(vec![tall,short]);
        let (opened,proof)=mmcs.open_batch(5,&data).unpack();
        assert!(mmcs.verify_batch(&root,&dimensions,5,BatchOpeningRef::new(&opened,&proof)).is_ok());
        for &other in &slots{
            if other==slot{continue;}
            assert!(test_mmcs(other).verify_batch(&root,&dimensions,5,
                BatchOpeningRef::new(&opened,&proof)).is_err(),"cross-slot proof");
        }
    }
}
