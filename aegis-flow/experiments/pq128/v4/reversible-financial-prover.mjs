// Research-only gate stream for the complete Boolean transfer and the two
// pre-hiding WiredAir trace columns. The Plonky3 proof backend is separate.
import {bitCircuitPublicProgramBinary,bitInputLayout} from '../constraints/bit-circuit.mjs';
import {compileTransferConstraints512,loadTransferInputBits512,assignTransferConstraints512,
  checkTransferConstraints512} from '../constraints/transfer.mjs';
import {native512Fixture} from '../native/fixtures.mjs';
import {financialStatementDigest512} from '../financial/relation.mjs';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';

const plans=new WeakMap();
const MAGIC=Buffer.from('AEGIS_V4_BOOLEAN_PROGRAM_V2\0','ascii');
const START=MAGIC.length+8+64, STRIDE=13;

// Only the independently pinned public statement can select the gate tape.
export function compileReversibleTransfer512(options){
  const relation=compileTransferConstraints512(options);
  const {circuit,statement_digest}=relation;
  const bytes=bitCircuitPublicProgramBinary(circuit,{financialStatementDigest512:statement_digest});
  const {gateCount,wireCount}=circuit;
  if(!bytes.subarray(0,MAGIC.length).equals(MAGIC)||bytes.length!==START+STRIDE*gateCount)
    throw Error('INVALID_FINANCIAL_GATE_TAPE');
  const sources=[0,1];
  for(const {first,length} of bitInputLayout(circuit))
    for(let i=0;i<length*8;i++)sources.push(first+i);
  // All non-EQ gates allocate one fresh wire, EQ never overwrites pin 0.
  const equalities=gateCount+sources.length-wireCount;
  const traceRows=2**Math.ceil(Math.log2(Math.max(4096,gateCount+sources.length,wireCount)));
  if(equalities<1||traceRows>2**23)throw Error('UNSUPPORTED_FINANCIAL_GEOMETRY');
  const traceBase=wireCount+2*equalities-1;
  const plan=Object.freeze({
    statementDigest:statement_digest,hashCalls:relation.hashCalls,gateCount,wireCount,
    equalities,traceRows,traceBits:2*traceRows,inputBits:sources.length-2,
    totalBits:traceBase+2*traceRows+1,
  });
  plans.set(plan,{relation,bytes,sources,traceBase});
  return plan;
}

// Lower each public gate to at most three elementary involutions. A callback
// avoids materialising millions of objects. No private input controls the
// gate schedule. Reverse both instruction order and intra-instruction order.
function sweep(plan,reverse,{x,cx,ccx}){
  const {bytes,sources,traceBase}=plans.get(plan);
  const {wireCount:n,gateCount:m,equalities:k}=plan;
  const flag=i=>n+i;
  const prefix=i=>i===0?flag(0):n+k+i-1;
  function gate(i,e){
    const offset=START+STRIDE*i,op=bytes[offset];
    const a=bytes.readUInt32BE(offset+1),b=bytes.readUInt32BE(offset+5);
    const z=bytes.readUInt32BE(offset+9);
    if(op===1)ccx(a,b,z);
    else if(op===2){cx(reverse?b:a,z);cx(reverse?a:b,z);}
    else if(op===3){
      if(reverse){cx(a,z);x(z);}else{x(z);cx(a,z);}
    }else if(op===4){
      const t=flag(e);
      if(reverse){cx(b,t);cx(a,t);x(t);}else{x(t);cx(a,t);cx(b,t);}
      return true;
    }else throw Error('INVALID_BOOLEAN_OPCODE');
    return false;
  }
  function row(i){
    const dst=traceBase+2*i;
    if(i>=m){cx(sources[i-m],dst);return;}
    const p=START+STRIDE*i;
    const a=bytes.readUInt32BE(p+1),b=bytes.readUInt32BE(p+5);
    if(reverse){cx(b,dst+1);cx(a,dst);}else{cx(a,dst);cx(b,dst+1);}
  }
  if(reverse){
    for(let i=m+sources.length-1;i>=0;i--)row(i);
    for(let i=k-1;i>0;i--)ccx(prefix(i-1),flag(i),prefix(i));
    let e=k;
    for(let i=m-1;i>=0;i--)if(gate(i,e-1))e--;
    if(e!==0)throw Error('INVALID_EQUALITY_COUNT');
    x(1);
  }else{
    x(1);
    let e=0;
    for(let i=0;i<m;i++)if(gate(i,e))e++;
    if(e!==k)throw Error('INVALID_EQUALITY_COUNT');
    for(let i=1;i<k;i++)ccx(prefix(i-1),flag(i),prefix(i));
    for(let i=0;i<m+sources.length;i++)row(i);
  }
  return prefix(k-1);
}

// Expose only public wire addresses to external reversible circuit consumers.
export function streamFinancialTrace512(plan,direction,sink){
  if(!plans.has(plan)||!['forward','inverse'].includes(direction))
    throw Error('TRUSTED_FINANCIAL_PLAN_REQUIRED');
  return sweep(plan,direction==='inverse',sink);
}

function execute(plan,witness,target,syntheticDir){
  if(!plans.has(plan)||!(target===0||target===1))throw Error('INVALID_FINANCIAL_EXECUTION');
  const {relation,bytes,traceBase}=plans.get(plan);
  const state=new Uint8Array(plan.totalBits),output=state.length-1;
  const wires=state.subarray(0,plan.wireCount),trace=state.subarray(traceBase,output);
  const counts={X:0,CX:0,CCX:0};
  const valid=i=>Number.isInteger(i)&&i>=0&&i<output;
  const sink={
    x(a){
      if(!valid(a))throw Error('INVALID_X');
      state[a]^=1;counts.X++;
    },
    cx(a,b){
      if(!valid(a)||!valid(b)||a===b)throw Error('INVALID_CX');
      state[b]^=state[a];counts.CX++;
    },
    ccx(a,b,c){
      if(!valid(a)||!valid(b)||!valid(c)||a===b||a===c||b===c)throw Error('INVALID_CCX');
      state[c]^=state[a]&state[b];counts.CCX++;
    },
  };
  let initial,reference;
  try{
    loadTransferInputBits512(relation,witness,wires);
    initial=wires.slice();
    state[output]=target;
    const result=sweep(plan,false,sink);
    // Independent classical comparison is instrumentation outside the circuit.
    reference=assignTransferConstraints512(relation,witness);
    if(!wires.every((v,i)=>v===reference.values[i])||
       Boolean(state[result])!==checkTransferConstraints512(relation,reference))
      throw Error('FINANCIAL_FORWARD_MISMATCH');
    if(syntheticDir){
      if(!state[result])throw Error('INVALID_SYNTHETIC_ASSIGNMENT');
      for(const [name,data] of [['program',bytes],['assignment',wires],['trace',trace]])
        writeFileSync(join(syntheticDir,name),data,{mode:0o600,flag:'wx'});
    }
    // Only the predicate escapes this coherent computation. The assignment
    // and trace are internal, including on the rejection branch.
    state[output]^=state[result];counts.CX++;
    sweep(plan,true,sink);
    if(!wires.every((v,i)=>v===initial[i])||state.subarray(wires.length,output).some(Boolean))
      throw Error('FINANCIAL_WORKSPACE_NOT_RESTORED');
    return Object.freeze({
      target:state[output],gateCounts:Object.freeze(counts),
      totalGates:counts.X+counts.CX+counts.CCX,inputsRestored:true,workspaceClean:true,
      nativeProofGenerated:false,plonky3InternalsReversible:false,pq128Demonstrated:false,
    });
  }finally{
    state.fill(0);initial?.fill(0);reference?.values.fill(0);
  }
}

export function runReversibleTransfer512(plan,witness,target=0){
  return execute(plan,witness,target);
}

// The native lab can receive only freshly generated synthetic test inputs.
export function prepareSyntheticTrace512(directory){
  const {statement,witness}=native512Fixture({leafCount:1,value:'100',outputValue:'99',fee:'1'});
  const plan=compileReversibleTransfer512({statement,expectedStatementDigest:financialStatementDigest512(statement)});
  if(plan.hashCalls!==6||plan.gateCount!==3_062_634||plan.traceRows!==4_194_304)
    throw Error('UNEXPECTED_SYNTHETIC_PROGRAM');
  const report=execute(plan,witness,0,directory);
  return {plan,report};
}
