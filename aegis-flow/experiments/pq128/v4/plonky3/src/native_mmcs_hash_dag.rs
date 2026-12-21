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
#[derive(Clone,Debug,PartialEq,Eq)]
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
    let events = Arc::new(Mutex::new(Vec::new()));
    let mmcs = Audited::new(
        SerializingHasher::new(Observer { domain: LEAF, events: events.clone() }),
        CompressionFunctionFromHasher::new(Observer { domain: NODE, events: events.clone() }),
        1, StdRng::seed_from_u64(1703),
    );
    let verifier = Mmcs::new(FH::new(Sha512Words(LEAF)), Compress::new(Sha512Words(NODE)),
        1, StdRng::seed_from_u64(1704));
    let dims=[Dimensions{width:1,height:4},Dimensions{width:2,height:2}];
    let matrices:Vec<_>=dims.iter().enumerate().map(|(i,d)|
        RowMajorMatrix::new((0..d.width*d.height).map(|j|
            F::from_u32((1+i*100+j) as u32)).collect::<Vec<_>>(),d.width)).collect();
    let (cap,data)=mmcs.commit(matrices);
    // Freeze the synthetic commitment table before any opening. For this
    // geometry the first two records in row 0 are the top injection node
    // and its salted short group. Export just these expected preimages.
    let at_issue = events.lock().unwrap().clone();
    assert!(at_issue.iter().all(|e| e.digest == independent_digest(e)));
    let req = ExtractRequest { cap: vec![cap[0],cap[1]], dims: &dims };
    let saved = native_multi_extract(&at_issue, std::slice::from_ref(&req)).unwrap();
    let original = &saved[0].rows[&0].records;
    let (node, leaf) = (&original[0], &original[1]);
    assert_eq!((node.domain, node.digest), (NODE, cap[0]));
    assert_eq!(leaf.domain, LEAF);
    assert_eq!(&node.words[8..], &leaf.digest[..]);
    let encode = |e: &Event| hex::encode(e.words.iter()
        .flat_map(|w| w.to_le_bytes()).collect::<Vec<_>>());
    assert_eq!(2 * leaf.words.len(), dims[1].width + SALT_ELEMS);

    let mut openings = Vec::new();
    for i in 0..4 {
        for j in 0..4 {
            let pair = [i, j];
            let (answer, pf) = mmcs.open_multi_batch(&pair, &data);
            verifier.verify_multi_batch(&cap, &dims, &pair, &answer, &pf).unwrap();
            native_check_committed_snapshot(&saved[0], &at_issue, &req, &pair, &answer, &pf).unwrap();
            openings.push(serde_json::json!({
                "indices": pair, "wire": hex::encode(postcard::to_allocvec(&(&answer, &pf)).unwrap())
            }));
        }
    }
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
            "schema":"AEGIS_NATIVE_SMALL_BYTE_CAP_V2","wire":hex::encode(wire),
            "openings":openings,"original_raw":encode(leaf),"original_pair":encode(node),
            "indices":indices,"roots":roots,"widths":[1,2],"heights":[2,1],
            "log_tall":2,"cap_height":1,"sibling_count":proof.1.sibling_hashes.len(),
            "other_wire":hex::encode(other_wire),"other_indices":other_indices,
            "other_sibling_count":other_proof.1.sibling_hashes.len(),
            "pq128_demonstrated":false
        })).unwrap()).unwrap();
    }
}


// Database-only classical MultiExtract reference for native power-of-two
// salted MMCS. No prover data, opening bytes, RNG or hash queries in extraction.
// Kept in the research test module to avoid exposing private witness material.
type ExtractProof=(Vec<Vec<Vec<F>>>,p3_merkle_tree::PrunedMerklePaths<u64,8>);
#[derive(Clone,Debug,PartialEq,Eq)]
struct ExtractedRow { rows:Vec<Vec<F>>, salts:Vec<Vec<F>>, siblings:Vec<D>, records:Vec<Event> }
#[derive(Clone,Debug,PartialEq,Eq)]
struct ExtractedCap { rows:std::collections::BTreeMap<usize,ExtractedRow>, depth:usize }
struct ExtractRequest<'a>{cap:Vec<D>,dims:&'a [Dimensions]}

fn database_preimage<'a>(db:&'a [Event],domain:&[u8],digest:D,words:usize)->Option<&'a Event>{
    db.iter().filter(|e|e.domain==domain&&e.digest==digest&&e.words.len()==words)
        .min_by(|a,b|a.words.cmp(&b.words))
}
fn decode_salted_group(db:&[Event],digest:D,dims:&[Dimensions],height:usize,
    rows:&mut [Vec<F>],salts:&mut [Vec<F>],records:&mut Vec<Event>)->Option<()> {
    let group:Vec<_>=dims.iter().enumerate().filter(|(_,d)|d.height==height).collect();
    let count=group.iter().try_fold(0usize,|n,(_,d)|n.checked_add(d.width)?.checked_add(SALT_ELEMS))?;
    if count==0{return None;}
    let e=database_preimage(db,LEAF,digest,count.div_ceil(2))?;
    records.push(e.clone());
    let bytes:Vec<u8>=e.words.iter().flat_map(|w|w.to_le_bytes()).collect();
    if bytes[count*4..].iter().any(|&b|b!=0){return None;}
    let mut f=Vec::with_capacity(count);
    for v in bytes[..count*4].chunks_exact(4){
        f.push(postcard::from_bytes::<F>(v).ok()?);
    }
    let mut at=0;
    for (i,d) in group{
        rows[i]=f[at..at+d.width].to_vec();at+=d.width;
        salts[i]=f[at..at+SALT_ELEMS].to_vec();at+=SALT_ELEMS;
    }
    Some(())
}
fn extract_native_position(db:&[Event],req:&ExtractRequest<'_>,index:usize,depth:usize,max:usize)->Option<ExtractedRow>{
    let mut row=ExtractedRow{rows:vec![vec![];req.dims.len()],salts:vec![vec![];req.dims.len()],siblings:vec![[0;8];depth],records:Vec::new()};
    let mut digest=*req.cap.get(index>>depth)?;
    for l in (0..=depth).rev(){
        let height=max>>l;
        let has_group=req.dims.iter().any(|d|d.height==height);
        if l==0{
            decode_salted_group(db,digest,req.dims,height,&mut row.rows,&mut row.salts,&mut row.records)?;
        }else{
            if has_group{
                let e=database_preimage(db,NODE,digest,16)?;
            row.records.push(e.clone());
                let group_digest:D=e.words[8..16].try_into().ok()?;
                decode_salted_group(db,group_digest,req.dims,height,&mut row.rows,&mut row.salts,&mut row.records)?;
                digest=e.words[..8].try_into().ok()?;
            }
            let e=database_preimage(db,NODE,digest,16)?;
            row.records.push(e.clone());
            let bit=(index>>(l-1))&1;
            row.siblings[l-1]=e.words[8*(1-bit)..8*(2-bit)].try_into().ok()?;
            digest=e.words[8*bit..8*(bit+1)].try_into().ok()?;
        }
    }
    if row.rows.iter().zip(req.dims).any(|(r,d)|r.len()!=d.width){return None;}
    Some(row)
}
fn native_multi_extract(db:&[Event],requests:&[ExtractRequest<'_>])->Result<Vec<ExtractedCap>,()>{
    // Research capacity guard. Deterministic even on an incomplete/colliding
    // database: conflicting input records are not a function and rejected.
    let mut seen=std::collections::BTreeMap::new();
    for e in db{
        let key=(e.domain,e.words.clone());
        if let Some(old)=seen.insert(key,e.digest){if old!=e.digest{return Err(());}}
    }
    requests.iter().map(|req|{
        let max=req.dims.iter().map(|d|d.height).max().ok_or(())?;
        if !max.is_power_of_two()||max>4096||!req.cap.len().is_power_of_two()||req.cap.len()>max{return Err(());}
        let depth=(max/req.cap.len()).ilog2() as usize;
        if req.dims.iter().any(|d|!d.height.is_power_of_two()||d.height<req.cap.len()||d.width==0||d.width>4096){return Err(());}
        let rows=(0..max).filter_map(|i|extract_native_position(db,req,i,depth,max).map(|r|(i,r))).collect();
        Ok(ExtractedCap{rows,depth})
    }).collect()
}
fn native_extracted_open(td:&ExtractedCap,indices:&[usize])->Result<(Vec<Vec<Vec<F>>>,ExtractProof),()>{
    // Oracle-free Open: preserve caller order, including duplicate indices.
    let rows:Vec<_>=indices.iter().map(|i|td.rows.get(i).map(|r|r.rows.clone()).ok_or(())).collect::<Result<_,_>>()?;
    let salts:Vec<_>=indices.iter().map(|i|td.rows.get(i).map(|r|r.salts.clone()).ok_or(())).collect::<Result<_,_>>()?;
    let mut frontier:std::collections::BTreeMap<usize,usize>=indices.iter().map(|&i|(i,i)).collect();
    let mut sibling_hashes=Vec::new();
    for l in 0..td.depth{
        let mut parents=std::collections::BTreeMap::new();
        for (&node,&representative) in &frontier{
            if !frontier.contains_key(&(node^1)){
                sibling_hashes.push(td.rows[&representative].siblings[l]);
            }
            parents.entry(node>>1).or_insert(representative);
        }
        frontier=parents;
    }
    Ok((rows,(salts,p3_merkle_tree::PrunedMerklePaths{sibling_hashes})))
}

// Independent bottom-up Check^D, no hash calls. The input is the
// native compact opening, not the extractor's private trapdoor.
// The trace of lookups is an audit for a future OutputIO witness.
type IoPair=(Vec<u8>,Vec<u64>,D);
fn native_frontier_io(req:&ExtractRequest<'_>,indices:&[usize],
    rows:&[Vec<Vec<F>>],pf:&ExtractProof,
    mut supply:impl FnMut(&'static [u8],&[u64])->Result<D,()>)->Result<Vec<IoPair>,()>{
    use std::collections::{BTreeMap,BTreeSet};
    let max=req.dims.iter().map(|d|d.height).max().ok_or(())?;
    if !max.is_power_of_two()||max>4096||!req.cap.len().is_power_of_two()||req.cap.len()>max||
       req.dims.iter().any(|d|!d.height.is_power_of_two()||d.height<req.cap.len()||d.width==0||d.width>4096)||
       rows.len()!=indices.len()||pf.0.len()!=indices.len(){return Err(());}
    let depth=(max/req.cap.len()).ilog2() as usize;
    let mut io=Vec::new();
    let mut lookup=|domain:&'static [u8],words:Vec<u64>|->Result<D,()>{
        let d=supply(domain,&words)?;
        io.push((domain.to_vec(),words,d));
        Ok(d)
    };
    let mut reps=BTreeMap::new();
    // Check every projection, including duplicate queries and salts.
    let mut seen=BTreeMap::new();
    for (qi,&q) in indices.iter().enumerate(){
        if q>=max||rows[qi].len()!=req.dims.len()||pf.0[qi].len()!=req.dims.len(){return Err(());}
        for (m,d) in req.dims.iter().enumerate(){
            if rows[qi][m].len()!=d.width||pf.0[qi][m].len()!=SALT_ELEMS{return Err(());}
            let key=(m,q/(max/d.height));
            let value=(&rows[qi][m],&pf.0[qi][m]);
            if let Some(old)=seen.insert(key,value){if old!=value{return Err(());}}
        }
        reps.entry(q).or_insert(qi);
    }
    let group_words=|qi:usize,h:usize|->Vec<u64>{
        let f:Vec<F>=req.dims.iter().enumerate().filter(|(_,d)|d.height==h)
            .flat_map(|(m,_)|rows[qi][m].iter().chain(pf.0[qi][m].iter()).copied()).collect();
        F::into_u64_stream(f).into_iter().collect()
    };
    let mut frontier=BTreeMap::new();
    for (&q,&qi) in &reps{
        frontier.insert(q,(lookup(LEAF,group_words(qi,max))?,qi));
    }
    let mut boundary=pf.1.sibling_hashes.iter();
    for l in 0..depth{
        let parents:BTreeSet<_>=frontier.keys().map(|q|q>>1).collect();
        let mut next=BTreeMap::new();
        for parent in parents{
            let left=frontier.get(&(2*parent));
            let right=frontier.get(&(2*parent+1));
            let rep=left.or(right).ok_or(())?.1;
            let a=match left{Some(x)=>x.0,None=>*boundary.next().ok_or(())?};
            let b=match right{Some(x)=>x.0,None=>*boundary.next().ok_or(())?};
            let mut digest=lookup(NODE,a.into_iter().chain(b).collect())?;
            let h=max>>(l+1);
            if req.dims.iter().any(|d|d.height==h){
                let group=lookup(LEAF,group_words(rep,h))?;
                digest=lookup(NODE,digest.into_iter().chain(group).collect())?;
            }
            next.insert(parent,(digest,rep));
        }
        frontier=next;
    }
    if boundary.next().is_some()||frontier.iter().any(|(&i,(d,_))|req.cap.get(i)!=Some(d)){return Err(());}
    Ok(io)
}

// Augmented proof: all digest outputs, in the verifier-owned frontier
// order. This includes final cap outputs (redundant but canonical).
// OutputIO never touches a hash function, oracle or database.
#[derive(Clone,Debug,PartialEq,Eq)]
struct IntermediateDigests(Vec<D>);
fn native_output_io(req:&ExtractRequest<'_>,indices:&[usize],
    rows:&[Vec<Vec<F>>],pf:&ExtractProof,aux:&IntermediateDigests)->Result<Vec<IoPair>,()>{
    let mut iter=aux.0.iter();
    let io=native_frontier_io(req,indices,rows,pf,|_,_|iter.next().copied().ok_or(()))?;
    if iter.next().is_some(){return Err(());}
    Ok(io)
}
fn native_database_check_io(db:&[Event],io:&[IoPair])->Result<(),()>{
    let mut recorded=std::collections::BTreeMap::new();
    for e in db{
        if let Some(old)=recorded.insert((e.domain,e.words.clone()),e.digest){if old!=e.digest{return Err(());}}
    }
    for (tag,words,digest) in io{
        if recorded.get(&(tag.as_slice(),words.clone()))!=Some(digest){return Err(());}
    }
    Ok(())
}
fn native_concrete_check_io(io:&[IoPair])->bool{
    io.iter().all(|(tag,words,digest)|{
        let domain=if tag==LEAF{LEAF}else if tag==NODE{NODE}else{return false;};
        Sha512Words(domain).hash_iter(words.iter().copied())==*digest
    })
}
fn native_database_check(db:&[Event],req:&ExtractRequest<'_>,indices:&[usize],
    rows:&[Vec<Vec<F>>],pf:&ExtractProof)->Result<Vec<IoPair>,()>{
    let mut recorded=std::collections::BTreeMap::new();
    for e in db{
        if let Some(old)=recorded.insert((e.domain,e.words.clone()),e.digest){if old!=e.digest{return Err(());}}
    }
    native_frontier_io(req,indices,rows,pf,|tag,words|recorded.get(&(tag,words.to_vec())).copied().ok_or(()))
}
// Oracle-free Open uses only records retained in the selected trapdoor
// rows, never the complete external database. Validate the reconstructed
// augmented opening before returning it.
fn native_extracted_open_augmented(td:&ExtractedCap,req:&ExtractRequest<'_>,indices:&[usize])
 ->Result<(Vec<Vec<Vec<F>>>,ExtractProof,IntermediateDigests),()>{
    let (rows,pf)=native_extracted_open(td,indices)?;
    let selected:Vec<_>=indices.iter().flat_map(|i|td.rows[i].records.iter().cloned()).collect();
    let io=native_database_check(&selected,req,indices,&rows,&pf)?;
    let aux=IntermediateDigests(io.iter().map(|p|p.2).collect());
    let fixed=native_output_io(req,indices,&rows,&pf,&aux)?;
    if fixed!=io{return Err(());}
    native_database_check_io(&selected,&fixed)?;
    Ok((rows,pf,aux))
}

// Classical basis-state reference of the clean oracle lift. The tape is
// explicitly reversed, using the SAME XOR oracle for compute and erase.
// This tests oracle accounting, not an elementary reversible compiler.
fn native_lift_query_count(req:&ExtractRequest<'_>,indices:&[usize])->Result<usize,()>{
    let max=req.dims.iter().map(|d|d.height).max().ok_or(())?;
    if !max.is_power_of_two()||max>4096||!req.cap.len().is_power_of_two()||req.cap.len()>max||
       indices.iter().any(|&i|i>=max)||req.dims.iter().any(|d|!d.height.is_power_of_two()||d.height<req.cap.len()||d.width==0||d.width>4096){return Err(());}
    let depth=(max/req.cap.len()).ilog2() as usize;
    let mut total=0usize;
    for l in 0..=depth{
        let occupied:std::collections::BTreeSet<_>=indices.iter().map(|i|i>>l).collect();
        let factor=if l==0{1}else if req.dims.iter().any(|d|d.height==max>>l){3}else{1};
        total=total.checked_add(occupied.len().checked_mul(factor).ok_or(())?).ok_or(())?;
    }
    Ok(total)
}
fn native_clean_lift_reference(req:&ExtractRequest<'_>,indices:&[usize],rows:&[Vec<Vec<F>>],
    pf:&ExtractProof,mut oracle:impl FnMut(&'static [u8],&[u64])->D)
    ->Result<(bool,IntermediateDigests,usize),()>{
    let budget=native_lift_query_count(req,indices)?;
    let mut tape:Vec<(&'static [u8],Vec<u64>,D)>=Vec::with_capacity(budget);
    let run=native_frontier_io(req,indices,rows,pf,|tag,words|{
        let y=oracle(tag,words);tape.push((tag,words.to_vec(),y));Ok(y)
    });
    if tape.len()>budget{return Err(());}
    let accept=run.is_ok();
    let aux=if let Ok(io)=run{
        if io.len()!=budget{return Err(());}
        IntermediateDigests(io.iter().map(|p|p.2).collect())
    }else{IntermediateDigests(vec![[0;8];budget])};
    // Pad rejecting executions to the public geometry count. Padding
    // outputs are not copied; no validity-dependent query count.
    while tape.len()<budget{
        let words=vec![0;16];let y=oracle(NODE,&words);tape.push((NODE,words,y));
    }
    for (tag,words,mut y) in tape.into_iter().rev(){
        let z=oracle(tag,&words);for i in 0..8{y[i]^=z[i];}
        if y!=[0;8]{return Err(());}
    }
    Ok((accept,aux,2*budget))
}
// Classical terminal bridge for a cap recorded before opening indices are known.
fn native_check_committed_snapshot(
    committed: &ExtractedCap,
    terminal_db: &[Event],
    req: &ExtractRequest<'_>,
    indices: &[usize],
    native_rows: &[Vec<Vec<F>>],
    native_proof: &ExtractProof,
) -> Result<(usize, Vec<IoPair>), ()> {
    let (accepted, native_aux, lift_calls) = native_clean_lift_reference(
        req, indices, native_rows, native_proof,
        |tag, words| Sha512Words(tag).hash_iter(words.iter().copied()),
    )?;
    if !accepted {
        return Err(());
    }
    let native_io = native_output_io(req, indices, native_rows, native_proof, &native_aux)?;
    native_database_check_io(terminal_db, &native_io)?;

    let (rows, proof, aux) = native_extracted_open_augmented(committed, req, indices)?;
    if rows.as_slice() != native_rows || proof.0 != native_proof.0 ||
        proof.1.sibling_hashes != native_proof.1.sibling_hashes || aux != native_aux
    {
        return Err(());
    }
    Ok((lift_calls, native_io))
}

#[test]
fn native_multi_extract_check_open_across_base_and_extension_caps(){
    use p3_field::{BasedVectorSpace,PrimeField32};
    use p3_commit::ExtensionMmcs;
    use crate::E;
    let events=Arc::new(Mutex::new(Vec::new()));
    let make=|seed|Audited::new(
        SerializingHasher::new(Observer{domain:LEAF,events:events.clone()}),
        CompressionFunctionFromHasher::new(Observer{domain:NODE,events:events.clone()}),
        1,StdRng::seed_from_u64(seed));
    let base=make(1810);
    let dims=[Dimensions{width:1,height:8},Dimensions{width:2,height:4},Dimensions{width:3,height:8}];
    let mats:Vec<_>=dims.iter().enumerate().map(|(i,d)|RowMajorMatrix::new(
        (0..d.width*d.height).map(|j|F::from_u32((1+100*i+j) as u32)).collect::<Vec<_>>(),d.width)).collect();
    // Five independently salted base commitments, representative of the
    // five PCS input families. These are synthetic, not a full financial proof.
    let mut snapshots = Vec::new();
    let committed: Vec<_> = (0..5).map(|_| {
        let (cap, data) = base.commit(mats.clone());
        let req = ExtractRequest {
            cap: (0..cap.num_roots()).map(|i| cap[i]).collect(),
            dims: &dims,
        };
        snapshots.extend(native_multi_extract(&events.lock().unwrap(), &[req]).unwrap());
        (cap, data)
    }).collect();
    let ext=ExtensionMmcs::<F,E,_>::new(make(1811));
    let edims=[Dimensions{width:2,height:4}];
    let flatdims=[Dimensions{width:2*crate::EXT_DIM,height:4}];
    let emat=RowMajorMatrix::new((0..8).map(|j|E::reconstitute_from_base(
        (0..crate::EXT_DIM).map(|i|F::from_u32((j*crate::EXT_DIM+i+1) as u32)).collect()
    ).into_iter().next().unwrap()).collect::<Vec<_>>(),2);
    let (ecap,edata)=ext.commit(vec![emat]);
    let db=events.lock().unwrap().clone();
    let ext_request = ExtractRequest {
        cap: (0..ecap.num_roots()).map(|i| ecap[i]).collect(),
        dims: &flatdims,
    };
    snapshots.extend(native_multi_extract(&db, &[ext_request]).unwrap());
    assert!(db.iter().all(|e|e.digest==independent_digest(e)));
    let mut req:Vec<_>=committed.iter().map(|(cap,_)|ExtractRequest{
        cap:(0..cap.num_roots()).map(|i|cap[i]).collect(),dims:&dims}).collect();
    req.push(ExtractRequest{cap:(0..ecap.num_roots()).map(|i|ecap[i]).collect(),dims:&flatdims});
    let extracted=native_multi_extract(&db,&req).unwrap();
    assert_eq!(extracted.len(),6);
    assert_eq!(extracted, snapshots);
    let mut clean_lift_calls = 0;
    // Temporal snapshot regression on the same six genuine native caps.
    // Remove one known record, then add it back; verify that every
    // possible label change is explained by a cap or a node half.
    // Synthetic records below are arbitrary function-table assignments,
    // not claimed to be evaluations of concrete SHA512.
    let deps=|table:&[Event]|{
        let mut s:std::collections::BTreeSet<D>=req.iter()
            .flat_map(|r|r.cap.iter().copied()).collect();
        for e in table.iter().filter(|e|e.domain==NODE&&e.words.len()==16){
            let left:D=e.words[..8].try_into().unwrap();
            let right:D=e.words[8..].try_into().unwrap();
            s.insert(left);s.insert(right);
        }
        s
    };
    let mut revealed=0usize;
    for e in db.iter().take(64){
        // Remove all duplicates of this input, preserving the function table.
        let mut sparse:Vec<_>=db.iter().filter(|v|v.domain!=e.domain||v.words!=e.words).cloned().collect();
        let before=native_multi_extract(&sparse,&req).unwrap();
        let allowed=deps(&sparse);
        sparse.push(e.clone());
        let after=native_multi_extract(&sparse,&req).unwrap();
        assert_eq!(after,extracted);
        if before!=after{
            assert!(allowed.contains(&e.digest));
            revealed+=1;
        }
    }
    assert!(revealed>0);
    let allowed=deps(&db);
    let fresh=(0u64..).map(|i|[i;8]).find(|d|!allowed.contains(d)).unwrap();
    let mut augmented=db.clone();
    let new_input=(0u64..).map(|i|vec![i;16]).find(|w|!db.iter().any(|e|e.domain==NODE&&e.words==*w)).unwrap();
    augmented.push(Event{domain:NODE,words:new_input,digest:fresh});
    assert_eq!(native_multi_extract(&augmented,&req).unwrap(),extracted);

    for (i,(cap,data)) in committed.iter().enumerate(){
        assert_eq!(extracted[i].rows.len(),8);
        for indices in [vec![],vec![0],vec![3,1,3,7],(0..8).collect()]{
            let (rows,pf)=native_extracted_open(&extracted[i],&indices).unwrap();
            let (nr,np)=base.open_multi_batch(&indices,data);
            assert_eq!(rows,nr);assert_eq!(pf.0,np.0);assert_eq!(pf.1.sibling_hashes,np.1.sibling_hashes);
            assert!(base.verify_multi_batch(cap,&dims,&indices,&nr,&np).is_ok());
            clean_lift_calls += native_check_committed_snapshot(
                &snapshots[i], &db, &req[i], &indices, &nr, &np,
            ).unwrap().0;
            let io=native_database_check(&db,&req[i],&indices,&rows,&pf).unwrap();
            let (ar,ap,aux)=native_extracted_open_augmented(&extracted[i],&req[i],&indices).unwrap();
            assert_eq!(ar,rows);assert_eq!(ap.0,pf.0);assert_eq!(ap.1.sibling_hashes,pf.1.sibling_hashes);
            assert_eq!(native_output_io(&req[i],&indices,&ar,&ap,&aux).unwrap(),io);
            assert!(native_database_check_io(&db,&io).is_ok());
            assert!(native_concrete_check_io(&io));
            let mut calls=0;
            let (accepted,lifted,count)=native_clean_lift_reference(&req[i],&indices,&ar,&ap,|tag,w|{
                calls+=1;Sha512Words(tag).hash_iter(w.iter().copied())
            }).unwrap();
            assert!(accepted);assert_eq!(lifted,aux);
            assert_eq!(count,calls);assert_eq!(count,2*io.len());
            // Even on a malformed salt list the typed-shape budget is
            // padded and uncomputed; no invalid aux data is exported.
            if !indices.is_empty(){
                let mut malformed=ap.clone();malformed.0[0][0].pop();
                let (ok,zero,n)=native_clean_lift_reference(&req[i],&indices,&ar,&malformed,|tag,w|Sha512Words(tag).hash_iter(w.iter().copied())).unwrap();
                assert!(!ok);assert_eq!(n,count);assert!(zero.0.iter().all(|d|*d==[0;8]));
            }
            let mut extra=aux.clone();extra.0.push([0;8]);
            assert!(native_output_io(&req[i],&indices,&ar,&ap,&extra).is_err());
            if !aux.0.is_empty(){
                let mut short=aux.clone();short.0.pop();
                assert!(native_output_io(&req[i],&indices,&ar,&ap,&short).is_err());
                let mut corrupt=aux.clone();corrupt.0[0][0]^=1;
                if let Ok(bad)=native_output_io(&req[i],&indices,&ar,&ap,&corrupt){
                    assert!(native_database_check_io(&db,&bad).is_err());
                    assert!(!native_concrete_check_io(&bad));
                }
            }
        }
    }
    let flatten_extension = |rows: &[Vec<Vec<E>>]| -> Vec<Vec<Vec<F>>> {
        rows.iter().map(|batch| batch.iter()
            .map(|row| row.iter().flat_map(|value| {
                <E as BasedVectorSpace<F>>::as_basis_coefficients_slice(value).iter().copied()
            }).collect()).collect()).collect()
    };
    for indices in [vec![0],vec![3,0,3,2],(0..4).collect()]{
        let (rows,pf)=native_extracted_open(&extracted[5],&indices).unwrap();
        let io=native_database_check(&db,&req[5],&indices,&rows,&pf).unwrap();
        let (ar,ap,aux)=native_extracted_open_augmented(&extracted[5],&req[5],&indices).unwrap();
        assert_eq!(native_output_io(&req[5],&indices,&ar,&ap,&aux).unwrap(),io);
        assert!(native_database_check_io(&db,&io).is_ok());assert!(native_concrete_check_io(&io));
        let erows:Vec<Vec<Vec<E>>>=rows.into_iter().map(|r|r.into_iter().map(E::reconstitute_from_base).collect()).collect();
        let (nr,np)=ext.open_multi_batch(&indices,&edata);
        assert_eq!(erows,nr);assert_eq!(pf.0,np.0);assert_eq!(pf.1.sibling_hashes,np.1.sibling_hashes);
        assert!(ext.verify_multi_batch(&ecap,&edims,&indices,&nr,&np).is_ok());
        let flat_native_rows = flatten_extension(&nr);
        clean_lift_calls += native_check_committed_snapshot(
            &snapshots[5], &db, &req[5], &indices, &flat_native_rows, &np,
        ).unwrap().0;
    }
    assert_eq!(clean_lift_calls, 436);

    // Classical adaptive history. Keep the original six snapshots, even
    // as the observer records more queries between accepted openings.
    let observer = Observer { domain: LEAF, events: events.clone() };
    let (mut previous, mut current) = (0usize, 3usize);
    let mut history = Vec::new();
    for round in 0..6 {
        // Fresh unrelated inputs, in addition to repeated verifier lookups.
        observer.hash_iter([u64::MAX, round as u64]);
        let indices = [current, current ^ 1, previous, current];
        let mut feedback = 0usize;
        for (i, (cap, data)) in committed.iter().enumerate() {
            let (rows, proof) = base.open_multi_batch(&indices, data);
            assert!(base.verify_multi_batch(cap, &dims, &indices, &rows, &proof).is_ok());
            let log = events.lock().unwrap();
            let (_, io) = native_check_committed_snapshot(
                &snapshots[i], &log, &req[i], &indices, &rows, &proof,
            ).unwrap();
            history.extend(io);
            // Same matrix values, independently salted commitment.
            assert!(native_check_committed_snapshot(
                &snapshots[(i + 1) % committed.len()], &log, &req[i], &indices, &rows, &proof,
            ).is_err());
            feedback ^= proof.0[0][0][0].as_canonical_u32() as usize;
        }
        // The fold projects adjacent global positions to one extension row.
        let projected = indices.map(|q| q >> 1);
        let (rows, proof) = ext.open_multi_batch(&projected, &edata);
        assert!(ext.verify_multi_batch(&ecap, &edims, &projected, &rows, &proof).is_ok());
        let log = events.lock().unwrap();
        let flat = flatten_extension(&rows);
        let (_, io) = native_check_committed_snapshot(
            &snapshots[5], &log, &req[5], &projected, &flat, &proof,
        ).unwrap();
        history.extend(io);
        // Removing a required leaf invalidates the terminal table even
        // though the original snapshot and upstream opening still agree.
        let leaf = snapshots[5].rows[&projected[0]].records.last().unwrap();
        let incomplete: Vec<_> = log.iter().filter(|e| *e != leaf).cloned().collect();
        assert!(native_check_committed_snapshot(
            &snapshots[5], &incomplete, &req[5], &projected, &flat, &proof,
        ).is_err());
        assert_eq!(native_multi_extract(&log, &req).unwrap(), snapshots);
        feedback ^= proof.0[0][0][0].as_canonical_u32() as usize;
        previous = current;
        current = (previous + 1 + feedback % 7) % 8;
    }

    // Check the union against one final database. Removing an address
    // from the first batch must still be detected after the last one.
    {
        let log = events.lock().unwrap();
        assert!(native_concrete_check_io(&history));
        native_database_check_io(&log, &history).unwrap();
        let (tag, words, _) = &history[0];
        let missing: Vec<_> = log.iter().filter(|e|
            e.domain != tag.as_slice() || &e.words != words
        ).cloned().collect();
        assert!(native_database_check_io(&missing, &history).is_err());
    }

    // Missing preimage: extraction returns only the supported domain.
    let empty=native_multi_extract(&[],&req).unwrap();
    assert!(empty.iter().all(|t|t.rows.is_empty()));
    assert!(native_extracted_open(&empty[0],&[0]).is_err());
    assert!(native_extracted_open(&empty[0],&[]).is_ok());
    let (rows,mut pf)=native_extracted_open(&extracted[0],&[0]).unwrap();
    pf.1.sibling_hashes[0][0]^=1;
    assert!(base.verify_multi_batch(&committed[0].0,&dims,&[0],&rows,&pf).is_err());
    assert!(native_database_check(&db,&req[0],&[0],&rows,&pf).is_err());
    // Check^D is an oracle-table relation, not a concrete hash check.
    // Changing only the table output invalidates a previously valid opening.
    let (rows,pf)=native_extracted_open(&extracted[0],&[0]).unwrap();
    assert!(native_database_check(&[],&req[0],&[0],&rows,&pf).is_err());
    assert!(base.verify_multi_batch(&committed[0].0,&dims,&[0],&rows,&pf).is_ok());
    assert!(native_check_committed_snapshot(&empty[0],&db,&req[0],&[0],&rows,&pf).is_err());
    // A sparse database consisting only of the inputs actually checked
    // is enough to reconstruct precisely the available opening.
    let io=native_database_check(&db,&req[0],&[0],&rows,&pf).unwrap();
    let sparse:Vec<_>=io.into_iter().map(|(tag,words,digest)|Event{
        domain:if tag==LEAF{LEAF}else{NODE},words,digest}).collect();
    let ex=native_multi_extract(&sparse,&req[..1]).unwrap();
    let (er,ep)=native_extracted_open(&ex[0],&[0]).unwrap();
    assert_eq!(er,rows);assert_eq!(ep.0,pf.0);assert_eq!(ep.1.sibling_hashes,pf.1.sibling_hashes);
    for i in ex[0].rows.keys(){let (r,p)=native_extracted_open(&ex[0],&[*i]).unwrap();
        assert!(native_database_check(&sparse,&req[0],&[*i],&r,&p).is_ok());}
}
