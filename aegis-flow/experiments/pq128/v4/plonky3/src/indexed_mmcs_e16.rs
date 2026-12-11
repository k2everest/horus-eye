//! Compiles only in the isolated indexed overlay feature. No legacy route.
use crate::{SALT_ELEMS,LOG_BLOWUP,pcs_rng};
use crate::p3_babybear16_spike::{SpikeBase as F,SpikeExtension16 as E};
use p3_field::{PrimeField32,RawDataSerializable};
pub(crate) const QUERIES:usize=768;
pub(crate) const RANDOM_CODEWORDS:usize=16;
use p3_commit::{Mmcs as MmcsTrait,BatchOpening,BatchOpeningRef,ExtensionMmcs};
use p3_matrix::{Matrix,Dimensions};
use p3_merkle_tree::MerkleTreeHidingMmcs;
use p3_symmetric::{CryptographicHasher,SerializingHasher,CompressionFunctionFromHasher};
use p3_dft::Radix2Bowers;
use p3_fri::{FriParameters,HidingFriPcs};
use rand::rngs::StdRng;
use sha2::{Digest,Sha512};
use std::sync::{Arc,Mutex};
type D=[u64;8];
pub(crate) type Log=Arc<Mutex<Vec<(u32,bool,Vec<u64>,D)>>>;
use crate::indexed_database_extraction::{self as extraction,Database};
#[derive(Clone,Debug)]
pub(crate) struct IndexedHash {slot:u32,node:bool,log:Option<Log>}
impl CryptographicHasher<u64,D> for IndexedHash{
    fn hash_iter<I:IntoIterator<Item=u64>>(&self,input:I)->D{
        let mut h=Sha512::new();
        h.update(b"AEGIS_V5_E16_INDEXED_MMCS_SHA512_V1\0");
        h.update(self.slot.to_be_bytes());h.update([u8::from(self.node)]);
        let mut words=Vec::new();
        for w in input{h.update(w.to_le_bytes());if self.log.is_some(){words.push(w);}}
        let d:[u8;64]=h.finalize().into();
        let digest=std::array::from_fn(|i|u64::from_le_bytes(d[8*i..8*i+8].try_into().unwrap()));
        if let Some(log)=&self.log{log.lock().unwrap().push((self.slot,self.node,words,digest));}
        digest
    }
    fn hash_iter_slices<'a,I:IntoIterator<Item=&'a [u64]>>(&self,input:I)->D{
        self.hash_iter(input.into_iter().flat_map(|s|s.iter().copied()))
    }
}
type Native=MerkleTreeHidingMmcs<F,u64,SerializingHasher<IndexedHash>,
    CompressionFunctionFromHasher<IndexedHash,2,8>,StdRng,2,8,SALT_ELEMS>;
#[derive(Clone)]
pub(crate) struct IndexedMmcs { inner:Native, slot:Option<u32>, public:Option<[u8;64]>,log:Option<Log> }
impl std::fmt::Debug for IndexedMmcs{
    fn fmt(&self,f:&mut std::fmt::Formatter<'_>)->std::fmt::Result{
        f.debug_struct("IndexedMmcs").field("slot",&self.slot).finish()
    }
}
impl IndexedMmcs{
    fn make(slot:Option<u32>,public:Option<[u8;64]>,log:Option<Log>)->Self{
        assert!(slot.is_none_or(|s|s<29));
        let id=slot.unwrap_or(u32::MAX);
        let seed=if id==1 {public.as_ref()}else{None};
        let leaf=IndexedHash{slot:id,node:false,log:log.clone()};
        let node=IndexedHash{slot:id,node:true,log:log.clone()};
        let inner=Native::new(SerializingHasher::new(leaf),CompressionFunctionFromHasher::new(node),3,
            pcs_rng(seed,b"V5_E16_INDEXED_PUBLIC_MMCS"));
        Self{inner,slot,public,log}
    }
    fn scoped(&self)->&Native{assert!(self.slot.is_some(),"unscoped indexed MMCS operation");&self.inner}
}
impl MmcsTrait<F> for IndexedMmcs{
    type ProverData<M>=<Native as MmcsTrait<F>>::ProverData<M>;
    type Commitment=<Native as MmcsTrait<F>>::Commitment;
    type Proof=<Native as MmcsTrait<F>>::Proof;
    type MultiProof=<Native as MmcsTrait<F>>::MultiProof;
    type Error=<Native as MmcsTrait<F>>::Error;
    fn with_slot<R>(&self,slot:u32,f:impl FnOnce(&Self)->R)->R{
        f(&Self::make(Some(slot),self.public,self.log.clone()))
    }
    fn with_input_slot<R>(&self,ordinal:usize,count:usize,f:impl FnOnce(&Self)->R)->R{
        assert_eq!(count,5,"unsupported indexed batch shape");
        self.with_slot([4,0,3,1,2][ordinal],f)
    }
    fn commit<M:Matrix<F>>(&self,inputs:Vec<M>)->(Self::Commitment,Self::ProverData<M>){
        assert!(self.slot!=Some(1)||self.public.is_some(),"public preprocessing requires pinned seed");
        assert!(self.public.is_none()||self.slot==Some(1),"deterministic seed not for private data");
        self.scoped().commit(inputs)
    }
    fn get_matrices<'a,M:Matrix<F>>(&self,data:&'a Self::ProverData<M>)->Vec<&'a M>{
        self.inner.get_matrices(data)
    }
    fn open_batch<M:Matrix<F>>(&self,index:usize,data:&Self::ProverData<M>)->BatchOpening<F,Self>{
        let (rows,pf)=self.scoped().open_batch(index,data).unpack();BatchOpening::new(rows,pf)
    }
    fn verify_batch(&self,commit:&Self::Commitment,dims:&[Dimensions],index:usize,opening:BatchOpeningRef<'_,F,Self>)->Result<(),Self::Error>{
        self.scoped().verify_batch(commit,dims,index,BatchOpeningRef::new(opening.opened_values,opening.opening_proof))
    }
    fn open_multi_batch<M:Matrix<F>>(&self,indices:&[usize],data:&Self::ProverData<M>)->(Vec<Vec<Vec<F>>>,Self::MultiProof){
        self.scoped().open_multi_batch(indices,data)
    }
    fn verify_multi_batch<R:AsRef<[F]>+PartialEq>(&self,commit:&Self::Commitment,dims:&[Dimensions],indices:&[usize],rows:&[Vec<R>],proof:&Self::MultiProof)->Result<(),Self::Error>{
        let start=self.log.as_ref().map(|l|l.lock().unwrap().len());
        self.scoped().verify_multi_batch(commit,dims,indices,rows,proof)?;
        if let (Some(log),Some(start))=(&self.log,start){
            let events=log.lock().unwrap();
            let db=Database::new(&events[start..]).expect("native function/collision condition");
            let slot=self.slot.expect("indexed slot");
            let cap=commit.roots();
            let values:Vec<Vec<Vec<F>>>=rows.iter().map(|batch|
                batch.iter().map(|row|row.as_ref().to_vec()).collect()).collect();
            // Both base types implement the same prime and Montgomery encoding.
            // Compare the actual packed streams and convert canonical residues
            // before invoking the independently tested E8-base database reader.
            let convert=|source:&[Vec<Vec<F>>]|->Vec<Vec<Vec<crate::F>>>{
                source.iter().map(|batch|batch.iter().map(|row|{
                    let native:Vec<_>=row.iter().map(|v|crate::F::new(v.as_canonical_u32())).collect();
                    assert_eq!(F::into_u64_stream(row.iter().copied()).into_iter().collect::<Vec<_>>(),
                        crate::F::into_u64_stream(native.iter().copied()).into_iter().collect::<Vec<_>>());
                    native
                }).collect()).collect()
            };
            extraction::check_and_extract(&db,slot,cap,dims,indices,&convert(&values),&convert(&proof.0),
                &proof.1.sibling_hashes).expect("E16 indexed CheckIO/extraction mismatch");
        }
        Ok(())
    }
}
pub(crate) type IndexedPcs=HidingFriPcs<F,Radix2Bowers,IndexedMmcs,ExtensionMmcs<F,E,IndexedMmcs>,StdRng>;
pub(crate) fn pcs(public:Option<[u8;64]>,log:Option<Log>)->IndexedPcs{
    let mmcs=IndexedMmcs::make(None,public,log);
    let fri=FriParameters{log_blowup:LOG_BLOWUP,log_final_poly_len:0,max_log_arity:1,num_queries:QUERIES,
        batch_proof_of_work_bits:0,commit_proof_of_work_bits:0,query_proof_of_work_bits:0,
        mmcs:ExtensionMmcs::new(mmcs.clone())};
    IndexedPcs::new(Radix2Bowers::default(),mmcs,fri,RANDOM_CODEWORDS,
        pcs_rng(public.as_ref(),b"V5_E16_INDEXED_PUBLIC_PCS"))
}

#[test]
fn fast_rs_native_sparse_indexed_actual_mmcs(){
    use p3_field::PrimeCharacteristicRing;
    use p3_matrix::dense::RowMajorMatrix;
    use crate::indexed_database_extraction::{visit_sparse_main,completed_row};
    let n=64;let dims=[Dimensions{height:n,width:18}];
    let log:Log=Default::default();
    let prover=IndexedMmcs::make(Some(0),None,Some(log.clone()));
    let values:Vec<F>=(0..n*18).map(|i|F::from_u32((i%101) as u32)).collect();
    let (cap,_)=prover.commit(vec![RowMajorMatrix::new(values,18)]);
    let events=log.lock().unwrap();
    for stride in [1usize,2,3,5,events.len()+1]{
        let filtered:Vec<_>=events.iter().step_by(stride).cloned().collect();
        let db=Database::new(&filtered).unwrap();let mut actual=vec![[crate::F::ZERO;2];n];
        let (visits,support)=visit_sparse_main(&db,cap.roots(),&dims,2*n-8,|i,row|{
            actual[i]=row;Ok(())
        }).unwrap();
        assert!(visits<=2*n-8);
        let expected:Vec<_>=(0..n).map(|i|{
            let row=completed_row(&db,0,cap.roots(),&dims,0,i).unwrap();[row[0],row[1]]
        }).collect();
        assert_eq!(actual,expected);
        assert_eq!(support,[0,1].map(|c|expected.iter().filter(|row|row[c]!=crate::F::ZERO).count()));
    }
}

#[test]
fn fast_rs_native_authenticated_erasures_actual_mmcs(){
    use p3_field::PrimeCharacteristicRing;
    use p3_matrix::dense::RowMajorMatrix;
    use crate::fast_rs_native::{eval_word,recover_main_erasures};
    let n=4;let top=16*n;let d=2*n+1;let t=2;
    let p=vec![1,2,3];let q=vec![2,0,5];
    let a=eval_word(&p,top).unwrap();let b=eval_word(&q,top).unwrap();
    let indices:Vec<_>=(0..d+2*t).map(|j|(17*j+3)%top).collect();
    let mut values=vec![F::ZERO;top*18];
    for i in 0..top{values[i*18]=F::from_u32(a[i]);values[i*18+1]=F::from_u32(b[i]);}
    for &i in &indices[..t]{values[i*18]+=F::ONE;values[i*18+1]+=F::ONE;}
    let prover=IndexedMmcs::make(Some(0),None,None);
    let (cap,data)=prover.commit(vec![RowMajorMatrix::new(values,18)]);
    let (rows,proof)=prover.open_multi_batch(&indices,&data);
    let verifier=IndexedMmcs::make(Some(0),None,None); // NO historical hash log
    let dims=[Dimensions{height:top,width:18}];
    verifier.verify_multi_batch(&cap,&dims,&indices,&rows,&proof).unwrap();
    let authenticated:Vec<_>=indices.iter().zip(&rows).map(|(&i,r)|
        (i,[r[0][0].as_canonical_u32(),r[0][1].as_canonical_u32()])).collect();
    let c=recover_main_erasures(n,t,top,&authenticated).unwrap().unwrap();
    assert_eq!(c.known_errors,t);
    let root=crate::fast_rs_native::recover_main(n,top,|i|Ok([a[i],b[i]])).unwrap().unwrap();
    assert_eq!(c.columns,root.columns);
    let mut forged=rows.clone();forged[0][0][0]+=F::ONE;
    assert!(verifier.verify_multi_batch(&cap,&dims,&indices,&forged,&proof).is_err());
}

/// Private research-only collector of authenticated openings under ONE
/// immutable main cap. No historical hash logs and no quantum state repair.
struct AuthenticatedMainCollector {
    cap:<IndexedMmcs as MmcsTrait<F>>::Commitment,
    top:usize,max_rows:usize,max_batches:usize,batches:usize,
    rows:std::collections::BTreeMap<usize,[u32;2]>,
}
impl AuthenticatedMainCollector {
    fn new(cap:<IndexedMmcs as MmcsTrait<F>>::Commitment,top:usize,max_rows:usize,max_batches:usize)
     ->Result<Self,&'static str>{
        if !top.is_power_of_two()||top<32||top>1<<26||max_rows==0||max_rows>top||max_batches==0||
            cap.roots().len()!=8{return Err("collector geometry");}
        Ok(Self{cap,top,max_rows,max_batches,batches:0,rows:Default::default()})
    }
    fn append(&mut self,indices:&[usize],rows:&[Vec<Vec<F>>],proof:&<IndexedMmcs as MmcsTrait<F>>::MultiProof)
     ->Result<(),&'static str>{
        if self.batches>=self.max_batches||indices.is_empty()||indices.len()>768||
            indices.len()!=rows.len()||indices.iter().any(|&i|i>=self.top)||
            rows.iter().any(|r|r.len()!=1||r[0].len()!=18){return Err("collector batch shape");}
        let mut pending=std::collections::BTreeMap::new();
        for (&i,r) in indices.iter().zip(rows){
            let v=[r[0][0].as_canonical_u32(),r[0][1].as_canonical_u32()];
            if self.rows.get(&i).is_some_and(|x|*x!=v)||
                pending.insert(i,v).is_some_and(|x|x!=v){return Err("conflicting opening");}
        }
        if self.rows.len()+pending.keys().filter(|i|!self.rows.contains_key(*i)).count()>self.max_rows{
            return Err("collector capacity");
        }
        let verifier=IndexedMmcs::make(Some(0),None,None);
        verifier.verify_multi_batch(&self.cap,&[Dimensions{height:self.top,width:18}],indices,rows,proof)
            .map_err(|_|"collector authentication")?;
        self.rows.extend(pending);self.batches+=1;Ok(())
    }
    fn decode(&self,n:usize,t:usize,max_points:usize)
     ->Result<Option<crate::fast_rs_native::ErasureMainCandidate>,&'static str>{
        if n.checked_mul(16)!=Some(self.top){return Err("collector domain");}
        let rows:Vec<_>=self.rows.iter().map(|(&i,&v)|(i,v)).collect();
        crate::fast_rs_native::recover_main_erasures(n,t,max_points,&rows)
    }
}
#[test]
fn fast_rs_native_authenticated_collector_fixed_cap(){
    use p3_field::PrimeCharacteristicRing;
    use p3_matrix::dense::RowMajorMatrix;
    use crate::fast_rs_native::eval_word;
    let n=4;let top=16*n;let a=eval_word(&[1,2,3],top).unwrap();let b=eval_word(&[2,0,5],top).unwrap();
    let mut values=vec![F::ZERO;top*18];
    for i in 0..top{values[i*18]=F::from_u32(a[i]);values[i*18+1]=F::from_u32(b[i]);}
    let prover=IndexedMmcs::make(Some(0),None,None);
    let (cap,data)=prover.commit(vec![RowMajorMatrix::new(values.clone(),18)]);
    values[10*18]+=F::ONE;
    let (_,other)=prover.commit(vec![RowMajorMatrix::new(values,18)]);
    let mut c=AuthenticatedMainCollector::new(cap,top,16,3).unwrap();
    for indices in [&[0,1,2,3,4,5][..],&[4,5,6,7,8,9][..]]{
        let (rows,proof)=prover.open_multi_batch(indices,&data);c.append(indices,&rows,&proof).unwrap();
    }
    assert_eq!(c.rows.len(),10);assert_eq!(c.batches,2);
    let (rows,proof)=prover.open_multi_batch(&[10,11],&other);
    assert!(c.append(&[10,11],&rows,&proof).is_err());
    assert_eq!(c.rows.len(),10);assert_eq!(c.batches,2);
    let cand=c.decode(n,0,top).unwrap().unwrap();
    let expected=crate::fast_rs_native::recover_main(n,top,|i|Ok([a[i],b[i]])).unwrap().unwrap();
    assert_eq!(cand.columns,expected.columns);
}

#[test]
fn fast_rs_native_distinct_authenticated_read_labels(){
    use p3_field::PrimeCharacteristicRing;
    use p3_matrix::dense::RowMajorMatrix;
    // Real indexed salted MMCS, same cap, two legitimate opening labels.
    // This validates the premise of the abstract two-challenge counterexample,
    // not an attack on a native prover's acceptance operator.
    let top=64;let dims=[Dimensions{height:top,width:18}];
    let mut values=vec![F::ZERO;top*18];
    values[18]=F::ONE;
    let prover=IndexedMmcs::make(Some(0),None,None);
    let (cap,data)=prover.commit(vec![RowMajorMatrix::new(values,18)]);
    let verifier=IndexedMmcs::make(Some(0),None,None);
    let mut labels=Vec::new();
    for i in [0usize,1]{
        let (rows,proof)=prover.open_multi_batch(&[i],&data);
        verifier.verify_multi_batch(&cap,&dims,&[i],&rows,&proof).unwrap();
        labels.push([rows[0][0][0].as_canonical_u32(),rows[0][0][1].as_canonical_u32()]);
    }
    assert_eq!(labels,vec![[0,0],[1,0]]);
    // In toy coherent challenge state |+>, C=|+><+|, P=I.
    // Copying these distinct labels dephases the two positions.
    // Tr[(I-C) rho_read]=1/2, and defect Gram=(1/2) I.
    assert_ne!(labels[0],labels[1]);
}
