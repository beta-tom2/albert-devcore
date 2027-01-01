import test from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { syntaxHints, syntaxModules } from '../lib/syntax.mjs';

const python = process.env.DEVCORE_TEST_PYTHON;
const cases = JSON.parse(readFileSync(new URL('./syntax.json',import.meta.url)));
test('the optional parser requires an explicit absolute executable',()=>{
  assert.throws(()=>syntaxHints('./python',[{path:'app.py',text:'pass'}]),/absolute/);
});
test('a checkout cannot supply its own parser runtime',t=>{
  const root=mkdtempSync(join(tmpdir(),'devcore interpreter '));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  assert.throws(()=>syntaxHints(join(root,'python'),[],undefined,undefined,1,root),/outside/);
});

function filesFrom(sources) {
  return Object.entries(sources).map(([path,text])=>({path,text,reasons:[]}));
}
test('syntax hints reuse filtered checkout resolution and send numeric destinations',()=>{
  const files=filesFrom({
    'src/pay.ts':'export const pay = () => 1;',
    'tsconfig.json':'{"compilerOptions":{"paths":{"@src/*":["src/*"]}}}',
    'shop.ts':'import { pay } from "@src/pay"; import x from "./absent.js";',
    'pkg/pay.py':'def pay(): pass',
    'pkg/ui/shop.py':'from ..pay import pay as charge\nfrom ...missing import x\n',
    'unrelated/other.py':'import pkg.pay as pay\n',
    'more.js':'import {pay} from "./src/pay.js";'
  });
  const {modules, partial}=syntaxModules(files);
  assert.equal(partial,false);
  assert.deepEqual(modules.map(m=>({...m})),[
    {},{},{"@src/pay":0},{},{"..pay":3},{"pkg.pay":3},{"./src/pay.js":0}
  ]);
  assert.equal(syntaxModules([{path:'source.js',text:'import "./other";'.repeat(513)}]).partial,true);
});

test('Tree-sitter declaration and call fixtures', {skip:!python},()=>{
  const files = [];
  for (const [lang,[ext,source,use]] of Object.entries(cases)) {
    files.push({path:lang+'/a.'+ext,text:source+'\n'},{path:lang+'/b.'+ext,text:use+'\n'});
  }
  const {stats,edges} = syntaxHints(python,files);
  const hits = new Set(edges.map(e=>e.from+' -> '+e.to));
  console.log('Tree-sitter:',stats);
  const missed = files.filter((f,i)=>i%2 && !hits.has(f.path+' -> '+files[i-1].path));
  assert.deepEqual(missed.map(f=>f.path),[]);
  assert.equal(stats.errors,0);
  assert.equal(hits.size,Object.keys(cases).length);
});
test('symbol mode isolates siblings and scopes the root to the focus file', {skip:!python},t=>{
  const root=mkdtempSync(join(tmpdir(),'devcore syntax '));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  execFileSync('git',['init','-q','--template=',root]);
  function write(name,text) { writeFileSync(join(root,name),text); }
  write('rate.py','def tax():\n    return 92\n\ndef unused():\n    pass\n');
  write('checkout.py','def order():\n    return tax()\n\ndef other():\n    pass\n');
  write('receipt.py','print(order())\n');
  write('noise.py','other()\nunused()\n# tax()\nprint("tax()")\n');
  write('credentials.py','tax()\n');
  const cli=fileURLToPath(new URL('../devcore.mjs',import.meta.url));
  function run() {
    return spawnSync(process.execPath,[cli,'plan','--project',root,'--focus','rate.py','--symbol','tax','--ast-python',python,'--depth','4','--json'],{encoding:'utf8'});
  }
  const first=run();
  assert.equal(first.status,0,first.stderr);
  assert.doesNotMatch(first.stdout,/credentials|noise|unused|return 92|tax\(/);
  const paths=JSON.parse(first.stdout).files;
  assert.deepEqual(paths.map(x=>x.path).sort(),['checkout.py','rate.py','receipt.py']);
  assert.deepEqual(paths.find(x=>x.path==='receipt.py').trace,['rate.py','checkout.py','receipt.py']);
  assert.equal(paths.find(x=>x.path==='checkout.py').line,2);
  write('duplicate.py','def tax():\n    pass\n');
  const second=run();
  assert.equal(second.status,0,second.stderr);
  // The focus selects one declaration. The unqualified call has two targets.
  assert.deepEqual(JSON.parse(second.stdout).files.map(f=>f.path),['rate.py']);
  write('rate.py','def tax():\n    pass\n\ndef tax():\n    pass\n');
  assert.equal(run().status,1);
});

test('ESM aliases, namespaces and default exports isolate duplicate declarations', {skip:!python},()=>{
  const files=filesFrom({
    'src/pay.ts':'export const tax = () => 1;',
    'src/other.ts':'export function tax(){return 2;}',
    'src/totals.ts':'import {tax as vat} from "./pay.js";\nexport default function total(){ return vat(); }',
    'shop.tsx':'import run from "./src/totals";\nexport function render(){return <i>{run()}</i>}',
    'batch.js':'import * as p from "./src/pay";\np.tax();',
    'noise.js':'import {tax} from "missing";\ntax(); obj.tax(); obj.vat();',
    'shadow.ts':'import {tax} from "./src/pay";\nfunction shadow(tax: () => number) { return tax(); }',
    'tsconfig.json':'{"compilerOptions":{"paths":{"@lib/*":["src/*"]}}}',
    'job.ts':'import {tax as vat} from "@lib/pay";\nvat();'
  });
  const {edges,stats}=syntaxHints(python,files,'src/pay.ts','tax',4);
  assert.equal(stats.errors,0);
  assert.deepEqual(edges.map(e=>[e.from,e.to,e.line]),[
    ['src/totals.ts','src/pay.ts',2],['shop.tsx','src/totals.ts',2],
    ['batch.js','src/pay.ts',2],['job.ts','src/pay.ts',2]
  ]);
  assert.equal(stats.imported,4);
  assert.ok(stats.shadowed>=1);
  assert.deepEqual(files.find(f=>f.path==='shop.tsx').trace,['src/pay.ts','src/totals.ts','shop.tsx']);
});

test('Python relative and namespace imports, local calls and parameter shadows', {skip:!python},()=>{
  const files=filesFrom({
    'shop/pay.py':'def rate():\n    return 3\n\ndef bill():\n    return rate()\n',
    'other/pay.py':'def rate():\n    return 4\n',
    'shop/task.py':'from .pay import (bill as total,)\nprint(total())\n',
    'order.py':'import shop.pay as prices\nprint(prices.rate())\n',
    'noise.py':'from absent import bill\nbill()\nclient.bill()\n',
    'shadow.py':'from shop.pay import bill\ndef run(bill):\n    return bill()\n'
  });
  const {edges,stats}=syntaxHints(python,files,'shop/pay.py','rate',4);
  assert.equal(stats.errors,0);
  assert.deepEqual(edges.map(e=>[e.from,e.to]),[
    ['shop/pay.py','shop/pay.py'],['shop/task.py','shop/pay.py'],['order.py','shop/pay.py']
  ]);
  assert.equal(stats.local,1);
  assert.equal(stats.imported,2);
  assert.equal(stats.shadowed,1);
  assert.deepEqual(files[2].trace,['shop/pay.py','shop/task.py']);
});

test('class qualifiers distinguish names and reject unknown receivers', {skip:!python},()=>{
  for (const [ext,modifier] of [['java',''],['cs','public ']]) {
    const files=filesFrom({
      ['Fee.'+ext]:'class Fee { '+modifier+'static int calculate(){return 3;} }',
      ['Tax.'+ext]:'class Tax { '+modifier+'static int calculate(){return 4;} }',
      ['Shop.'+ext]:'class Shop { int cost(){ return Fee.calculate(); } }',
      ['Unknown.'+ext]:'class Unknown { int cost(){ return service.calculate(); } }'
    });
    const {edges,stats}=syntaxHints(python,files,'Fee.'+ext,'calculate',4);
    assert.equal(stats.errors,0,ext);
    assert.deepEqual(edges.map(e=>[e.from,e.to]),[['Shop.'+ext,'Fee.'+ext]],ext);
    assert.equal(stats.qualified,1,ext);
    assert.equal(stats.unresolved,1,ext);
  }
});

test('ambiguous .m snippets, comments, strings and parser errors stay out of call hints', {skip:!python},()=>{
  const files=[
    {path:'objc.m',text:'int shipCost(){return 3;}'},
    {path:'unknown.m',text:'shipCost();'},
    {path:'test.js',text:'// shipCost()\nconsole.log("shipCost()")'},
    {path:'fee.ts',text:'export const shipCost = () => 3;'},
    {path:'broken.ts',text:'function () {'}
  ];
  const {stats,edges} = syntaxHints(python,files);
  assert.equal(stats.errors,1);
  assert.equal(stats.unsupported,1);
  assert.equal(stats.truncated,true);
  assert.equal(edges.length,0);
});

test('CommonJS namespace and destructured imports respect explicit exports and shadowing', {skip:!python},()=>{
  const files=filesFrom({
    'sales.cjs':'function rate(){return 1;} function internal(){} module.exports = {rate, vat:rate};',
    'other.cjs':'function rate(){return 2;} exports.rate = rate;',
    'a.cjs':'const s = require("./sales.cjs"); function a(){return s.rate();}',
    'b.cjs':'const {vat:cost} = require("./sales.cjs"); function b(){return cost();}',
    'c.cjs':'const {rate} = require("./other.cjs"); function c(){return rate();}',
    'd.cjs':'const s = require("./sales.cjs"); function d(s){return s.rate();} s.internal();',
    'e.cjs':'const ext = require("unavailable"); ext.rate();'
  });
  const {edges,stats}=syntaxHints(python,files);
  assert.equal(stats.errors,0);
  assert.deepEqual(edges.map(e=>[e.from,e.to]),[
    ['a.cjs','sales.cjs'],['b.cjs','sales.cjs'],['c.cjs','other.cjs']
  ]);
});

test('PowerShell uses case-insensitive scopes, manifest imports and literal export lists', {skip:!python},()=>{
  const files=filesFrom({
    'cost.psm1': "function Get-Cost { Get-Base }\nfunction Get-Base { 3 }\nExport-ModuleMember -Function Get-Cost",
    'cost.psd1': "@{\n RootModule = 'cost.psm1'\n FunctionsToExport = 'Get-Cost'\n}",
    'copy.psm1': "function Get-Cost { 99 }",
    'entry.ps1': 'Import-Module -Name "$PSScriptRoot/cost.psd1" -Force\nfunction Read-Price { get-cost }\nGet-Base\n& $callback',
    'client.ps1': "$common = Join-Path $PSScriptRoot 'entry.ps1'\n. $common\nREAD-price",
    'broken.ps1': "function Get-Missing {"
  });
  const {edges,stats}=syntaxHints(python,files,'cost.psm1','get-COST@1',4);
  assert.equal(stats.errors,1);
  assert.equal(stats.parsed,5);
  assert.equal(stats.truncated,true);
  assert.equal(stats.imported,2);
  assert.equal(stats.local,1);
  assert.deepEqual(edges.map(e=>[e.from,e.to,e.line,e.definition]),[
    ['cost.psm1','cost.psm1',1,2],['entry.ps1','cost.psm1',2,1],['client.ps1','entry.ps1',3,2]
  ]);
  assert.deepEqual(files.find(f=>f.path==='client.ps1').trace,['cost.psm1','entry.ps1','client.ps1']);
});

test('PowerShell preserves positions through grammar retries and rejects malformed code', {skip:!python},()=>{
  const files=filesFrom({
    'shared.ps1':'function Get-Price { 1 }',
    'list.ps1':[
      '. (Join-Path $PSScriptRoot "shared.ps1")',
      'function Get-List {',
      '  & git log --date=iso-strict --pretty=format:\'%h %ad\' --name-only',
      '  $items | Sort-Object name, file, line',
      '  $text = "$heading`r`n## Details"',
      '  if ($kind -cnotin $allowed) { Get-Price }',
      '}'
    ].join('\r\n'),
    'noise.ps1':"# Get-Price\n'Get-Price'\n$fn = 'Get-Price'\n& $fn"
  });
  const {edges,stats}=syntaxHints(python,files);
  assert.equal(stats.powershellNormalized,1);
  assert.equal(stats.errors,0);
  assert.equal(stats.truncated,false);
  assert.deepEqual(edges.map(e=>[e.from,e.to,e.line,e.definition]),[['list.ps1','shared.ps1',6,1]]);
  files.push({path:'broken.ps1',text:'function Broken { Get-Price --arg=value'});
  const next=syntaxHints(python,files);
  assert.equal(next.stats.errors,1);
  assert.equal(next.stats.truncated,true);
  assert.deepEqual(next.edges,edges);
});

test('PowerShell leaves dynamic and conflicting imports unresolved', {skip:!python},()=>{
  const files=filesFrom({
    'a.ps1':'function Get-Cost { 1 }',
    'b.ps1':'function Get-Cost { 2 }',
    'c.ps1':'function Get-Value { 3 }',
    'ambiguous.ps1':'. "$PSScriptRoot/a.ps1"\n. "$PSScriptRoot/b.ps1"\nGet-Cost',
    'missing.ps1':'Import-Module "$PSScriptRoot/filtered.psm1"\nGet-Value',
    'dynamic.ps1':'Import-Module $name\nGet-Value'
  });
  const {edges,stats}=syntaxHints(python,files);
  assert.equal(stats.errors,0);
  assert.equal(stats.ambiguous,1);
  assert.deepEqual(edges,[]);
});
