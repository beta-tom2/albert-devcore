import { test } from 'node:test';
import assert from 'node:assert/strict';
import { historyHints } from '../lib/history.mjs';

function run(focus, events, extra = [], options = {}) {
  const paths = new Set([focus,...events.flat(),...extra]);
  const git = (...args) => args.includes('log')
    ? events.flatMap((files, i) => ['\x01' + (2000 - i), ...files.flatMap(path=>['M',path])])
    : ['false\n' + '1'.repeat(40)];
  return historyHints(git, [...paths].map(path=>({path})), new Set([focus]), undefined, options);
}

test('a same-module test has its own evidence even before the first joint edit', () => {
  const result = run('packages/app/src/cart.ts', [['packages/app/src/cart.ts']],
    ['packages/app/test/cart.spec.ts', 'packages/other/test/cart.test.ts']);
  assert.deepEqual(result.suggestions.map(s=>[s.path,s.kind,s.count]), [['packages/app/test/cart.spec.ts','test-name',0]]);
  assert.equal(result.matches.length, 0);
  assert.equal(run('index.ts', [['index.ts']], ['index.spec.ts']).suggestions.length, 0);
  assert.equal(run('src/pay.js', [['src/pay.js']], ['test/pay.test.js','other/pay.spec.js']).suggestions.length, 0);
});

test('one random edit is not evidence by default and sparse leads stay distinct', () => {
  const data = [['cart.ts','shipping.ts']];
  assert.deepEqual(run('cart.ts',data).suggestions,[]);
  assert.equal(run('cart.ts',data,[],{sparse:true}).suggestions[0].kind,'single-pair');
  assert.deepEqual(run('cart.ts',[['cart.ts','shipping.ts','address.ts']],[],{sparse:true}).suggestions,[]);
});

test('two independent links can suggest a third file without inventing a direct count', () => {
  const r = run('one.js',[['one.js','middle.js'],['one.js','middle.js'],['middle.js','other.js'],['middle.js','other.js']]);
  assert.deepEqual(r.suggestions.map(s=>[s.path,s.kind,s.count]),[['middle.js','recurring',2],['other.js','shared-neighbor',0]]);
  assert.equal(r.suggestions[1].via,'middle.js');
  assert.equal(r.matches.length,1);
});

test('repeated focused edits outrank bulk edits, output is bounded and deterministic', () => {
  const bulk = ['a.js',...Array.from({length:22},(_,i)=>'p'+i+'.js')];
  const events = [bulk,bulk,bulk,['a.js','z.js'],['a.js','z.js']];
  const one = run('a.js',events).suggestions;
  assert.equal(one.length,3);
  assert.equal(one[0].path,'z.js');
  assert.deepEqual(one,run('a.js',events.map(a=>[...a].reverse())).suggestions);
  assert.ok(one.every(s=>s.kind==='recurring' && s.path!=='a.js'));
});

test('all recurring partners keep their positions including when a likely test is available', () => {
  for (let n=1;n<9;n++) {
    const events=Array.from({length:n},(_,i)=>['checkout.ts','related'+i+'.ts']);
    const r=run('checkout.ts',[...events,...events],['checkout.spec.ts'],{sparse:true});
    const top=r.matches.slice(0,3).map(m=>m.path);
    assert.deepEqual(r.suggestions.slice(0,top.length).map(s=>s.path),top);
    assert.equal(r.suggestions.length,Math.min(n+1,3));
  }
});

test('module test lookup is opt-in, local, reciprocal and refuses ambiguous neighbors', () => {
  const options={moduleTests:true}, path='src/dates/index.ts', testPath='src/dates/test.ts';
  const extra=[testPath,'src/times/test.ts','other/index.ts'];
  assert.equal(run(path,[],extra).suggestions.length,0);
  assert.deepEqual(run(path,[],extra,options).suggestions,[{path:testPath,count:0,kind:'module-test'}]);
  assert.equal(run(testPath,[],[path,'lib/index.ts'],options).suggestions[0].path,path);
  for (const names of [[testPath,'src/dates/test.js'],[testPath,'src/dates/index.js'],['src/times/test.ts'],['src/dates/test.py']]) {
    assert.equal(run(path,[],names,options).suggestions.length,0);
  }
  assert.equal(run('index.ts',[],['test.ts'],options).suggestions.length,0);
  const a=[path,'one.ts','two.ts','three.ts'];
  assert.deepEqual(run(path,[a,a],extra,options).suggestions,run(path,[a,a],extra).suggestions);
});
