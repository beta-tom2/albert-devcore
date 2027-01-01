import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, utimesSync, linkSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../devcore.mjs', import.meta.url));
function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'impact plan '));
  t.after(() => rmSync(cwd, {force:true, recursive:true}));
  const env = {...process.env, GIT_CONFIG_NOSYSTEM:'1', GIT_CONFIG_GLOBAL:join(cwd,'.git/no-config')};
  delete env.NODE_TEST_CONTEXT;
  const git = (...args) => execFileSync('git', ['-c','user.name=D','-c','user.email=d@example.invalid',...args],{cwd,env,encoding:'utf8',stdio:'pipe'}).trim();
  const write = (p,s) => writeFileSync(join(cwd,p),s);
  const commit = () => {git('add','*.mjs');git('commit','-qm','Edit');};
  git('init','-q');
  mkdirSync(join(cwd,'coverage'));
  write('math.mjs','export function double(n) {\n  return n;\n}\nexport function triple(n) {\n  return n * 3;\n}\n');
  write('a.test.mjs',"import {double} from './math.mjs'; double(2);");
  write('b.test.mjs',"import {triple} from './math.mjs'; triple(2);");
  commit();
  write('math.mjs','export function double(n) {\n  return n * 2;\n}\nexport function triple(n) {\n  return n * 3;\n}\n');
  commit();
  const run = (...args) => spawnSync(process.execPath,[cli,'impact','--project',cwd,'--focus','math.mjs','--json',...args],{cwd,env,encoding:'utf8'});
  const data = (...args) => {const r=run(...args);assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
  return {cwd,write,run,data,git};
}

test('two real Node LCOV runs distinguish execution from an import and select the last committed line', {skip:Number(process.versions.node.split('.')[0])<22}, t=>{
  const {cwd,data,git} = fixture(t);
  const args=[];
  for(const name of ['a','b']) {
    const path = name+'.test.mjs', report='coverage/'+name+'.info';
    execFileSync(process.execPath,['--test','--experimental-test-coverage','--test-reporter=lcov','--test-reporter-destination='+report,path],{cwd,env:{...process.env,NODE_TEST_CONTEXT:undefined},stdio:'pipe'});
    args.push('--report',path+'='+report);
  }
  const r=data('--last-commit','--revision',git('rev-parse','HEAD'),...args);
  assert.deepEqual(r.lines,[2]);
  assert.deepEqual(r.tests,[{path:'a.test.mjs',lines:[2]}]);
  assert.deepEqual(r.unattributed,[]);
  assert.equal(r.revision,'declared-head');
  const both=data('--lines','2,5',...args);
  assert.deepEqual(both.tests,[{path:'a.test.mjs',lines:[2]},{path:'b.test.mjs',lines:[5]}]);
});

test('named LCOV records, zero counts, ranges and missing lines stay distinct from aggregate coverage',t=>{
  const {write,data,cwd}=fixture(t);
  write('coverage/all.info', 'TN:a.test.mjs\nSF:./math.mjs\nDA:2,2\nDA:2,1\nDA:3,0\nend_of_record\nTN:b.test.mjs\nSF:'+join(cwd,'math.mjs')+'\nDA:5,3\nend_of_record\nTN:\nSF:math.mjs\nDA:4,1\nend_of_record\nTN:private.env\nSF:math.mjs\nDA:3,5\nend_of_record\n');
  const r=data('--lcov','coverage/all.info','--lines','2-5,6');
  assert.deepEqual(r.tests,[{path:'a.test.mjs',lines:[2]},{path:'b.test.mjs',lines:[5]}]);
  assert.deepEqual(r.unattributed,[3,4,6]);
  assert.equal(r.ignoredRecords,2);
  assert.doesNotMatch(JSON.stringify(r),/private|coverage\/|[A-Z]:\\/);
  assert.equal(r.revision,'unverified');
  assert.equal(data('--lcov','coverage/all.info','--lines','2','--exclude','a.test.mjs').tests.length,0);
});

test('malformed, stale, conflicting and indirect reports never certify a hit',t=>{
  const {write,run,cwd,git}=fixture(t);
  const report='coverage/a.info', args=['--report','a.test.mjs='+report];
  const check=(...a)=>{const r=run('--lines','2',...a);assert.equal(r.status,1,r.stdout);assert.doesNotMatch(r.stderr,/private|secret-value/);};
  write(report,'TN:b.test.mjs\nSF:math.mjs\nDA:2,4\nend_of_record\n');
  check(...args);
  write(report,'SF:math.mjs\nDA:2,1\n');
  check(...args);
  write(report,'SF:math.mjs\nDA:2,1\nend_of_record\n');
  check('--revision',git('rev-parse','HEAD^'),...args);
  check(...args,'--exclude','coverage');
  check(...args,'--exclude','a.test.mjs');
  check(...args,'--last-commit');
  check('--lcov','../coverage/a.info');
  check('--lcov','coverage/../private.info');
  check('--lcov','coverage/a.info','--report','b.test.mjs=coverage/a.info');
  utimesSync(join(cwd,report),new Date(1000),new Date(1000));
  check(...args);
  linkSync(join(cwd,report),join(cwd,'coverage/copy.info'));
  check(...args);
  write('math.mjs','// changed\n');
  assert.equal(run('--last-commit',...args).status,1);
});

test('coverage.py contexts admit file paths only, merge pytest phases and keep parameter values private',t=>{
  const {write,git,run,data}=fixture(t);
  write('test_calc.py','def test_add(): pass');
  const path='coverage/pytest.json';
  const report={meta:{show_contexts:true},files:{'math.mjs':{executed_lines:[2,5],contexts:{
    '2':['test_calc.py::test_add[hidden-value]|run','test_calc.py::test_add|setup','private.py::test_unknown|run'],
    '5':['']}}}};
  write(path,JSON.stringify(report));
  const result=data('--contexts',path,'--base',git('rev-parse','HEAD^'));
  assert.deepEqual(result.tests,[{path:'test_calc.py',lines:[2]}]);
  assert.doesNotMatch(JSON.stringify(result),/hidden-value|private|test_add/);
  assert.deepEqual(data('--contexts',path,'--lines','5').unattributed,[5]);
  report.meta.show_contexts=false;
  write(path,JSON.stringify(report));
  assert.equal(run('--contexts',path,'--lines','2').status,1);
});

test('each LCOV source block needs a fresh identity, including appended aggregate records',t=>{
  const {write,data,run}=fixture(t);
  const info='coverage/combined.info', args=['--lines','2,5','--lcov',info];
  const rows='TN:a.test.mjs\nSF:math.mjs\nDA:2,1\nend_of_record\nSF:math.mjs\nDA:5,1\nend_of_record\n';
  write(info,rows);
  assert.deepEqual(data(...args).unattributed,[5]);
  write(info,'TN:b.test.mjs\n'+rows);
  assert.equal(run(...args).status,1);
});

test('LCOV accepts the user-selected root alias but rejects unrelated absolute paths', {skip:process.platform==='win32'},t=>{
  const {cwd,write}=fixture(t);
  const parent=mkdtempSync(join(tmpdir(),'impact-link-'));
  t.after(()=>rmSync(parent,{recursive:true,force:true}));
  const alias=join(parent,'checkout');
  symlinkSync(cwd,alias,'dir');
  const record=path=>'TN:a.test.mjs\nSF:'+path+'\nDA:2,1\nend_of_record\n';
  write('coverage/link.info',record(join(alias,'math.mjs'))+record(join(parent,'elsewhere','math.mjs')));
  const r=JSON.parse(execFileSync(process.execPath,[cli,'impact','--project',alias,'--focus','math.mjs',
    '--lines','2','--lcov','coverage/link.info','--json'],{encoding:'utf8'}));
  assert.equal(r.matchedRecords,1);
  assert.deepEqual(r.tests,[{path:'a.test.mjs',lines:[2]}]);
});
