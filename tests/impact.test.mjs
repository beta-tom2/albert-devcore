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
  const capture=data('--last-commit','--capture',...args);
  const replay=data('--lines','2','--recording',capture.fingerprint,...args);
  assert.equal(replay.revision,'snapshot-matched');
  assert.deepEqual(replay.tests,r.tests);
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

const sampleReport = (line=2,count=1) => 'SF:math.mjs\nDA:'+line+','+count+'\nend_of_record\n';
const singleReport = ['--report','a.test.mjs=coverage/a.info'];
function refused(result) {
  assert.equal(result.status,1,result.stderr);
  assert.equal(result.stdout,'');
}

test('capture returns only a fingerprint and leaves legacy impact output unchanged',t=>{
  const {cwd,write,data}=fixture(t);
  write('coverage/a.info',sampleReport());
  const captured=data('--capture','--lines','2',...singleReport);
  assert.match(captured.fingerprint,/^[a-f0-9]{64}$/);
  assert.deepEqual(captured,{revision:'captured',fingerprint:captured.fingerprint});
  const plain=execFileSync(process.execPath,[cli,'impact','--project',cwd,'--focus','math.mjs',
    '--capture','--lines','2',...singleReport],{cwd,encoding:'utf8'});
  assert.equal(plain.trim(),captured.fingerprint);
  const old=data('--lines','2',...singleReport);
  assert.equal(old.revision,'unverified');
  const current=data('--recording',captured.fingerprint,'--lines','2',...singleReport);
  assert.equal(current.revision,'snapshot-matched');
  assert.deepEqual(current.tests,old.tests);
});

test('recording binds exact report bytes even if size, timestamps and selected hits agree',t=>{
  const {cwd,write,run,data}=fixture(t);
  const path='coverage/a.info', stamp=new Date(Date.now()+5000);
  function replace(count) {
    write(path,sampleReport(2,count));
    utimesSync(join(cwd,path),stamp,stamp);
  }
  replace(1);
  const {fingerprint}=data('--capture','--lines','2',...singleReport);
  replace(2);
  assert.deepEqual(data('--lines','2',...singleReport).tests,[{path:'a.test.mjs',lines:[2]}]);
  refused(run('--lines','2','--recording',fingerprint,...singleReport));
});

test('report order and queried lines can vary, but assignments, paths and report modes cannot',t=>{
  const {write,data,run}=fixture(t);
  write('coverage/a.info',sampleReport());
  write('coverage/b.info',sampleReport(5));
  write('coverage/c.info',sampleReport());
  const second=['--report','b.test.mjs=coverage/b.info'];
  const {fingerprint}=data('--capture','--lines','2',...singleReport,...second);
  const reversed=['--recording',fingerprint,...second,...singleReport];
  assert.deepEqual(data('--lines','2',...reversed).tests,[{path:'a.test.mjs',lines:[2]}]);
  assert.deepEqual(data('--lines','5',...reversed).tests,[{path:'b.test.mjs',lines:[5]}]);
  const check=(...args)=>refused(run('--recording',fingerprint,'--lines','5',...args));
  check('--report','b.test.mjs=coverage/a.info','--report','a.test.mjs=coverage/b.info');
  check('--report','a.test.mjs=coverage/c.info',...second);
  check('--lcov','coverage/a.info',...second);
  check(...second);
});

test('recording rejects an empty commit and a changed tracked test even outside the queried lines',t=>{
  const {write,git,run,data,cwd}=fixture(t);
  const path='coverage/a.info';
  write(path,'TN:a.test.mjs\n'+sampleReport());
  const time=new Date(Date.now()+5000);
  utimesSync(join(cwd,path),time,time);
  const report=['--lcov',path];
  const {fingerprint}=data('--capture','--lines','2',...report);
  git('commit','--allow-empty','-qm','New revision, identical files');
  refused(run('--recording',fingerprint,'--lines','2',...report));
  const next=data('--capture','--lines','2',...report);
  assert.notEqual(next.fingerprint,fingerprint);
  write('a.test.mjs','// different test\n');
  refused(run('--recording',next.fingerprint,'--lines','5',...report));
  refused(run('--capture','--lines','2',...report));
});

test('coverage.py recording preserves private context labels and checks all report rows',t=>{
  const {write,data,run}=fixture(t);
  const path='coverage/pytest.json', args=['--contexts',path];
  const contexts={'2':['a.test.mjs::test_math[private-value]|run'],'5':['b.test.mjs::test_alt|run']};
  function save() {
    write(path,JSON.stringify({meta:{show_contexts:true},files:{'math.mjs':{executed_lines:[2,5],contexts}}}));
  }
  save();
  const snapshot=data('--capture','--lines','2',...args);
  const query=['--recording',snapshot.fingerprint,'--lines','2',...args];
  const selected=data(...query);
  assert.deepEqual(selected.tests,[{path:'a.test.mjs',lines:[2]}]);
  assert.doesNotMatch(JSON.stringify([snapshot,selected]),/private-value|test_math|test_alt/);
  contexts['5']=['b.test.mjs::test_new|run'];
  save();
  const stale=run(...query);
  refused(stale);
  assert.doesNotMatch(stale.stderr,/private-value|test_new/);
});

test('recording fails closed for invalid tokens, conflicting options and inventory changes',t=>{
  const {write,data,run}=fixture(t);
  write('coverage/a.info',sampleReport());
  const {fingerprint}=data('--capture','--lines','2',...singleReport);
  const verify=(token,...args)=>refused(run('--lines','2',...singleReport,'--recording',token,...args));
  verify('a'.repeat(63));
  verify('z'.repeat(64));
  verify(fingerprint,'--capture');
  verify(fingerprint,'--exclude','b.test.mjs');
  write('math.mjs','// changed focus\n');
  refused(run('--capture','--lines','2',...singleReport));
});

test('case IDs distinguish isolated parameter values, protect labels and separate hints',t=>{
  const {write,data,run,git}=fixture(t);
  write('PriceTest.java','class PriceTest {}');
  git('add','PriceTest.java');
  git('commit','-qm','Add test');
  const path='coverage/cases.json', args=['--lines','2','--cases',path];
  function save(ids) {
    write(path,JSON.stringify({version:1,runs:ids.map((id,i)=>({
      runner:'junit',test:'PriceTest.java',id,files:[{path:'math.mjs',lines:i===2?[5]:[2,2]}]
    }))}));
  }
  save(['secret-a','secret-b','secret-c']);
  const {fingerprint}=data(...args,'--capture');
  const r=data(...args,'--recording',fingerprint);
  assert.equal(new Set(r.cases.map(c=>c.id)).size,2);
  assert.deepEqual(r.tests,[{path:'PriceTest.java',lines:[2]}]);
  assert.ok(r.cases.every(c=>c.runner==='junit' && /^[a-f0-9]{64}$/.test(c.id)));
  assert.doesNotMatch(JSON.stringify(r),/secret-/);
  assert.equal(r.recommendation,'full-suite');
  save(['secret-a','secret-a']);
  refused(run(...args));
  save(['']);
  refused(run(...args));
  save(['secret-c']);
  refused(run(...args,'--recording',fingerprint));
});

test('named LCOV and pytest identify cases only with explicit identities',t=>{
  const {write,data}=fixture(t);
  write('coverage/named.info','TN:a.test.mjs::sensitive[1]\n'+sampleReport()+
    'TN:b.test.mjs\n'+sampleReport(5));
  const result=data('--lcov','coverage/named.info','--lines','2');
  assert.deepEqual(result.hints,['b.test.mjs']);
  assert.equal(result.cases.length,1);
  assert.equal(result.cases[0].runner,'lcov');
  assert.doesNotMatch(JSON.stringify(result),/sensitive/);
  const contexts={'2':['a.test.mjs::case[one]|setup','a.test.mjs::case[one]|run','a.test.mjs::case[two]|run']};
  write('coverage/contexts.json',JSON.stringify({meta:{show_contexts:true},files:{'math.mjs':{executed_lines:[2],contexts}}}));
  const r=data('--lines','2','--contexts','coverage/contexts.json');
  assert.equal(r.cases.length,2);
  assert.doesNotMatch(JSON.stringify(r),/case\[|one|two/);
});

test('two committed files use independent current line numbers and bind both focus paths',t=>{
  const {write,git,data,run}=fixture(t);
  const base=git('rev-parse','HEAD');
  write('math.mjs','// shift\nexport function double(n) {\n  return n + n;\n}\nexport function triple(n) {\n  return n * 3;\n}\n');
  write('other.mjs','export const x = 1;\n');
  git('add','*.mjs');
  git('commit','-qm','Two files');
  write('coverage/a.info',sampleReport(3)+'SF:other.mjs\nDA:1,1\nend_of_record\n');
  const args=['--focus','other.mjs','--base',base,...singleReport];
  const {fingerprint}=data('--capture',...args);
  const r=data('--recording',fingerprint,...args);
  assert.deepEqual(r.files.map(f=>[f.focus,f.lines,f.tests[0].lines,f.unattributed]),
    [['math.mjs',[1,3],[3],[1]],['other.mjs',[1],[1],[]]]);
  assert.equal(r.recommendation,'full-suite');
  refused(run('--last-commit','--recording',fingerprint,...singleReport));
  refused(run('--focus','math.mjs','--last-commit',...singleReport));
  write('other.mjs','// dirty');
  refused(run(...args));
});

test('committed range reports deletion-only hunks, exact moves and filtered files without old names',t=>{
  const {cwd,write,git}=fixture(t);
  write('delete-me.mjs','a\n');
  write('old.mjs','first\n');
  git('add','*.mjs');
  git('commit','-qm','Before');
  git('mv','old.mjs','renamed.mjs');
  git('rm','delete-me.mjs');
  write('private.mjs','ignored\n');
  write('math.mjs','export function double(n) {\n}\nexport function triple(n) {\n  return n * 3;\n}\n');
  git('add','*.mjs');
  git('commit','-qm','After');
  write('coverage/a.info',sampleReport()+'SF:renamed.mjs\nDA:1,1\nend_of_record\n');
  const r=JSON.parse(execFileSync(process.execPath,[cli,'impact','--project',cwd,'--changes','--last-commit',...singleReport,'--json'],{encoding:'utf8'}));
  assert.equal(r.deletedFiles,1);
  assert.equal(r.unavailableFiles,1);
  assert.equal(r.files.find(f=>f.focus==='math.mjs').deletedLines,1);
  assert.equal(r.files.find(f=>f.focus==='renamed.mjs').change,'renamed');
  assert.ok(r.files.every(f=>!f.tests.length && !f.lines.length));
  assert.doesNotMatch(JSON.stringify(r),/private|delete-me|old\.mjs/);
  assert.equal(r.recommendation,'full-suite');
});

test('a change to the test itself never certifies execution of its own lines',t=>{
  const {cwd,write,git}=fixture(t);
  write('math.mjs','export const x = 1;\n');
  write('a.test.mjs','import "./math.mjs";\n');
  git('add','*.mjs');
  git('commit','-qm','Implementation and test');
  write('coverage/a.info',sampleReport(1)+'SF:a.test.mjs\nDA:1,1\nend_of_record\n');
  const r=JSON.parse(execFileSync(process.execPath,[cli,'impact','--project',cwd,'--changes','--last-commit',...singleReport,'--json'],{encoding:'utf8'}));
  const self=r.files.find(f=>f.focus==='a.test.mjs');
  assert.deepEqual(self.tests,[]);
  assert.deepEqual(self.unattributed,[1]);
  assert.deepEqual(r.files.find(f=>f.focus==='math.mjs').tests,[{path:'a.test.mjs',lines:[1]}]);
});
