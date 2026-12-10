//! Test-only adapter to PR34 immutable indexed database.
use crate::{indexed_database_extraction::{completed_row,Database,D},fast_rs_native::{recover_main,MainCandidate}};
use p3_field::PrimeField32;
use p3_matrix::Dimensions;
pub(crate) fn decode_indexed_main(db:&Database,cap:&[D],dims:&[Dimensions],n:usize,max_points:usize)
 ->Result<Option<MainCandidate>,&'static str>{
    if dims.len()!=1||dims[0].width!=18||dims[0].height!=n.checked_mul(16).ok_or("height")?{
        return Err("E16 main geometry");
    }
    recover_main(n,max_points,|i|{
        let row=completed_row(db,0,cap,dims,0,i)?;
        Ok([row[0].as_canonical_u32(),row[1].as_canonical_u32()])
    })
}
#[test]
fn fast_rs_native_empty_indexed_database(){
    let db=Database::new(&[]).unwrap();let cap=[[0u64;8];8];
    let dims=[Dimensions{height:64,width:18}];
    let c=decode_indexed_main(&db,&cap,&dims,4,64).unwrap().unwrap();
    // The deterministic zero completion has a polynomial candidate.
    // It is NOT a valid financial witness (constant pin one fails).
    assert_eq!(c.columns,[vec![0;4],vec![0;4]]);
    assert!(decode_indexed_main(&db,&cap,&dims,4,32).is_err());
}

/// Knowledge-witness filter, not a no-polynomial-candidate assertion.
/// Pin one forces the first trace polynomial to be nonzero.
pub(crate) fn decode_sparse_financial_main(db:&Database,cap:&[D],dims:&[Dimensions],
    n:usize,max_points:usize,max_visits:usize)
 ->Result<Option<MainCandidate>,&'static str>{
    use crate::indexed_database_extraction::visit_sparse_main;
    let top=n.checked_mul(16).ok_or("height")?;
    if !n.is_power_of_two()||n<2||top>1<<26||top>max_points||
        dims.len()!=1||dims[0].width!=18||dims[0].height!=top{return Err("sparse main capacity/geometry");}
    let (_,support)=visit_sparse_main(db,cap,dims,max_visits,|_,_|Ok(()))?;
    let k=7*top/32;
    if support[0]<top-k-2*n{return Ok(None);}
    let mut words=vec![[0u32;2];top];
    visit_sparse_main(db,cap,dims,max_visits,|i,v|{
        words[i]=v.map(|x|x.as_canonical_u32());Ok(())
    })?;
    let mut c=recover_main(n,max_points,|i|Ok(words[i]))?;
    if c.as_ref().is_some_and(|v|v.columns[0].iter().all(|&x|x==0)){c=None;}
    Ok(c)
}
#[test]
fn fast_rs_native_sparse_empty_filter(){
    let db=Database::new(&[]).unwrap();let cap=[[0u64;8];8];
    let dims=[Dimensions{height:64,width:18}];
    assert!(decode_sparse_financial_main(&db,&cap,&dims,4,64,8).unwrap().is_none());
    assert!(decode_sparse_financial_main(&db,&cap,&dims,4,64,7).is_err());
    assert!(decode_sparse_financial_main(&db,&cap,&dims,4,32,8).is_err());
}
