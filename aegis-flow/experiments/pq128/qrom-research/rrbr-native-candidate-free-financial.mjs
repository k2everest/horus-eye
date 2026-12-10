// Reference-only candidate-free financial extraction interface. Currently
// bounded decoder cannot handle native financial N=2^26 or min rows=4096.
// Explicitly reject unsupported geometry, never treat as no valid witness.
import {decodeMain} from './rrbr-native-knowledge-decoder.mjs';
import {recoverFinancialFromDecodedMain} from './rrbr-financial-snapshot-decoder.mjs';
export function recoverFinancialWithoutCandidate({statement,expectedStatementDigest,expectedProgramSha512,snapshot,n}){
 const result=decodeMain({snapshot,n});
 if(result.kind!=='candidate')return {kind:'no_candidate',pq128Demonstrated:false};
 // Existing bridge treats missing as erasure. Convert to the very same
 // fixed zero-completed word used by the state; do not change its metric.
 const completed=snapshot.map(row=>row===null?[0,0]:row.slice());
 try{return recoverFinancialFromDecodedMain({statement,expectedStatementDigest,expectedProgramSha512,snapshot:completed,coefficients:result.coefficients});}
 finally{result.coefficients.forEach(p=>p.fill(0));result.rows.forEach(row=>row.fill(0));completed.forEach(row=>row.fill(0));}
}
