import {native512Fixture} from '../native/fixtures.mjs';
import {financialStatementDigest512} from '../financial/relation.mjs';
import {compileOneInOneOut512} from './single-transfer-circuit.mjs';

// Size the public program using the same power-of-two padding as WiredAir.
export function publicSixSha512Capacity() {
  const {statement}=native512Fixture({leafCount:1,value:'100',outputValue:'99',fee:'1'});
  const manifest=compileOneInOneOut512({
    statement,expectedStatementDigest:financialStatementDigest512(statement),
  });
  const minimumRows=Math.max(4096,manifest.gate_count,manifest.wire_count);
  return {
    sha512_hash_calls:manifest.hash_calls,
    gate_count:manifest.gate_count,
    trace_rows:2**Math.ceil(Math.log2(minimumRows)),
  };
}
