import test from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { syntaxHints } from '../lib/syntax.mjs';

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
test('symbol mode never turns through an unrelated function and rejects ambiguous names', {skip:!python},t=>{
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
  assert.equal(run().status,1);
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
