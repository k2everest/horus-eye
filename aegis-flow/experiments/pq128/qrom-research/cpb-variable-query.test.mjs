import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixedPositionSuffix,dephasingMask,multiplyMasks,pathDeterminesAnswer} from './cpb-variable-query.mjs';

test('all two-query sets containing a fixed position share the projected suffix',()=>{
  let examined=0;
  for(let logMatrix=3;logMatrix<=6;logMatrix++){
    for(let position=0;position<2**logMatrix;position++){
      const shift=6-logMatrix;
      let reference;
      for(let a=0;a<64;a++)for(let b=a+1;b<64;b++){
        if(Math.floor(a/2**shift)!==position&&Math.floor(b/2**shift)!==position)continue;
        const g=fixedPositionSuffix({logTall:6,logMatrix,capHeight:3,position,queries:[a,b]});
        const h=fixedPositionSuffix({logTall:6,logMatrix,capHeight:3,position,queries:[b,a]});
        assert.deepEqual(g,h);
        const suffix={capIndex:g.capIndex,steps:g.steps};
        if(reference)assert.deepEqual(suffix,reference);else reference=suffix;
        assert.equal(Math.floor(g.selected/2**shift),position);
        assert.equal(g.quantum_cpb_proved,false);examined++;
      }
    }
  }
  assert.ok(examined>8000);
});
test('reject missing coordinate, incompatible cap and out of range query',()=>{
  const x={logTall:6,logMatrix:4,capHeight:3,position:2,queries:[8,9]};
  assert.throws(()=>fixedPositionSuffix({...x,queries:[0,1]}));
  assert.throws(()=>fixedPositionSuffix({...x,capHeight:5}));
  assert.throws(()=>fixedPositionSuffix({...x,queries:[64,8]}));
});
test('measuring query set destroys coherence even for same opened value',()=>{
  const answer=dephasingMask(['value','value']);
  const query=dephasingMask(['set A','set B']);
  assert.deepEqual(answer,[[1,1],[1,1]]);
  assert.deepEqual(query,[[1,0],[0,1]]);
  assert.notDeepEqual(answer,query);
});
test('full path measurement absorbs answer measurement iff path determines answer',()=>{
  const path=['p0','p1','p0'],answer=['a','a','a'];
  assert.equal(pathDeterminesAnswer(path,answer),true);
  assert.equal(pathDeterminesAnswer(path,['a','a','b']),false);
  const p=dephasingMask(path),a=dephasingMask(answer);
  assert.deepEqual(multiplyMasks(p,a),multiplyMasks(a,p));
  assert.deepEqual(multiplyMasks(p,a),p);
});
