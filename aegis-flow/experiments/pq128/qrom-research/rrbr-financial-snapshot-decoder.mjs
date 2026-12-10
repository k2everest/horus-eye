// Private research only: verify supplied candidates against a fixed typed main snapshot.
import {createHash} from 'node:crypto';
import {compileTransferConstraints512,decodeTransferWitness512} from '../constraints/transfer.mjs';
import {bitCircuitPublicProgramBinary} from '../constraints/bit-circuit.mjs';
import {verifyDecodedMain,recoverCompactTrace} from './rrbr-compact-financial-bridge.mjs';
export function recoverFinancialFromDecodedMain({statement,expectedStatementDigest,expectedProgramSha512,snapshot,coefficients,priorBad}){
 const relation=compileTransferConstraints512({statement,expectedStatementDigest});
 const bytes=bitCircuitPublicProgramBinary(relation.circuit,{financialStatementDigest512:relation.statement_digest});
 if(createHash('sha512').update(bytes).digest('hex')!==expectedProgramSha512)throw Error('INDEPENDENT_PROGRAM_PIN_REQUIRED');
 const start=Buffer.from('AEGIS_V4_BOOLEAN_PROGRAM_V2\0','ascii').length;
 const wireCount=bytes.readUInt32BE(start),count=bytes.readUInt32BE(start+4),gates=[];
 for(let i=0;i<count;i++){const o=start+8+64+13*i;gates.push({op:bytes[o],a:bytes.readUInt32BE(o+1),b:bytes.readUInt32BE(o+5),z:bytes.readUInt32BE(o+9)});}
 const produced=new Set(gates.filter(g=>g.op!==4).map(g=>g.z));
 const n=2**Math.ceil(Math.log2(Math.max(4096,wireCount,count+wireCount-produced.size)));
 let bits,decoded;
 try{decoded=verifyDecodedMain({snapshot,coefficients,n,priorBad});bits=recoverCompactTrace({gates,wireCount,rows:decoded.rows});return decodeTransferWitness512(relation,bits);}
 finally{bits?.fill(0);decoded?.rows.forEach(r=>r.fill(0));}
}
