//! Independent database-only indexed CheckIO and top-down extraction.
//! No SHA512, prover data, RNG or oracle calls in this module.
use crate::{F,SALT_ELEMS};
use p3_field::{PrimeCharacteristicRing,RawDataSerializable};
use p3_matrix::Dimensions;
use std::collections::{BTreeMap,BTreeSet};
pub(crate) type D=[u64;8];
type Key=(u32,bool,Vec<u64>);
type Event=(u32,bool,Vec<u64>,D);
pub(crate) struct Database {
    forward:BTreeMap<Key,D>,
    reverse:BTreeMap<D,Key>,
}
impl Database{
    pub(crate) fn new(events:&[Event])->Result<Self,&'static str>{
        let mut db=Self{forward:BTreeMap::new(),reverse:BTreeMap::new()};
        for (slot,node,words,digest) in events{
            if *slot>=29 || (*node && words.len()!=16){return Err("invalid indexed record");}
            let key=(*slot,*node,words.clone());
            if let Some(old)=db.forward.insert(key.clone(),*digest){if old!=*digest{return Err("not a function");}}
            if let Some(old)=db.reverse.insert(*digest,key.clone()){if old!=key{return Err("collision");}}
        }
        Ok(db)
    }
    fn lookup(&self,s:u32,node:bool,words:Vec<u64>)->Result<D,&'static str>{
        self.forward.get(&(s,node,words)).copied().ok_or("missing CheckIO record")
    }
    fn inverse(&self,s:u32,node:bool,d:D,count:usize)->Result<&[u64],&'static str>{
        let (slot,kind,words)=self.reverse.get(&d).ok_or("missing reverse record")?;
        if *slot!=s||*kind!=node||words.len()!=count{return Err("wrong reverse type/slot/width");}
        Ok(words)
    }
    fn children(&self,s:u32,d:D)->Result<(D,D),&'static str>{
        let w=self.inverse(s,true,d,16)?;
        Ok((w[..8].try_into().unwrap(),w[8..].try_into().unwrap()))
    }
}
fn geometry(cap:&[D],dims:&[Dimensions])->Result<(usize,usize),&'static str>{
    let max=dims.iter().map(|d|d.height).max().ok_or("empty dimensions")?;
    if !max.is_power_of_two()||max>(1usize<<27)||cap.len()!=max.min(8)||
        dims.iter().any(|d|!d.height.is_power_of_two()||d.height<cap.len()||d.width==0||d.width>1<<20){
        return Err("unsupported indexed geometry");
    }
    Ok((max,(max/cap.len()).ilog2() as usize))
}
fn group_words(dims:&[Dimensions],height:usize,rows:&[Vec<F>],salts:&[Vec<F>])->Vec<u64>{
    F::into_u64_stream(dims.iter().enumerate().filter(|(_,d)|d.height==height)
        .flat_map(|(i,_)|rows[i].iter().chain(salts[i].iter()).copied())).into_iter().collect()
}
fn decode_group(db:&Database,s:u32,digest:D,dims:&[Dimensions],height:usize)
 ->Result<Vec<(usize,Vec<F>,Vec<F>)>,&'static str>{
    let group:Vec<_>=dims.iter().enumerate().filter(|(_,d)|d.height==height).collect();
    let count=group.iter().try_fold(0usize,|n,(_,d)|n.checked_add(d.width)?.checked_add(SALT_ELEMS)).ok_or("width overflow")?;
    if count==0{return Err("missing group");}
    let words=db.inverse(s,false,digest,count.div_ceil(2))?;
    let bytes:Vec<u8>=words.iter().flat_map(|w|w.to_le_bytes()).collect();
    if bytes[count*4..].iter().any(|&b|b!=0){return Err("noncanonical leaf padding");}
    let fields=bytes[..count*4].chunks_exact(4).map(|b| {
        let f=postcard::from_bytes::<F>(b).map_err(|_|"invalid field word")?;
        if postcard::to_allocvec(&f).map_err(|_|"field encode")?!=b{return Err("noncanonical field word");}
        Ok(f)
    }).collect::<Result<Vec<_>,&'static str>>()?;
    // Bind inverse to the actual native serialization, including odd padding.
    if F::into_u64_stream(fields.iter().copied()).into_iter().collect::<Vec<_>>()!=words{return Err("leaf serialization mismatch");}
    let mut offset=0;
    Ok(group.into_iter().map(|(i,d)|{
        let row=fields[offset..offset+d.width].to_vec();offset+=d.width;
        let salt=fields[offset..offset+SALT_ELEMS].to_vec();offset+=SALT_ELEMS;
        (i,row,salt)
    }).collect())
}
/// Independent bottom-up verification using ONLY D, public request and supplied
/// opening. Shared pruned siblings consumed in native increasing frontier order.
fn check_io(db:&Database,s:u32,cap:&[D],dims:&[Dimensions],indices:&[usize],
    rows:&[Vec<Vec<F>>],salts:&[Vec<Vec<F>>],siblings:&[D])->Result<(),&'static str>{
    let (max,depth)=geometry(cap,dims)?;
    if indices.is_empty()||rows.len()!=indices.len()||salts.len()!=indices.len(){return Err("query count");}
    let mut seen=BTreeMap::new();
    let mut reps=BTreeMap::new();
    for (q,&i) in indices.iter().enumerate(){
        if i>=max||rows[q].len()!=dims.len()||salts[q].len()!=dims.len(){return Err("query geometry");}
        for (m,d) in dims.iter().enumerate(){
            if rows[q][m].len()!=d.width||salts[q][m].len()!=SALT_ELEMS{return Err("row/salt width");}
            let k=(m,i/(max/d.height));let v=(&rows[q][m],&salts[q][m]);
            if let Some(old)=seen.insert(k,v){if old!=v{return Err("inconsistent projected row");}}
        }
        reps.entry(i).or_insert(q);
    }
    let mut frontier=BTreeMap::new();
    for (&i,&q) in &reps{
        frontier.insert(i,(db.lookup(s,false,group_words(dims,max,&rows[q],&salts[q]))?,q));
    }
    let mut boundary=siblings.iter();
    for l in 0..depth{
        let parents:BTreeSet<_>=frontier.keys().map(|i|i>>1).collect();
        let mut next=BTreeMap::new();
        for parent in parents{
            let left=frontier.get(&(2*parent));let right=frontier.get(&(2*parent+1));
            let q=left.or(right).ok_or("empty parent")?.1;
            let a=match left{Some(x)=>x.0,None=>*boundary.next().ok_or("short siblings")?};
            let b=match right{Some(x)=>x.0,None=>*boundary.next().ok_or("short siblings")?};
            let mut d=db.lookup(s,true,a.into_iter().chain(b).collect())?;
            let h=max>>(l+1);
            if dims.iter().any(|m|m.height==h){
                let g=db.lookup(s,false,group_words(dims,h,&rows[q],&salts[q]))?;
                d=db.lookup(s,true,d.into_iter().chain(g).collect())?;
            }
            next.insert(parent,(d,q));
        }
        frontier=next;
    }
    if boundary.next().is_some()||frontier.iter().any(|(&i,(d,_))|cap.get(i)!=Some(d)){return Err("cap/boundary mismatch");}
    Ok(())
}
/// Top-down extraction of one matrix row, only traversing as far as its
/// injection height. No opening values, sibling proof or query history input.
pub(crate) fn extract_row(db:&Database,s:u32,cap:&[D],dims:&[Dimensions],matrix:usize,row:usize)
 ->Result<(Vec<F>,Vec<F>),&'static str>{
    let (max,depth)=geometry(cap,dims)?;
    let target=dims.get(matrix).ok_or("matrix index")?;
    if row>=target.height{return Err("row index");}
    let target_level=(max/target.height).ilog2() as usize;
    let index=row.checked_mul(max/target.height).ok_or("index overflow")?;
    let mut digest=*cap.get(index>>depth).ok_or("cap index")?;
    for l in (target_level..=depth).rev(){
        let h=max>>l;
        if l==0{
            return decode_group(db,s,digest,dims,h)?.into_iter().find(|(i,_,_)|*i==matrix)
                .map(|(_,v,t)|(v,t)).ok_or("matrix missing");
        }
        if dims.iter().any(|d|d.height==h){
            let (tree,group)=db.children(s,digest)?;
            if l==target_level{
                return decode_group(db,s,group,dims,h)?.into_iter().find(|(i,_,_)|*i==matrix)
                    .map(|(_,v,t)|(v,t)).ok_or("matrix missing");
            }
            digest=tree;
        }
        let (left,right)=db.children(s,digest)?;
        digest=if (index>>(l-1))&1==0{left}else{right};
    }
    Err("unreachable matrix")
}
/// Deterministic partial-oracle completion on collision-free database.
/// Shape failures remain errors; missing/ill-typed paths get a fixed zero row.
pub(crate) fn completed_row(db:&Database,s:u32,cap:&[D],dims:&[Dimensions],matrix:usize,row:usize)
 ->Result<Vec<F>,&'static str>{
    geometry(cap,dims)?;
    let d=dims.get(matrix).ok_or("matrix index")?;
    if row>=d.height{return Err("row index");}
    Ok(extract_row(db,s,cap,dims,matrix,row).map(|(v,_)|v).unwrap_or_else(|_|vec![F::ZERO;d.width]))
}
pub(crate) fn check_and_extract(db:&Database,s:u32,cap:&[D],dims:&[Dimensions],indices:&[usize],
    rows:&[Vec<Vec<F>>],salts:&[Vec<Vec<F>>],siblings:&[D])->Result<(),&'static str>{
    check_io(db,s,cap,dims,indices,rows,salts,siblings)?;
    let (max,_)=geometry(cap,dims)?;
    for (q,&index) in indices.iter().enumerate(){
        for (m,d) in dims.iter().enumerate(){
            let (row,salt)=extract_row(db,s,cap,dims,m,index/(max/d.height))?;
            if row!=rows[q][m]||salt!=salts[q][m]{return Err("extracted row/salt mismatch");}
        }
    }
    Ok(())
}

/// Bounded lab materialization of a single fixed database's completed words.
/// Matrix-major, row-major, base-field coordinates; no prover data or hash calls.
/// Native polynomial decoding must use the verifier's actual LDE point order.
pub(crate) fn materialize_fixed_words(db:&Database,s:u32,cap:&[D],dims:&[Dimensions],
    max_elements:usize)->Result<Vec<Vec<Vec<F>>>,&'static str>{
    geometry(cap,dims)?;
    let total=dims.iter().try_fold(0usize,|n,d|n.checked_add(d.height.checked_mul(d.width)?))
        .ok_or("materialization overflow")?;
    if total>max_elements{return Err("materialization budget");}
    dims.iter().enumerate().map(|(m,d)|{
        (0..d.height).map(|j|completed_row(db,s,cap,dims,m,j)).collect()
    }).collect()
}

/// Sparse completion of a single E16 main matrix. Missing or ill-typed
/// subtrees default to zero. Position multiplicity matters even if digests repeat.
pub(crate) fn visit_sparse_main(db:&Database,cap:&[D],dims:&[Dimensions],max_visits:usize,
    mut emit:impl FnMut(usize,[F;2])->Result<(),&'static str>)
 ->Result<(usize,[usize;2]),&'static str>{
    let (n,depth)=geometry(cap,dims)?;
    if dims.len()!=1||dims[0].width!=18{return Err("E16 sparse main geometry");}
    let mut stack:Vec<_>=cap.iter().enumerate().rev().map(|(i,&d)|(d,i*(n/cap.len()),depth)).collect();
    let mut visits=0usize;let mut support=[0usize;2];
    while let Some((digest,first,level))=stack.pop(){
        visits=visits.checked_add(1).ok_or("visit overflow")?;
        if visits>max_visits{return Err("sparse visit capacity");}
        if level!=0{
            if let Ok((left,right))=db.children(0,digest){
                stack.push((right,first+(1usize<<(level-1)),level-1));
                stack.push((left,first,level-1));
            }
        }else if let Ok(rows)=decode_group(db,0,digest,dims,n){
            let (_,row,_)=&rows[0];let values=[row[0],row[1]];
            for j in 0..2{support[j]+=usize::from(values[j]!=F::ZERO);}
            if values!=[F::ZERO;2]{emit(first,values)?;}
        }
    }
    Ok((visits,support))
}
