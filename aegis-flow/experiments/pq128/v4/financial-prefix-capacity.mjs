// Research-only exact PREFIXES of the full six-SHA512 Boolean program.
// Purpose: independently quantify the proof memory scaling by row height.
// A prefix omits financial obligations and NEVER proves a transfer.
// The native verifier accepts the generic V1 Boolean program, not the
// financial V2 program, so it cannot be admitted as a financial receipt.
import {createHash} from 'node:crypto';
const V1=Buffer.from('AEGIS_V4_BOOLEAN_PROGRAM_V1\0','ascii');
const V2=Buffer.from('AEGIS_V4_BOOLEAN_PROGRAM_V2\0','ascii');
const GATE_BYTES=13;
const sha512=b=>createHash('sha512').update(b).digest('hex');
const roundPow2=x=>2**Math.ceil(Math.log2(x));

export function sliceFinancialProgramForResourceStudy(fullProgram,fullWitness,numGates){
  if(!Buffer.isBuffer(fullProgram)||!fullProgram.subarray(0,V2.length).equals(V2))
    throw new TypeError('TRUSTED_FINANCIAL_V2_PUBLIC_PROGRAM_REQUIRED');
  if(!(fullWitness instanceof Uint8Array))
    throw new TypeError('PRIVATE_SYNTHETIC_BOOLEAN_WITNESS_REQUIRED');
  const wireCount=fullProgram.readUInt32BE(V2.length);
  const gateCount=fullProgram.readUInt32BE(V2.length+4);
  if(!Number.isSafeInteger(gateCount)||gateCount<1||gateCount>8_000_000||
     wireCount<2||wireCount>8_388_608||
     fullProgram.length!==V2.length+8+64+gateCount*GATE_BYTES||
     fullWitness.length!==wireCount||fullWitness[0]!==0||fullWitness[1]!==1||
     !Number.isSafeInteger(numGates)||numGates<1||numGates>=gateCount)
    throw new TypeError('BOUNDED_FINANCIAL_PREFIX_REQUIRED');
  const sourceStart=V2.length+8+64;
  let maxWire=1,producedCount=0;
  const produced=new Uint8Array(wireCount);
  for(let i=0;i<numGates;i++){
    const offset=sourceStart+i*GATE_BYTES;
    const op=fullProgram[offset];
    const a=fullProgram.readUInt32BE(offset+1);
    const b=fullProgram.readUInt32BE(offset+5);
    const z=fullProgram.readUInt32BE(offset+9);
    if(op<1||op>4||a>=wireCount||b>=wireCount||z>=wireCount||
       (op===4&&z!==0)||(op===3&&b!==0)||
       (op!==4&&(z<2||produced[z]!==0)))
      throw new Error('CORRUPT_SOURCE_GATE');
    if(op!==4){produced[z]=1;producedCount++;}
    const va=fullWitness[a],vb=fullWitness[b],vz=fullWitness[z];
    if(va>1||vb>1||vz>1)throw new Error('NON_BOOLEAN_SYNTHETIC_WITNESS');
    const correct=op===1?va*vb===vz:op===2?(va^vb)===vz:
      op===3?1-va===vz:va===vb;
    if(!correct)throw new Error('INVALID_PREFIX_GATE_CONSTRAINT');
    maxWire=Math.max(maxWire,a,b,z);
  }
  const prefixWireCount=maxWire+1;
  const prefixProgram=Buffer.alloc(V1.length+8+numGates*GATE_BYTES);
  V1.copy(prefixProgram,0);
  prefixProgram.writeUInt32BE(prefixWireCount,V1.length);
  prefixProgram.writeUInt32BE(numGates,V1.length+4);
  fullProgram.copy(prefixProgram,V1.length+8,
    sourceStart,sourceStart+numGates*GATE_BYTES);
  const witness=Uint8Array.from(fullWitness.subarray(0,prefixWireCount));
  // Match PublicProgram::from_gates_bound EXACTLY. Every non-EQ output
  // replaces one input-only wire slot, while EQ consumes a gate row
  // without creating an output, so (gates + input wires) may exceed
  // max(gates,wire_count) and cross a power-of-two memory boundary.
  const inputWires=prefixWireCount-producedCount;
  const required=numGates+inputWires;
  const rows=roundPow2(Math.max(4096,required,prefixWireCount));
  if(rows>2**23)throw new RangeError('PREFIX_EXCEEDS_BABYBEAR_DOMAIN');
  const publicSummary=Object.freeze({
    schema:'AEGIS_FINANCIAL_PREFIX_RESOURCE_STUDY_V1',
    full_financial_program_sha512:sha512(fullProgram),
    partial_boolean_program_sha512:sha512(prefixProgram),
    full_gate_count:gateCount,partial_gate_count:numGates,
    partial_wire_count:prefixWireCount,partial_input_wire_count:inputWires,
    source_rows_required:required,trace_rows:rows,
    private_witness_included_in_public_summary:false,
    prefix_is_valid_financial_program:false,
    financial_six_sha512_proved:false,
    rbr_knowledge_soundness_proved:false,
    qrom_security_proved:false,pq128_demonstrated:false
  });
  return {prefixProgram,witness,publicSummary};
}

export function prefixMemoryScreen({traceRows,availableMemoryKiB,
  referenceRows=524288,referencePeakKiB=20803644,headroom=1.5}={}){
  if(!Number.isSafeInteger(traceRows)||traceRows<4096||
     !Number.isSafeInteger(availableMemoryKiB)||availableMemoryKiB<0||
     !Number.isSafeInteger(referenceRows)||referenceRows<4096||
     !Number.isSafeInteger(referencePeakKiB)||referencePeakKiB<=0||
     headroom!==1.5)throw new TypeError('CANONICAL_RESOURCE_SCREEN_REQUIRED');
  const projectedKiB=Math.ceil(referencePeakKiB*traceRows/referenceRows);
  const thresholdKiB=Math.ceil(projectedKiB*headroom);
  return Object.freeze({
    schema:'AEGIS_FINANCIAL_PREFIX_MEMORY_SCREEN_V1',
    rows:traceRows,projected_linear_kib:projectedKiB,
    conservative_screen_threshold_kib:thresholdKiB,
    effective_available_kib:availableMemoryKiB,
    can_attempt_prefix_research:availableMemoryKiB>=thresholdKiB,
    model_is_not_peak_memory_upper_bound:true,
    financial_six_sha512_proved:false,pq128_demonstrated:false
  });
}
