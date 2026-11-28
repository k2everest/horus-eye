// Research-only structural patch applied to the exact installed p3-fri 0.8.0.
// Never edit Cargo registry or default proof/release dependencies.
// Fail closed on unrecognized upstream code. Run AFTER cargo fetch.
import {cpSync,existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {createHash} from 'node:crypto';

const crate='p3-fri-0.8.0';
const home=process.env.CARGO_HOME?resolve(process.env.CARGO_HOME):join(homedir(),'.cargo');
const registry=join(home,'registry','src');
if(!existsSync(registry))throw Error('CARGO_REGISTRY_SOURCES_MISSING: cargo fetch first');
const matches=readdirSync(registry,{withFileTypes:true})
  .filter(d=>d.isDirectory()).map(d=>join(registry,d.name,crate))
  .filter(d=>existsSync(join(d,'Cargo.toml')));
if(matches.length!==1)throw Error('EXPECTED_ONE_EXACT_PINNED_P3_FRI_0_8_0');
const source=matches[0];
const output=resolve(process.env.AEGIS_FRI_MEMORY_OVERLAY??
  'work/pq128-fri-memory-overlay/p3-fri-0.8.0');
if(existsSync(output))throw Error('PATCH_OUTPUT_ALREADY_EXISTS: '+output);
const cargo=readFileSync(join(source,'Cargo.toml'),'utf8');
if(!cargo.includes('name = "p3-fri"')||!cargo.includes('version = "0.8.0"'))
  throw Error('UNSUPPORTED_P3_FRI_PACKAGE');
const originalHiding=readFileSync(join(source,'src','hiding_pcs.rs'),'utf8');
const originalTwoAdic=readFileSync(join(source,'src','two_adic_pcs.rs'),'utf8');

function replaceBounded(src,from,to,replacement,label,scope=0,consumeEnd=false){
  const start=src.indexOf(from,scope);
  if(start<0||src.indexOf(from,start+from.length)>=0)
    throw Error('PINNED_SOURCE_MISMATCH_START: '+label);
  const finish=src.indexOf(to,start+from.length);
  if(finish<0)throw Error('PINNED_SOURCE_MISMATCH_END: '+label);
  // Hiding changes retain the following PCS commit statement. The FRI
  // denominator expression must also consume the original closing '),'.
  return src.slice(0,start)+replacement+src.slice(finish+(consumeEnd?to.length:0));
}
// Preflight hiding budget BEFORE consuming randomness, then stream each
// randomized matrix to inner PCS instead of retaining all matrices.
const oldPrivateStart='        let randomized_evaluations: Vec<(Self::Domain, RowMajorMatrix<Val>)> =';
const nextCommit='        let (commitment, data) =';
let hiding=replaceBounded(originalHiding,oldPrivateStart,nextCommit,[
  '        // AEGIS research: no temporary Vec of randomized matrices.',
  '        let randomized_evaluations = evaluations.into_iter().map(|(domain, mat)| {',
  '            let _span = info_span!("randomize polys").entered();',
  '            let mat_width = mat.width();',
  '            let mut randomized = mat.with_random_cols(',
  '                mat_width + 2 * self.num_random_codewords,',
  '                &mut *self.rng.lock(),',
  '            );',
  '            randomized.width = mat_width + self.num_random_codewords;',
  '            (domain, randomized)',
  '        });',
  '',
  ''
].join('\n'),'hiding-private-random-matrices');
// Likewise, do not keep all public zero-padded preprocessors in RAM.
hiding=replaceBounded(hiding,'        let padded_evals = evaluations',nextCommit,[
  '        // AEGIS research: zero-padding generated lazily.',
  '        let padded_evals = evaluations.into_iter().map(|(domain, mat)| {',
  '            let width = mat.width();',
  '            let mut padded = mat.with_zero_cols(width);',
  '            padded.width = width;',
  '            (domain, padded)',
  '        });',
  '',
  ''
].join('\n'),'hiding-public-zero-padding');
const inverseFunction=originalTwoAdic.indexOf('fn compute_inverse_denominators');
if(inverseFunction<0)throw Error('PINNED_INVERSE_FUNCTION_MISSING');
const invReplacement=[
  '                {',
  '                    // AEGIS research: parallel chunked Montgomery',
  '                    // inversion, with only the output Vec allocated.',
  '                    let xs = &coset[..(1 << log_height)];',
  '                    let mut result = EF::zero_vec(xs.len());',
  '                    const CHUNK: usize = 1024;',
  '                    result.par_chunks_mut(CHUNK).enumerate().for_each(|(k, out)| {',
  '                        let x_chunk = &xs[k * CHUNK..k * CHUNK + out.len()];',
  '                        let mut product = EF::ONE;',
  '                        for (i, &x) in x_chunk.iter().enumerate() {',
  '                            out[i] = product;',
  '                            product *= z - x;',
  '                        }',
  '                        assert!(product != EF::ZERO, "zero FRI denominator");',
  '                        let mut inverse = product.inverse();',
  '                        for (i, &x) in x_chunk.iter().enumerate().rev() {',
  '                            out[i] *= inverse;',
  '                            inverse *= z - x;',
  '                        }',
  '                    });',
  '                    result',
  '                },'].join('\n');
const twoAdic=replaceBounded(originalTwoAdic,
  '                batch_multiplicative_inverse(', '                ),',
  invReplacement,'pcs-batch-inverse',inverseFunction,true);
if(originalHiding===hiding||originalTwoAdic===twoAdic)
  throw Error('PATCHED_SOURCE_UNCHANGED');
mkdirSync(resolve(output,'..'),{recursive:true});
cpSync(source,output,{recursive:true,force:false});
writeFileSync(join(output,'src','hiding_pcs.rs'),hiding);
writeFileSync(join(output,'src','two_adic_pcs.rs'),twoAdic);
const sha=s=>createHash('sha256').update(s).digest('hex');
const manifest={
 schema:'AEGIS_P3_FRI_STRUCTURAL_MEMORY_PATCH_V1',
 pinned_source:'crates.io/p3-fri/0.8.0',
 upstream_hiding_sha256:sha(originalHiding),patched_hiding_sha256:sha(hiding),
 upstream_two_adic_sha256:sha(originalTwoAdic),patched_two_adic_sha256:sha(twoAdic),
 overlay_path:output,
 changes:['stream-hiding-and-public-padding-to-inner-PCS',
   'memory-reduced-inverse-denominators-with-identical-algebra'],
 protocol_or_parameters_changed:false,finite_field_changed:false,
 source_original_untouched:true,proof_verified:false,
 rss_reduction_measured:false,pq128_demonstrated:false,
 production_ready:false
};
writeFileSync(join(output,'AEGIS_PATCH_MANIFEST.json'),
  JSON.stringify(manifest,null,2)+'\n');
process.stdout.write(JSON.stringify(manifest,null,2)+'\n');
