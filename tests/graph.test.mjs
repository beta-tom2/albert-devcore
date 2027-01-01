import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, makePlan } from '../lib/plan.mjs';

const records = Object.entries({
  'price.ts': 'import "./shared"; export function price(){}',
  'shared.ts': 'import "./constants";',
  'constants.ts': 'export const n = 1',
  'unrelated.ts': 'import "./shared"; const other = 1',
  'model.ts': 'import "./price"; import "./view"',
  'view.ts': 'import "./model";',
  'tests/cart.spec.ts': '// indirect\nimport "../view"',
  'tests/theme.ts': 'import "../view"; // second',
  'src/thing.vue': '<script>import "../price"</script>',
  'src/render.js': 'import "./thing.vue"'
}).map(([path,text])=>({path,text}));
const focus = (depth, budget=32768, opts={}) => plan({records}, '', budget, {focus:'price.ts',depth,...opts});

test('directed traversal limits distance, breaks cycles and never turns through a shared dependency',()=>{
  const direct = focus(1);
  assert.ok(direct.files.some(f=>f.path==='model.ts'));
  assert.ok(!direct.files.some(f=>f.path==='view.ts'));
  const two = focus(2);
  assert.ok(two.files.some(f=>f.path==='constants.ts'));
  assert.ok(two.files.some(f=>f.path==='src/render.js'));
  assert.ok(!two.files.some(f=>f.path==='tests/cart.spec.ts'));
  const deep = focus(8);
  const item = deep.files.find(f=>f.path==='tests/cart.spec.ts');
  assert.deepEqual(item.trace,['price.ts','model.ts','view.ts','tests/cart.spec.ts']);
  assert.equal(item.line,2);
  assert.equal(item.direction,'consumers');
  assert.ok(!deep.files.some(f=>f.path==='unrelated.ts'));
  assert.equal(new Set(deep.files.map(f=>f.path)).size,deep.files.length);
  assert.deepEqual(focus(8),deep);
  assert.equal(focus(8,32768,{links:false}).selectedCount,1);
});
test('byte limits retain a trace to a skipped test, without copying source',()=>{
  const tiny=focus(4,Buffer.byteLength(records[0].text));
  assert.equal(tiny.selectedCount,1);
  assert.equal(tiny.overBudget.find(f=>f.path==='tests/cart.spec.ts').trace.length,4);
  assert.doesNotMatch(JSON.stringify(tiny),/export function|indirect/);
});
test('shortest paths win, including when a root is also a consumer',()=>{
  const data = records.map(f=>({...f,changed:['price.ts','view.ts'].includes(f.path)}));
  const result=plan({records:data},'',32768,{depth:4});
  assert.deepEqual(result.files.find(f=>f.path==='tests/cart.spec.ts').trace,['view.ts','tests/cart.spec.ts']);
  assert.deepEqual(result.files.slice(0,2).map(f=>f.path),['price.ts','view.ts']);
});
test('invalid new options fail before a filesystem read',()=>{
  for (const opts of [{depth:0},{depth:9},{depth:false},{depth:2.5},{history:1},{history:'false'}]) {
    assert.throws(()=>makePlan('missing', {focus:'price.ts',...opts}),/depth|history/i);
  }
});
