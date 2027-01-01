import test from 'node:test';
import { strict as assert } from 'node:assert';
import { syntaxHints, syntaxModules } from '../lib/syntax.mjs';

const python = process.env.DEVCORE_TEST_PYTHON;
const records = obj=>Object.entries(obj).map(([path,text])=>({path,text:text+'\n',reasons:[]}));

test('multiple Python imports, Go modules and Rust paths resolve only to admitted indices',()=>{
  const files=records({
    'src/shop/pay.py':'', 'src/shop/tax.py':'',
    'src/shop/ui.py':'import shop.pay, shop.tax as t\nfrom . import pay as p\nfrom .. import absent',
    'go.mod':'module example.com/shop', 'lib/cost.go':'package cost', 'sub/go.mod':'module unrelated',
    'sub/x.go':'package x', 'main.go':'package shop\nimport "example.com/shop/lib"\nimport "example.com/shop/sub"',
    'src/lib.rs':'mod cost; use crate::cost::tax; mod rate;', 'src/cost.rs':'','src/rate/mod.rs':'','src/rate.rs':''
  });
  const {modules:m}=syntaxModules(files);
  assert.deepEqual({...m[2]},{'shop.pay':0,'shop.tax':1,'.pay':0});
  assert.equal(m[7]['example.com/shop/lib'],4);
  assert.equal(m[7]['example.com/shop/sub'],undefined);
  assert.equal(m[8]['crate::cost'],9);
  assert.equal(m[8]['rate'],undefined);
  assert.ok(m.every(v=>Object.values(v).every(Number.isInteger)));
});

test('named and star re-exports, aliases and type-only boundaries', {skip:!python},()=>{
  const files=records({
    'main.ts':'export function rate(){ return 1 }',
    'other.ts':'export function rate(){ return 2 }',
    'relay.ts':'export { rate as vat } from "./main"',
    'index.ts':'export * from "./relay"; export {rate as default} from "./other"',
    'call.tsx':'import other, {vat as fee} from "./index";\nexport const run=()=> <i>{fee() + other()}</i>;',
    'local.ts':'import {rate as sum} from "./main"; export { sum as charge };',
    'cost.ts':'import {charge} from "./local"; charge();',
    'clash.ts':'export * from "./main"; export * from "./other";',
    'cycle.ts':'export * from "./loop";',
    'loop.ts':'export * from "./cycle";',
    'types.ts':'export type { rate } from "./main";',
    'ignore.ts':'import { rate } from "./clash"; import {foo} from "./loop"; import {rate as n} from "./types"; rate(); foo(); n();'
  });
  const {edges,stats}=syntaxHints(python,files);
  assert.equal(stats.errors,0);
  assert.deepEqual(edges.map(e=>[e.from,e.to,e.line]),[['call.tsx','main.ts',2],['call.tsx','other.ts',2],['cost.ts','main.ts',1]]);
});

test('lexical shadows inside callbacks and nested blocks end at the correct brace', {skip:!python},()=>{
  const files=records({
    'lib.js':'export function pay(){}',
    'order.js':`import {pay} from './lib';
function run(list) {
  list.map(pay=>pay());
  list.map(({pay})=>pay());
  {const pay = list[0]; pay();}
  {const {pay} = list[0]; pay();}
  try {} catch (pay) { pay() }
  pay();
}`
  });
  const {edges,stats}=syntaxHints(python,files);
  assert.equal(stats.errors,0);
  assert.deepEqual(edges.map(e=>[e.from,e.to,e.line]),[['order.js','lib.js',8]]);
});

test('Python multi-import lists, explicit package imports and dotted receivers', {skip:!python},()=>{
  const files=records({
    'shop/cost.py':'def rate(): return 1',
    'shop/vat.py':'def rate(): return 2',
    'shop/order.py':'import shop.cost, shop.vat as v\nfrom . import cost as c\nshop.cost.rate()\nv.rate()\nc.rate()\ndef run(v): return v.rate()',
    'shop/forward.py':'from .vat import rate as cost',
    'start.py':'from shop.forward import cost\ncost()',
    'noise.py':'import other as shop\nshop.cost.rate()'
  });
  const {edges,stats}=syntaxHints(python,files);
  assert.equal(stats.errors,0);
  assert.deepEqual(edges.map(e=>[e.from,e.to,e.line]),[
    ['shop/order.py','shop/cost.py',3],['shop/order.py','shop/vat.py',4],['shop/order.py','shop/cost.py',5],['start.py','shop/vat.py',2]]);
});

test('CommonJS literal property access follows a function, dynamic keys abstain', {skip:!python},()=>{
  const files=records({
    'base.cjs':"function tax(){}; exports['vat']=tax;",
    'relay.cjs':"module.exports = require('./base.cjs');",
    'calc.cjs':"const amount = require('./relay.cjs').vat;\namount();",
    'ignore.cjs':"const amount = require('./base.cjs')[key]; amount();"
  });
  assert.deepEqual(syntaxHints(python,files).edges.map(e=>[e.from,e.to]),[['calc.cjs','base.cjs']]);
});

test('an overload may be selected by declaration line', {skip:!python},()=>{
  const files=records({
    'Fee.java':'class Fee {\nstatic int price(){return 1;}\nstatic int price(int qty){return qty;}\n}',
    'Shop.java':'class Shop {int buy(){ return Fee.price(3); }}',
    'Noise.java':'class Noise {int buy(){ return Fee.price(); }}'
  });
  assert.throws(()=>syntaxHints(python,files,'Fee.java','price',2),/ambiguous/);
  syntaxHints(python,files,'Fee.java','price@3',2);
  assert.equal(files[0].line,3);
  assert.equal(files[1].linked,true);
  assert.equal(files[2].linked,undefined);
});

test('loop, comprehension, and named callback shadows stay inside their own scope', {skip:!python},()=>{
  const files=records({
    'shop.js':'export function pay(){}',
    'client.js':`import {pay} from './shop';
for (const pay of callbacks) { pay() }
callbacks.map(function pay() { pay() });
pay();`,
    'shop.py':'def pay(): return 1',
    'use.py':'from shop import pay\nvalues = [pay() for pay in callbacks]\npay()',
    'base.cjs':'function amount(){}; exports.amount=amount;',
    'nested.cjs':"const {amount}=require('./base.cjs').nested; amount();"
  });
  const {edges,stats}=syntaxHints(python,files);
  assert.equal(stats.errors,0);
  assert.deepEqual(edges.map(e=>[e.from,e.to,e.line]),[['client.js','shop.js',4],['use.py','shop.py',3]]);
});

test('named generators keep their own calls and declaration lines when imported', {skip:!python},()=>{
  for (const ext of ['mjs','ts']) {
    const files=records({
      ['src.'+ext]:'export function fee(){return 2}\nexport function* rates(){ yield fee(); }',
      ['shop.'+ext]:"import {rates as fees} from './src';\nexport function* total(){yield* fees()}",
      ['noise.'+ext]:"export function* rates(){yield 10}"
    });
    const {edges}=syntaxHints(python,files);
    assert.deepEqual(edges.map(e=>[e.from,e.to,e.line,e.definition]),[
      ['src.'+ext,'src.'+ext,2,1],['shop.'+ext,'src.'+ext,2,2]
    ]);
  }
});
