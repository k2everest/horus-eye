// Generate only the trusted public program for the synthetic six-SHA512 fixture.
import {native512Fixture} from '../native/fixtures.mjs';
import {financialStatementDigest512} from '../financial/relation.mjs';
import {compileOneInOneOut512,writeOneInOneOutPublicProgram512} from './single-transfer-circuit.mjs';
import {resolve} from 'node:path';
const f=native512Fixture({leafCount:1,value:'100',outputValue:'99',fee:'1'});
const digest=financialStatementDigest512(f.statement);
const m=compileOneInOneOut512({statement:f.statement,expectedStatementDigest:digest});
if(m.hash_calls!==6)throw Error('EXPECTED_SIX_SHA512');
console.log(JSON.stringify(writeOneInOneOutPublicProgram512(m,resolve(process.argv[2]))));
