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
