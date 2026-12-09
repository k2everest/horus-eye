// PQ128 RESEARCH ONLY. Rebuild two strictly version-pinned Plonky3 0.8.0
// crates in an isolated workspace, leaving installed Cargo and release
// dependencies untouched. Do not enable in the currency/mainnet backend.
// This patch changes only memory liveness, not mathematical operations.
import {createHash} from 'node:crypto';
import {cpSync,existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';

const registry=join(resolve(process.env.CARGO_HOME??join(homedir(),'.cargo')),'registry','src');
if(!existsSync(registry))throw Error('CARGO_FETCH_REQUIRED');
const directories=readdirSync(registry,{withFileTypes:true}).filter(d=>d.isDirectory());
const root=resolve(process.env.AEGIS_EARLY_DROP_OVERLAY_ROOT??
  'work/pq128-early-drop-memory-overlays');
if(existsSync(root))throw Error('RESEARCH_OVERLAY_EXISTS_REFUSE_OVERWRITE');
mkdirSync(root,{recursive:true});
const sha=s=>createHash('sha256').update(s).digest('hex');
const manifest={schema:'AEGIS_P3_EARLY_DROP_MEMORY_OVERLAYS_V1',
  crates:[],modifies_mainnet_dependencies:false,
  modifies_protocol:false,prover_verified:false,
  measured_native_peak_reduction:false,full_financial_relation_proved:false,
  qrom_knowledge_soundness_proved:false,pq128_demonstrated:false};
function patch(name,file,needle,replacement){
  const candidate=directories.map(d=>join(registry,d.name,name+'-0.8.0'))
    .filter(d=>existsSync(join(d,'Cargo.toml')));
  if(candidate.length!==1)throw Error('UNIQUE_PINNED_CRATE_REQUIRED:'+name);
  const src=candidate[0];
  const cargo=readFileSync(join(src,'Cargo.toml'),'utf8');
  if(!cargo.includes('name = "'+name+'"')||!cargo.includes('version = "0.8.0"'))
    throw Error('PINNED_CARGO_MANIFEST_REQUIRED:'+name);
  const original=readFileSync(join(src,'src',file),'utf8');
  if(original.split(needle).length!==2)throw Error('UPSTREAM_SOURCE_SHAPE_CHANGED:'+name+':'+file);
  const patched=original.replace(needle,replacement);
  const dst=join(root,name+'-0.8.0');
  cpSync(src,dst,{recursive:true,errorOnExist:true,force:false});
  writeFileSync(join(dst,'src',file),patched);
  manifest.crates.push({name,version:'0.8.0',source_file:file,
    original_sha256:sha(original),patched_sha256:sha(patched),
    patch_isolates_original:true,path:dst});
}

patch('p3-batch-stark','prover.rs',
  `            // Flatten extension values to base field and split into degree-bounded chunks.`,
  `            // AEGIS memory-liveness experiment: quotient_values has
            // materialized an owned Vec of extension-field evaluations.
            // Release all prior evaluation-domain matrices BEFORE the
            // quotient Vec is flattened into base field, chunked, and
            // expanded for the FRI/PCS commitment.
            drop(trace_on_quotient_domain);
            drop(permutation_on_quotient_domain);
            drop(preprocessed_on_quotient_domain);
            // Flatten extension values to base field and split into degree-bounded chunks.`);

patch('p3-fri','two_adic_pcs.rs',
  `        let fri_input = reduced_openings.into_iter().rev().flatten().collect_vec();

        let folding: TwoAdicFriFoldingForMmcs<Val, InputMmcs> = TwoAdicFriFolding(PhantomData);`,
  `        let fri_input = reduced_openings.into_iter().rev().flatten().collect_vec();

        // AEGIS memory-liveness experiment: all openings and reduced
        // quotient vectors have been computed and the challenger has
        // observed the same claims. None of these bulky interpolation
        // caches is used by prove_fri or its Merkle query openings.
        // Drop before FRI folding commits allocate their own buffers.
        drop(adjusted_weights);
        drop(inv_denoms);
        drop(coset);
        drop(packed_alpha_powers);

        let folding: TwoAdicFriFoldingForMmcs<Val, InputMmcs> = TwoAdicFriFolding(PhantomData);`);

writeFileSync(join(root,'AEGIS_EARLY_DROP_MANIFEST.json'),JSON.stringify(manifest,null,2)+'\n');
process.stdout.write(JSON.stringify(manifest,null,2)+'\n');
