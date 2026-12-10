import test from 'node:test';
import {plan} from './rrbr-full-raw-history.mjs';
function req(x,e){if(!x)throw Error(e);}
function historyChecks(){let n=0;for(let f=1;f<=24;f++){let p=plan(f);req(p.rounds===f+5&&p.blocks===32*(f+5)+320&&p.bytes===64*p.blocks+13*p.rounds,"GEOMETRY");n++;let addresses=new Set();for(let i=0;i<p.rounds;i++){for(let j=0;j<p.sizes[i];j++){let key=i+":"+j;req(!addresses.has(key),"ADDRESS");addresses.add(key);n++;}}}return n;}
test('full raw history geometry and coordinate counts',()=>req(historyChecks()===21144,'CHECK_COUNT'));
