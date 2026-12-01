// Research-only staged memory experiment from the REAL six-SHA512 gate
// sequence. A prefix omits most financial constraints and can never satisfy
// full financial admission. No mainnet, PQ128 or ZK authorization.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,isAbsolute} from 'node:path';
import {native512Fixture} from '../native/fixtures.mjs';
import {financialStatementDigest512} from '../financial/relation.mjs';
import {compileOneInOneOut512,writeOneInOneOutPublicProgram512,
  writeOneInOneOutPrivateAssignment512} from './single-transfer-circuit.mjs';
import {sliceFinancialProgramForResourceStudy,prefixMemoryScreen}
  from './financial-prefix-capacity.mjs';
import {readLinuxAvailableMemoryKiB} from './financial-memory-gate.mjs';

const hash=b=>createHash('sha512').update(b).digest('hex');
const rawArgs=process.argv.slice(2);
const mode=rawArgs[0]??'--prepare';
const fraction=rawArgs[1]??'0.125';
const binary=process.env.AEGIS_V4_P3_BINARY;
const profile=process.env.AEGIS_FINANCIAL_PREFIX_PROFILE;
if(!['--prepare','--prove'].includes(mode)||!['0.125','0.25'].includes(fraction))
  throw new TypeError('USAGE: node run-financial-prefix-pilot.mjs --prepare|--prove 0.125|0.25');
if(mode==='--prove'&&(!isAbsolute(binary??'')||!existsSync(binary)||
  !isAbsolute(profile??'')||existsSync(profile)))
  throw new Error('PINNED_BINARY_AND_FRESH_ABSOLUTE_PROFILE_REQUIRED');

const dir=mkdtempSync(join(tmpdir(),'aegis-synthetic-financial-prefix-'));
try{
  const fixture=native512Fixture({leafCount:1,value:'100',outputValue:'99',fee:'1'});
  const digest=financialStatementDigest512(fixture.statement);
  const manifest=compileOneInOneOut512({
    statement:fixture.statement,expectedStatementDigest:digest});
  assert.equal(manifest.hash_calls,6);
  const fullPath=join(dir,'full-financial-public-program.bin');
  const fullWitness=join(dir,'full-financial-private-assignment.bin');
  writeOneInOneOutPublicProgram512(manifest,fullPath);
  writeOneInOneOutPrivateAssignment512(manifest,fixture.witness,fullWitness);
  const fullPublicBytes=readFileSync(fullPath);
  const fullPrivateBytes=readFileSync(fullWitness);
  try{
    const count=Math.floor(manifest.gate_count*Number(fraction));
    const {prefixProgram,witness,publicSummary}=
      sliceFinancialProgramForResourceStudy(fullPublicBytes,fullPrivateBytes,count);
    const partialProgramPath=join(dir,'partial-boolean-V1.bin');
    const partialWitnessPath=join(dir,'partial-private-witness.bin');
    const proofPath=join(dir,'research-prefix-proof.json');
    writeFileSync(partialProgramPath,prefixProgram,{mode:0o600,flag:'wx'});
    writeFileSync(partialWitnessPath,Buffer.from(witness),{mode:0o600,flag:'wx'});
    witness.fill(0);
    const host=readLinuxAvailableMemoryKiB();
    const availableKiB=Math.min(host.availableMemoryKiB,
      host.effectiveLimitKiB??host.availableMemoryKiB);
    const memory=prefixMemoryScreen({
      traceRows:publicSummary.trace_rows,availableMemoryKiB:availableKiB});
    // The inner publicSummary has its own RESOURCE_STUDY schema.
    // Spread it first, then explicitly bind the outer PILOT envelope.
    // Otherwise the spread silently replaces the envelope schema and
    // causes the hosted CI research-artifact contract to reject it.
    const summary={...publicSummary,
      schema:'AEGIS_FINANCIAL_PREFIX_PILOT_V1',
      inner_resource_study_schema:publicSummary.schema,
      fraction,memory,
      full_sha512_proof_executed:false,
      financial_proof_accepted:false,
      pq128_demonstrated:false};
    if(mode==='--prepare'){
      process.stdout.write(JSON.stringify(summary,null,2)+'\n');
      process.exitCode=0;
    }else{
      if(!memory.can_attempt_prefix_research){
        process.stdout.write(JSON.stringify({...summary,
          error:'PREFIX_MEMORY_SCREEN_REJECTED'},null,2)+'\n');
        process.exitCode=78;
      }else{
        const timeFile=join(dir,'native-time.txt');
        const run=spawnSync('/usr/bin/time',[
          '-v','-o',timeFile,'timeout','--signal=TERM','--kill-after=30s',
          '1200s',binary,'prove-wired',partialProgramPath,partialWitnessPath,proofPath
        ],{encoding:'utf8',timeout:1240000,maxBuffer:1024*1024,
          stdio:['ignore','pipe','inherit']});
        const text=existsSync(timeFile)?readFileSync(timeFile,'utf8'):'';
        const metric=name=>{
          const line=text.split('\n').find(l=>l.trimStart().startsWith(name+':'));
          return line?.slice(line.indexOf(name+':')+name.length+1).trim()??null;
        };
        const record={...summary,
          measured_peak_rss_kib:Number(metric('Maximum resident set size (kbytes)')),
          native_wall_clock:metric('Elapsed (wall clock) time (h:mm:ss or m:ss)'),
          native_exit_code:run.status,native_signal:run.signal,
          binary_sha512:hash(readFileSync(binary)),
          partial_native_proof_verified:false};
        if(run.status===0&&existsSync(proofPath)){
          const verdict=spawnSync(binary,[
            'verify-wired',partialProgramPath,proofPath,
            publicSummary.partial_boolean_program_sha512
          ],{encoding:'utf8',timeout:180000,maxBuffer:64*1024});
          try{
            const result=JSON.parse(verdict.stdout??'{}');
            record.partial_native_proof_verified=
              verdict.status===0&&result.valid===true&&
              result.boolean_gate_relations_proved===true&&
              result.cross_row_wire_consistency_proved===true&&
              result.financial_relation_proved===false&&
              result.production_ready===false;
          }catch{}
        }
        writeFileSync(profile,JSON.stringify(record,null,2)+'\n',{mode:0o600,flag:'wx'});
        process.stdout.write(JSON.stringify(record,null,2)+'\n');
        if(!record.partial_native_proof_verified)process.exitCode=1;
      }
    }
  }finally{fullPrivateBytes.fill(0);}
}finally{rmSync(dir,{recursive:true,force:true});}
