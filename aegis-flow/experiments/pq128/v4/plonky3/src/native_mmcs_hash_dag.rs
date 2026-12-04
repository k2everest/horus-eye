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

#[test]
fn native_postcard_pruned_multiproof_to_selector_fixture(){
    use p3_merkle_tree::MerkleTreeMmcs;
    use serde::{Serialize,de::DeserializeOwned};
    fn roundtrip<T:Serialize+DeserializeOwned>(x:&T)->T{
        let bytes=postcard::to_allocvec(x).unwrap();
        let decoded:T=postcard::from_bytes(&bytes).unwrap();
        assert_eq!(bytes,postcard::to_allocvec(&decoded).unwrap());
        decoded
    }
    let events=Arc::new(Mutex::new(Vec::new()));
    let audited=Audited::new(
        SerializingHasher::new(Observer{domain:LEAF,events:events.clone()}),
        CompressionFunctionFromHasher::new(Observer{domain:NODE,events:events.clone()}),
        3,StdRng::seed_from_u64(1702));
    let dims=[Dimensions{width:2,height:64},Dimensions{width:3,height:32},
        Dimensions{width:1,height:16}];
    let matrices:Vec<_>=dims.iter().enumerate().map(|(i,d)|
        RowMajorMatrix::new((0..d.width*d.height).map(|j|
            F::from_u32((1+i*1000+j) as u32)).collect::<Vec<_>>(),d.width)).collect();
    let (cap,data)=audited.commit(matrices);
    let indices=[11usize,8,23,11,63];
    let (rows,proof)=audited.open_multi_batch(&indices,&data);
    // Serialize the exact upstream MultiProof and its accompanying rows;
    // no invented binary format. Indices and dimensions remain verifier-owned.
    let wire=postcard::to_allocvec(&(&rows,&proof)).unwrap();
    let (decoded_rows,decoded_proof)=roundtrip(&(rows,proof));
    assert!(audited.verify_multi_batch(&cap,&dims,&indices,&decoded_rows,&decoded_proof).is_ok());
    let (salts,pruned)=&decoded_proof;
    let salted_dims:Vec<_>=dims.iter().map(|d|Dimensions{width:d.width+SALT_ELEMS,height:d.height}).collect();
    let salted:Vec<Vec<Vec<F>>>=decoded_rows.iter().zip(salts).map(|(batch,s)|
        batch.iter().zip(s).map(|(r,t)|r.iter().chain(t).copied().collect()).collect()).collect();
    let inner=MerkleTreeMmcs::<F,u64,FH,Compress,2,8>::new(
        FH::new(Sha512Words(LEAF)),Compress::new(Sha512Words(NODE)),3);
    let paths=inner.restore_and_recompute_paths(&salted_dims,&indices,&salted,pruned).unwrap();
    let mut fixture=Vec::new();
    for (i,path) in paths.iter().enumerate(){
        assert_eq!(path.leaf_index,indices[i]);
        let proof=(salts[i].clone(),path.siblings.clone());
        events.lock().unwrap().clear();
        assert!(audited.verify_batch(&cap,&dims,indices[i],
            BatchOpeningRef::new(&decoded_rows[i],&proof)).is_ok());
        let log=events.lock().unwrap().clone();
        assert!(log.iter().all(|e|e.digest==independent_digest(e)));
        let entries:Vec<_>=log.iter().map(|e|{
            let mut bytes=e.domain.to_vec();
            bytes.extend(e.words.iter().flat_map(|w|w.to_le_bytes()));
            let digest:Vec<u8>=e.digest.iter().flat_map(|w|w.to_le_bytes()).collect();
            serde_json::json!({"message":hex::encode(bytes),"digest":hex::encode(digest)})
        }).collect();
        // Target matrix is the 16-row matrix, with a fixed one-element row.
        let answer:Vec<u8>=F::into_u64_stream(decoded_rows[i][2].iter().copied())
            .into_iter().flat_map(|w|w.to_le_bytes()).collect();
        let siblings:Vec<_>=path.siblings.iter().map(|d|hex::encode(
            d.iter().flat_map(|w|w.to_le_bytes()).collect::<Vec<u8>>())).collect();
        fixture.push(serde_json::json!({"query":indices[i],"answer":hex::encode(answer),"hashes":entries,"siblings":siblings}));
    }
    let mut bad=decoded_proof.clone();
    bad.1.sibling_hashes[0][0]^=1;
    assert!(audited.verify_multi_batch(&cap,&dims,&indices,&decoded_rows,&bad).is_err());
    // Synthetic data only; no real wallet witness or private trace exported.
    if let Ok(path)=std::env::var("AEGIS_SYNTHETIC_MMCS_FIXTURE"){
        std::fs::write(path,serde_json::to_vec(&serde_json::json!({
            "schema":"AEGIS_SYNTHETIC_NATIVE_MMCS_V1",
            "postcard_bytes":hex::encode(wire),"queries":fixture,
            "pruned_siblings":pruned.sibling_hashes.iter().map(|d|hex::encode(d.iter().flat_map(|w|w.to_le_bytes()).collect::<Vec<u8>>())).collect::<Vec<_>>(),
            "quantum_cpb_proved":false,"pq128_demonstrated":false
        })).unwrap()).unwrap();
    }
}

#[test]
fn native_small_postcard_byte_cap_fixture(){
    use p3_field::PrimeField32;
    let mmcs=Mmcs::new(FH::new(Sha512Words(LEAF)),Compress::new(Sha512Words(NODE)),
        1,StdRng::seed_from_u64(1703));
    let dims=[Dimensions{width:1,height:4},Dimensions{width:2,height:2}];
    let matrices:Vec<_>=dims.iter().enumerate().map(|(i,d)|
        RowMajorMatrix::new((0..d.width*d.height).map(|j|
            F::from_u32((1+i*100+j) as u32)).collect::<Vec<_>>(),d.width)).collect();
    let (cap,data)=mmcs.commit(matrices);
    let indices=[0usize,2];
    let (rows,proof)=mmcs.open_multi_batch(&indices,&data);
    assert!(mmcs.verify_multi_batch(&cap,&dims,&indices,&rows,&proof).is_ok());
    let wire=postcard::to_allocvec(&(&rows,&proof)).unwrap();
    // Binary Postcard and RawDataSerializable use the SAME unique
    // Montgomery representation, which differs from canonical for 1.
    let one=F::ONE;
    assert_ne!(one.to_unique_u32(),one.as_canonical_u32());
    assert_eq!(postcard::to_allocvec(&one).unwrap(),one.to_unique_u32().to_le_bytes());
    assert_eq!(F::into_u64_stream([one]).into_iter().next().unwrap(),one.to_unique_u32() as u64);
    let roots:Vec<_>=(0..2).map(|i|hex::encode(cap[i].iter().flat_map(|w|w.to_le_bytes()).collect::<Vec<u8>>())).collect();
    let other_indices=[0usize,1];
    let (other_rows,other_proof)=mmcs.open_multi_batch(&other_indices,&data);
    assert!(mmcs.verify_multi_batch(&cap,&dims,&other_indices,&other_rows,&other_proof).is_ok());
    let other_wire=postcard::to_allocvec(&(&other_rows,&other_proof)).unwrap();
    assert_ne!(proof.1.sibling_hashes.len(),other_proof.1.sibling_hashes.len());
    if let Ok(path)=std::env::var("AEGIS_SYNTHETIC_BYTE_CAP_FIXTURE"){
        std::fs::write(path,serde_json::to_vec(&serde_json::json!({
            "schema":"AEGIS_NATIVE_SMALL_BYTE_CAP_V1","wire":hex::encode(wire),
            "indices":indices,"roots":roots,"widths":[1,2],"heights":[2,1],
            "log_tall":2,"cap_height":1,"sibling_count":proof.1.sibling_hashes.len(),
            "other_wire":hex::encode(other_wire),"other_indices":other_indices,
            "other_sibling_count":other_proof.1.sibling_hashes.len(),
            "pq128_demonstrated":false
        })).unwrap()).unwrap();
    }
}
