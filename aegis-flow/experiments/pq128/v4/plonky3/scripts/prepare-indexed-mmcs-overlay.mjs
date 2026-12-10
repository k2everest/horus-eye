// Isolated exact source anchors for crates.io 0.8.0. No registry edits.
import {cpSync,existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {createHash} from 'node:crypto';
const edits={
  "commit/src/mmcs.rs": [
    [
      "pub trait Mmcs<T: Send + Sync + Clone>: Clone {",
      "pub trait Mmcs<T: Send + Sync + Clone>: Clone {\n    // Aegis overlay: explicit caller-owned scope, legacy default unchanged.\n    fn with_slot<R>(&self, _slot: u32, f: impl FnOnce(&Self) -> R) -> R { f(self) }\n    fn with_input_slot<R>(&self, _ordinal: usize, _count: usize, f: impl FnOnce(&Self) -> R) -> R { f(self) }\n"
    ]
  ],
  "commit/src/adapters/extension_mmcs.rs": [
    [
      "    type ProverData<M> = InnerMmcs::ProverData<FlatMatrixView<F, EF, M>>;",
      "    fn with_slot<R>(&self, slot: u32, f: impl FnOnce(&Self) -> R) -> R {\n        self.inner.with_slot(slot, |inner| f(&Self::new(inner.clone())))\n    }\n    type ProverData<M> = InnerMmcs::ProverData<FlatMatrixView<F, EF, M>>;"
    ]
  ],
  "commit/src/pcs/univariate.rs": [
    [
      "    /// Open each requested commitment, matrix and point in caller order.",
      "    fn commit_at(\n        &self,\n        _slot: u32,\n        evaluations: impl IntoIterator<Item = (Self::Domain, RowMajorMatrix<Val<Self::Domain>>)>,\n    ) -> Result<(Self::Commitment, Self::ProverData), Self::ProverError> {\n        self.commit(evaluations)\n    }\n\n    /// Open each requested commitment, matrix and point in caller order."
    ]
  ],
  "fri/src/two_adic_pcs.rs": [
    [
      "    fn commit(\n        &self,\n        evaluations: impl IntoIterator<Item = (Self::Domain, RowMajorMatrix<Val>)>,\n    ) -> Result<(Self::Commitment, Self::ProverData), Self::ProverError> {",
      "    fn commit(\n        &self,\n        evaluations: impl IntoIterator<Item = (Self::Domain, RowMajorMatrix<Val>)>,\n    ) -> Result<(Self::Commitment, Self::ProverData), Self::ProverError> {\n        Pcs::<Challenge, Challenger>::commit_at(self, 0, evaluations)\n    }\n\n    fn commit_at(\n        &self,\n        slot: u32,\n        evaluations: impl IntoIterator<Item = (Self::Domain, RowMajorMatrix<Val>)>,\n    ) -> Result<(Self::Commitment, Self::ProverData), Self::ProverError> {"
    ],
    [
      "            self.mmcs.commit(ldes),",
      "            self.mmcs.with_slot(slot, |mmcs| mmcs.commit(ldes)),"
    ],
    [
      "        Ok(self.mmcs.commit(ldes))",
      "        Ok(self.mmcs.with_slot(3, |mmcs| mmcs.commit(ldes)))"
    ]
  ],
  "fri/src/hiding_pcs.rs": [
    [
      "    fn commit(\n        &self,\n        evaluations: impl IntoIterator<Item = (Self::Domain, RowMajorMatrix<Val>)>,\n    ) -> Result<(Self::Commitment, Self::ProverData), Self::ProverError> {",
      "    fn commit(\n        &self,\n        evaluations: impl IntoIterator<Item = (Self::Domain, RowMajorMatrix<Val>)>,\n    ) -> Result<(Self::Commitment, Self::ProverData), Self::ProverError> {\n        Pcs::<Challenge, Challenger>::commit_at(self, 0, evaluations)\n    }\n\n    fn commit_at(\n        &self,\n        slot: u32,\n        evaluations: impl IntoIterator<Item = (Self::Domain, RowMajorMatrix<Val>)>,\n    ) -> Result<(Self::Commitment, Self::ProverData), Self::ProverError> {"
    ],
    [
      "Pcs::<Challenge, Challenger>::commit(&self.inner, randomized_evaluations)?",
      "Pcs::<Challenge, Challenger>::commit_at(&self.inner, slot, randomized_evaluations)?"
    ],
    [
      "Pcs::<Challenge, Challenger>::commit(&self.inner, padded_evals)?",
      "Pcs::<Challenge, Challenger>::commit_at(&self.inner, 1, padded_evals)?"
    ],
    [
      "Pcs::<Challenge, Challenger>::commit(&self.inner, random_input_vals)?",
      "Pcs::<Challenge, Challenger>::commit_at(&self.inner, 4, random_input_vals)?"
    ]
  ],
  "fri/src/prover.rs": [
    [
      "let (commit, prover_data) = params.mmcs.commit_matrix(leaves);",
      "let (commit, prover_data) = params.mmcs.with_slot(5 + data.len() as u32, |mmcs| mmcs.commit_matrix(leaves));"
    ],
    [
      "let (opened_rows, opening_proof) = config.mmcs.open_multi_batch(&group_indices, commit);",
      "let (opened_rows, opening_proof) = config.mmcs.with_slot(5 + i as u32, |mmcs| mmcs.open_multi_batch(&group_indices, commit));"
    ],
    [
      "    prover_data_with_opening_points\n        .iter()\n        .map(\n            |OpeningRequest {\n                 prover_data: data, ..\n             }| {",
      "    prover_data_with_opening_points\n        .iter()\n        .enumerate()\n        .map(\n            |(ordinal, OpeningRequest {\n                 prover_data: data, ..\n             })| {"
    ],
    [
      "let (opened_values, opening_proof) = mmcs.open_multi_batch(&reduced_indices, data);",
      "let (opened_values, opening_proof) = mmcs.with_input_slot(ordinal, prover_data_with_opening_points.len(), |scoped| scoped.open_multi_batch(&reduced_indices, data));"
    ]
  ],
  "fri/src/verifier.rs": [
    [
      "            .verify_multi_batch(\n                commit,\n                dims,\n                &group_indices_by_round[round],\n                &rows_by_round[round],\n                &opening.opening_proof,\n            )",
      "            .with_slot(5 + round as u32, |mmcs| mmcs.verify_multi_batch(\n                commit,\n                dims,\n                &group_indices_by_round[round],\n                &rows_by_round[round],\n                &opening.opening_proof,\n            ))"
    ],
    [
      "            .verify_multi_batch(\n                batch_commit,\n                &batch_dims,\n                &reduced_indices,\n                &batch_opening.opened_values,\n                &batch_opening.opening_proof,\n            )",
      "            .with_input_slot(batch, commitments_with_opening_points.len(), |mmcs| mmcs.verify_multi_batch(\n                batch_commit,\n                &batch_dims,\n                &reduced_indices,\n                &batch_opening.opened_values,\n                &batch_opening.opening_proof,\n            ))"
    ]
  ],
  "batch-stark/src/prover.rs": [
    [
      ".commit(main_commit_inputs)",
      ".commit_at(0, main_commit_inputs)"
    ],
    [
      "pcs.commit(permutation_commit_inputs)",
      "pcs.commit_at(2, permutation_commit_inputs)"
    ]
  ]
};
function apply(s,pairs){for(const [a,b] of pairs){if(s.split(a).length!==2)throw Error("NONUNIQUE: "+a.slice(0,100));s=s.replace(a,b);}return s;}
const registry=join(process.env.CARGO_HOME||join(homedir(),'.cargo'),'registry','src');
const out=resolve(process.argv[2]||'work/pq128-indexed-mmcs-overlay');
if(existsSync(out))throw Error('OVERLAY_EXISTS');
const roots={};
for(const crate of ['commit','fri','batch-stark']){
 const name='p3-'+crate+'-0.8.0';
 const sources=readdirSync(registry).map(d=>join(registry,d,name)).filter(d=>existsSync(join(d,'Cargo.toml')));
 if(sources.length!==1)throw Error('PINNED_PACKAGE_MISSING '+name);
 roots[crate]=sources[0];
}
const patched=[];
for(const [path,pairs] of Object.entries(edits)){
 const [crate,...rest]=path.split('/');const source=readFileSync(join(roots[crate],...rest),'utf8');
 const result=apply(source,pairs);patched.push({path,result,source});
}
mkdirSync(out,{recursive:true});
for(const [crate,root] of Object.entries(roots))cpSync(root,join(out,'p3-'+crate+'-0.8.0'),{recursive:true});
const hash=s=>createHash('sha256').update(s).digest('hex');
for(const {path,result} of patched){const [crate,...rest]=path.split('/');writeFileSync(join(out,'p3-'+crate+'-0.8.0',...rest),result);}
writeFileSync(join(out,'manifest.json'),JSON.stringify({profile:'AEGIS_INDEXED_MMCS_OVERLAY_V1',sources:patched.map(x=>({path:x.path,original:hash(x.source),patched:hash(x.result)})),pq128:false},null,2));
