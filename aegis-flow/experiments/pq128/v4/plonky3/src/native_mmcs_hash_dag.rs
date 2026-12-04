//! Synthetic native-MMCS hash transcript experiment. Never linked in release.
use super::{F,Sha512Words,Mmcs,FH,Compress,SALT_ELEMS};
use p3_commit::{Mmcs as MmcsTrait,BatchOpeningRef};
use p3_field::{PrimeCharacteristicRing,RawDataSerializable};
use p3_matrix::{Dimensions,dense::RowMajorMatrix};
use p3_merkle_tree::MerkleTreeHidingMmcs;
use p3_symmetric::{CryptographicHasher,SerializingHasher,CompressionFunctionFromHasher};
use rand::{SeedableRng,rngs::StdRng};
use sha2::{Digest,Sha512};
use std::sync::{Arc,Mutex};

const LEAF:&[u8]=b"AEGIS_V4_P3_LEAF_SHA512_V2\0";
const NODE:&[u8]=b"AEGIS_V4_P3_NODE_SHA512_V2\0";
type D=[u64;8];
#[derive(Clone,Debug)]
struct Event { domain:&'static [u8], words:Vec<u64>, digest:D }
#[derive(Clone)]
struct Observer { domain:&'static [u8], events:Arc<Mutex<Vec<Event>>> }
impl CryptographicHasher<u64,D> for Observer {
    fn hash_iter<I:IntoIterator<Item=u64>>(&self,input:I)->D {
        let words:Vec<_>=input.into_iter().collect();
        // Preserve the actual Aegis hash, not a replacement cryptographic primitive.
        let digest=Sha512Words(self.domain).hash_iter(words.iter().copied());
        self.events.lock().unwrap().push(Event{domain:self.domain,words,digest});
        digest
    }
    fn hash_iter_slices<'a,I:IntoIterator<Item=&'a [u64]>>(&self,input:I)->D {
        self.hash_iter(input.into_iter().flat_map(|s|s.iter().copied()))
    }
}
type Audited=MerkleTreeHidingMmcs<F,u64,SerializingHasher<Observer>,
    CompressionFunctionFromHasher<Observer,2,8>,StdRng,2,8,SALT_ELEMS>;

fn independent_digest(event:&Event)->D {
    let mut h=Sha512::new();
    h.update(event.domain);
    let bytes:Vec<u8>=event.words.iter().flat_map(|w|w.to_le_bytes()).collect();
    h.update(bytes);
    let d:[u8;64]=h.finalize().into();
    std::array::from_fn(|i|u64::from_le_bytes(d[8*i..8*i+8].try_into().unwrap()))
}

// Reverse dependency walk through concrete hash invocations. A leaf is
// identified by its complete fixed-shape serialized input, not by a digest
// alone. This is a classical graph check, NOT a quantum extractor.
fn reaches_cap(events:&[Event],start:usize,cap:D)->bool {
    let mut frontier=vec![events[start].digest];
    for event in &events[start+1..] {
        if event.domain==NODE && event.words.len()==16 &&
            event.words.chunks_exact(8).any(|chunk|frontier.iter().any(|d|chunk==d.as_slice())) {
            frontier.push(event.digest);
        }
    }
    frontier.contains(&cap)
}

#[test]
fn native_mmcs_fixed_shape_hash_dag_and_shared_positions(){
    let events=Arc::new(Mutex::new(Vec::new()));
    let audited=Audited::new(
        SerializingHasher::new(Observer{domain:LEAF,events:events.clone()}),
        CompressionFunctionFromHasher::new(Observer{domain:NODE,events:events.clone()}),
        3,StdRng::seed_from_u64(1701));
    let plain=Mmcs::new(FH::new(Sha512Words(LEAF)),Compress::new(Sha512Words(NODE)),
        3,StdRng::seed_from_u64(1701));
    let dimensions=[Dimensions{width:2,height:64},Dimensions{width:3,height:64},
        Dimensions{width:1,height:32},Dimensions{width:5,height:16}];
    let matrices:Vec<_>=dimensions.iter().enumerate().map(|(i,d)|
        RowMajorMatrix::new((0..d.width*d.height).map(|j|
            F::from_u32((1+i*1000+j) as u32)).collect::<Vec<_>>(),d.width)).collect();
    let (cap,data)=audited.commit(matrices.clone());
    let (plain_cap,plain_data)=plain.commit(matrices);
    assert_eq!(cap,plain_cap,"instrumented hash must preserve native commitment");
    let mut previous:Option<Vec<Vec<F>>>=None;
    for index in 0..64 {
        let (rows,proof)=audited.open_batch(index,&data).unpack();
        let (plain_rows,plain_proof)=plain.open_batch(index,&plain_data).unpack();
        assert_eq!(rows,plain_rows);
        assert_eq!(proof,plain_proof);
        assert!(plain.verify_batch(&plain_cap,&dimensions,index,
            BatchOpeningRef::new(&plain_rows,&plain_proof)).is_ok());
        events.lock().unwrap().clear();
        assert!(audited.verify_batch(&cap,&dimensions,index,
            BatchOpeningRef::new(&rows,&proof)).is_ok());
        let log=events.lock().unwrap().clone();
        assert!(!log.is_empty());
        assert!(log.iter().all(|e|e.digest==independent_digest(e)));
        assert!(log.iter().all(|e|e.domain==LEAF ||
            (e.domain==NODE && e.words.len()==16)));
        let cap_digest=cap[index>>3];
        for group in [&[0usize,1][..],&[2][..],&[3][..]]{
            let mut salted=Vec::new();
            for &i in group {
                assert_eq!(rows[i].len(),dimensions[i].width);
                assert_eq!(proof.0[i].len(),SALT_ELEMS);
                salted.extend(rows[i].iter().copied());
                salted.extend(proof.0[i].iter().copied());
            }
            let words:Vec<_>=F::into_u64_stream(salted).into_iter().collect();
            let matches:Vec<_>=log.iter().enumerate().filter(|(_,e)|
                e.domain==LEAF && e.words==words).map(|(i,_)|i).collect();
            assert_eq!(matches.len(),1,"exact salted leaf group at index {index}");
            assert!(reaches_cap(&log,matches[0],cap_digest),"leaf must reach selected cap");
        }
        // Distinct global indices can open the same coordinate of a short
        // matrix. Verify equality of the projected row, not of full queries.
        if index%4!=0 { assert_eq!(previous.as_ref().unwrap()[3],rows[3]); }
        if index%2!=0 { assert_eq!(previous.as_ref().unwrap()[2],rows[2]); }
        previous=Some(rows);
    }
}
