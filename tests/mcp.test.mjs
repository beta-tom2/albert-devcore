import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../devcore.mjs', import.meta.url));
const call = (id, method, params = {}) => ({jsonrpc:'2.0', id, method, params});
const use = (id, args) => call(id, 'tools/call', {name:'devcore_plan', arguments:args});
const handshake = [call(0,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}}),
  call(undefined, 'notifications/initialized')];

function exchange(t, requests) {
  const root = mkdtempSync(join(tmpdir(), 'devcore mcp '));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  execFileSync('git',['init','-q','--template=',root]);
  writeFileSync(join(root,'sum.js'), 'export const AmountDue = 123456789;');
  writeFileSync(join(root,'omit.js'), 'export const AmountDue = 987654321;');
  const input = requests.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join('\n') + '\n';
  const r = spawnSync(process.execPath,[cli, 'mcp','--project',root,'--exclude','omit.js'],{input,encoding:'utf8',timeout:15000});
  assert.equal(r.status,0,r.stderr);
  assert.doesNotMatch(r.stdout, /123456789|987654321|AmountDue|omit\.js|devcore mcp /);
  return r.stdout.trim().split('\n').map(line=>JSON.parse(line));
}

test('stdio lifecycle, discovery, read-only plans and pinned exclusions', t => {
  const [init,list,task,focus,changes,ping] = exchange(t,[...handshake,call(1,'tools/list'),use(2,{task:'AmountDue'}),
    use(3,{focus:'sum.js',depth:4,history:true}),use(4,{changes:true}),call(5,'ping')]);
  assert.equal(init.result.protocolVersion, '2025-11-25');
  assert.equal(list.result.tools[0].name,'devcore_plan');
  for (const reply of [task, focus, changes]) {
    const plan = JSON.parse(reply.result.content[0].text);
    assert.deepEqual(plan.files.map(f=>f.path),['sum.js']);
    assert.equal(plan.schemaVersion,1);
  }
  assert.equal(JSON.parse(focus.result.content[0].text).history.commits,0);
  assert.deepEqual(ping.result,{});
});

test('bad input does not expand scope, leak data or poison the next request', t => {
  const [early,init,syntax,large,unknown,...rest] = exchange(t,[
    use(-1,{changes:true}), ...handshake, '{', 'x'.repeat(70000), call(1,'other'),
    ...[{focus:'sum.js',astPython:'/tmp/python'},{focus:'sum.js',symbol:'test'},{task:'a',project:'../elsewhere'},{changes:true,exclude:[]},{focus:'omit.js'},
      {focus:'../sum.js'},{task:'AmountDue',budget:0},{task:'x',changes:true},{}, {changes:'yes'}].map((args,i)=>use(i+2,args)),
    call(100,'ping')]);
  assert.ok(early.error && init.result && large.error);
  assert.equal(syntax.error.code,-32700);
  assert.equal(unknown.error.code,-32601);
  assert.deepEqual(rest.pop().result,{});
  assert.equal(rest.length,10);
  assert.ok(rest.every(x=>x.error || x.result?.isError));
});
