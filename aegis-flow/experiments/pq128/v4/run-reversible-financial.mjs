// Synthetic research only. Native bits and trace are private temporary data.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {prepareSyntheticTrace512} from './reversible-financial-prover.mjs';
import {publicSixSha512Capacity} from './financial-capacity-preflight.mjs';
import {assessSixSha512Memory,readLinuxAvailableMemoryKiB} from './financial-memory-gate.mjs';

const mode=process.argv[2]??'--circuit';
if(process.argv.length>3||!['--circuit','--native-trace','--main-commit','--full-replay'].includes(mode))
  throw Error('USE_--circuit_--native-trace_--main-commit_OR_--full-replay');

function screen(){
  if(process.platform!=='linux')throw Error('LINUX_REQUIRED_FOR_CAPACITY_SCREEN');
  const memory=assessSixSha512Memory({geometry:publicSixSha512Capacity(),...readLinuxAvailableMemoryKiB()});
  // The main and preprocessing LDEs run sequentially. Each needs a
  // 2.5 GiB matrix plus subtree storage. LogUp follows after both.
  const minimum=mode==='--main-commit'?6*1048576:memory.screening_threshold_kib;
  if(memory.available_memory_kib>=minimum)return true;
  console.log(JSON.stringify({mode,available_kib:memory.available_memory_kib,
    required_kib:minimum,status:'not_run_capacity',nativeProofGenerated:false}));
  process.exitCode=78;
  return false;
}

function nativeTest(dir,name,markers,timeout){
  const result=spawnSync('cargo',['test','--release','--locked','--manifest-path',
    fileURLToPath(new URL('./plonky3/Cargo.toml',import.meta.url)),
    'wired_r1cs::tests::'+name,'--','--exact','--ignored','--nocapture'],{
    env:{...process.env,AEGIS_REVERSIBLE_PROGRAM:join(dir,'program'),
      AEGIS_REVERSIBLE_ASSIGNMENT:join(dir,'assignment'),AEGIS_REVERSIBLE_TRACE:join(dir,'trace')},
    encoding:'utf8',timeout,stdio:['ignore','pipe','inherit'],
  });
  if(result.error)throw result.error;
  const lines=result.stdout.split(/\r?\n/);
  if(result.status!==0||!markers.every(marker=>lines.includes(marker)))
    throw Error('NATIVE_REVERSIBLE_TEST_FAILED_OR_SKIPPED');
  for(const marker of markers)console.log(marker);
}

if(mode==='--circuit'){
  console.log(JSON.stringify(prepareSyntheticTrace512()));
}else if(mode==='--native-trace'||screen()){
  const dir=mkdtempSync(join(tmpdir(),'aegis-reversible-synthetic-'));
  try{
    console.log(JSON.stringify(prepareSyntheticTrace512(dir)));
    nativeTest(dir,'native_financial_trace_matches_reversible',[
      'AEGIS_FINANCIAL_TRACE_MATCH_OK rows=4194304',
      'AEGIS_FINANCIAL_PREFIX_REPLAY_OK gates=2048 rows=4096',
    ],900_000);
    if((mode==='--main-commit'||mode==='--full-replay')&&screen()){
      nativeTest(dir,'native_financial_reversible_main_commitment',
        ['AEGIS_MAIN_COMMIT_ROUND_TRIP_OK rows=67108864 width=10 hash_xor_calls=268435440 native_subtrees=8 whole_pcs_compared=false',
         'AEGIS_LOGUP_ROUND_TRIP_OK rows=4194304 width=4 native_transcript_prefix=true'],
        1_800_000);
    }
    if(mode==='--full-replay'&&!process.exitCode&&screen()){
      nativeTest(dir,'native_financial_fixed_coin_replay',
        ['AEGIS_WIRED_REPLAY_OK rows=4194304'],7_200_000);
      console.log(JSON.stringify({mode,fullSyntheticReceiptReplayVerified:true,
        plonky3InternalsReversible:false,pq128Demonstrated:false}));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
}
