import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../devcore.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'devcore sample '));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: join(root, '.git/empty') };
  for (const key of ['GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE','GIT_COMMON_DIR','GIT_OBJECT_DIRECTORY']) delete env[key];
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { env, stdio: 'pipe' });
  git('init', '--quiet', '--template=');
  git('config', 'core.autocrlf', 'false');
  function write(path, content) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  function commit() {
    git('add', '--all');
    git('-c', 'user.name=DevCore', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'sample');
  }
  function plan(task, ...args) {
    const result = run('plan', '--project', root, '--task', task, '--json', ...args);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, '');
    assert.ok(!result.stdout.includes(root));
    return JSON.parse(result.stdout);
  }
  return { root, git, write, commit, plan };
}

test('demo and help need no repository', () => {
  assert.match(run('--help').stdout, /--budget/);
  const r = run('demo');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /pricing\.test/);
  assert.match(r.stdout, /duplicate/i);
});
test('case-insensitive contents, path, focused test, duplicate, byte cap and stable output', t => {
  const f = fixture(t);
  const source = 'export const InvoiceTotal = 42; // invisible-marker';
  f.write('src/pricing.js', source);
  f.write('z/copy.js', source);
  f.write('tests/pricing.test.js', 'test("sum");');
  f.write('src/количество.ts', 'const number = 1;');
  f.write('src/other.js', 'const ignored = 1;');
  f.commit();
  const task = 'inVOICETotal user-query-marker';
  const p = f.plan(task);
  assert.deepEqual(p.files.map(x => x.path), ['src/pricing.js','tests/pricing.test.js']);
  assert.equal(p.duplicateBytes, Buffer.byteLength(source));
  assert.doesNotMatch(JSON.stringify(p), /invisible-marker|user-query-marker/);
  assert.deepEqual(p, f.plan(task));
  assert.deepEqual(f.plan('КОЛИЧЕСТВО').files.map(x => x.path), ['src/количество.ts']);
  const small = f.plan(task, '--budget', '1');
  assert.equal(small.usedBytes, 0);
  assert.equal(small.truncated, true);
  assert.deepEqual(small.files, []);
});
test('unstaged, staged and untracked changes count, with no writes or filter execution', t => {
  const f = fixture(t);
  f.write('src/a.js', 'a');
  f.write('src/b.js', 'b');
  f.commit();
  f.write('src/a.js', 'different');
  f.git('add','src/a.js');
  f.write('src/b.js', 'another');
  f.write('src/c.js', 'new');
  f.write('.gitattributes', '*.js filter=trap');
  f.git('config', 'filter.trap.clean', 'echo fail > filter-ran');
  f.git('config', 'core.fsmonitor', 'echo fail > monitor-ran');
  const index = join(f.root,'.git/index');
  const before = readFileSync(index);
  const names = readdirSync(f.root);
  const p = f.plan('unrelated');
  assert.deepEqual(p.files.map(x => x.path).sort(), ['src/a.js','src/b.js','src/c.js']);
  assert.deepEqual(readFileSync(index), before);
  assert.deepEqual(readdirSync(f.root), names);
});
test('ignored tracked and untracked files, private names, binary and links stay out', t => {
  const f = fixture(t);
  f.write('local/notes.md', 'invoice');
  f.write('secrets.json', 'invoice');
  f.write('.env.local', 'invoice');
  f.write('settings/credentials.py', 'invoice');
  f.write('src/binary.js', Buffer.from('invoice\0hidden'));
  f.write('src/ok.js', 'invoice detail');
  f.commit();
  f.write('.gitignore', 'local/\n');
  f.write('local/untracked.md', 'invoice untracked');
  if (process.platform !== 'win32') symlinkSync('local/notes.md', join(f.root,'linked.md'));
  const p = f.plan('invoice');
  assert.deepEqual(p.files.map(x => x.path), ['src/ok.js']);
  assert.doesNotMatch(JSON.stringify(p), /secrets|credentials|notes\.md|linked|binary/);
  assert.ok(!existsSync(join(f.root,'.ai')));
});
test('new repositories, spaces, and invalid input without path or task disclosure', t => {
  const f = fixture(t);
  f.write('new folder/check.py', 'print(1)');
  assert.equal(f.plan('check').files[0].path, 'new folder/check.py');
  for (const args of [['--budget', '-1'],['--budget', '100x'],['--budget','0'],['--unknown']]) {
    const r = run('plan', '--task', 'never-echo', '--project', f.root, ...args);
    assert.notEqual(r.status, 0);
    assert.equal(r.stdout, '');
    assert.doesNotMatch(r.stderr, /never-echo|devcore sample/);
  }
  assert.notEqual(run('plan','--project',join(f.root,'new folder'),'--task','x').status, 0);
});
test('UTF-8 byte budget and per-file read cap are enforced', t => {
  const f = fixture(t);
  f.write('unicode.md', 'мир');
  f.write('large.md', 'мир'.repeat(100000));
  f.commit();
  const p = f.plan('мир', '--budget', '6');
  assert.equal(p.truncated, true);
  assert.equal(p.usedBytes, 6);
  assert.deepEqual(p.files.map(x => x.path), ['unicode.md']);
  assert.equal(f.plan('мир', '--budget', '5').usedBytes, 0);
});
test('change-only plans include a related test and allow scoped exclusions', t => {
  const f = fixture(t);
  f.write('app/cart.js','const price = 3;');
  f.write('tests/cart.test.js','check()');
  f.write('app/cart-old.js','original');
  f.write('app/cart-v2.js','newer');
  f.commit();
  f.write('app/cart.js','const price = 4;');
  f.write('app/cart-old.js','still old');
  f.write('app/cart-v2.js','latest');
  f.write('omit/skip.md','never share');
  const r = run('plan','--project',f.root,'--changes','--exclude','app/cart-old.js','--exclude','omit/','--json');
  assert.equal(r.status, 0, r.stderr);
  const p = JSON.parse(r.stdout);
  assert.deepEqual(p.files.map(x=>x.path).sort(),['app/cart-v2.js','app/cart.js','tests/cart.test.js']);
  assert.ok(p.files.some(x => x.reasons.includes('related test')));
  assert.equal(p.selectedCount,3);
  assert.equal(p.usedBytes,p.files.reduce((s,item)=>s+item.bytes,0));
  const result = run('plan','--project',f.root,'--changes','--exclude','../other');
  assert.notEqual(result.status,0);
});
test('byte and count totals distinguish candidates from scanned files', t => {
  const f = fixture(t);
  f.write('small.py','price');
  f.write('another.py','another price');
  f.write('readme.md','usage');
  f.commit();
  const p = f.plan('price','--budget','6');
  assert.equal(p.scannedCount,3);
  assert.equal(p.scannedBytes,23);
  assert.equal(p.omittedForBudget,1);
  assert.equal(p.usedBytes,5);
  assert.equal(p.selectedCount,1);
});

test('short task prose and repeated names stay scoped to the matching package', t => {
  const f = fixture(t);
  f.write('packages/billing/src/index.ts','export const InvoiceTotal = 1;');
  f.write('packages/billing/tests/index.test.ts','checkAmount()');
  f.write('packages/catalog/src/index.ts','export const Sale = 2; // проверка в системе');
  f.write('packages/catalog/tests/index.test.ts','checkProduct()');
  f.commit();
  const expected = ['packages/billing/src/index.ts','packages/billing/tests/index.test.ts'];
  for (const task of ['Fix the bug in InvoiceTotal','Проверь расчёт в InvoiceTotal и как он работает']) {
    assert.deepEqual(f.plan(task).files.map(x => x.path),expected);
  }
  f.write('packages/billing/src/index.ts','export const InvoiceTotal = 3;');
  const r = run('plan','--project',f.root,'--changes','--json');
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout).files.map(x => x.path),expected);
});

test('test prefix conventions, short identifiers and specific symbols work with prose', t => {
  const f = fixture(t);
  f.write('src/total.py','def AmountDue(): pass');
  f.write('tests/test_total.py','check_amount()');
  f.write('src/acc.py','UI = 1');
  f.write('src/borders.py','def AmountDuePreview(): pass');
  f.commit();
  assert.deepEqual(f.plan('UI').files.map(x => x.path), ['src/acc.py']);
  assert.deepEqual(f.plan('AmountDue').files[0].path, 'src/total.py');
  assert.ok(f.plan('AmountDue').files.some(x => x.path === 'tests/test_total.py'));
});

test('PowerShell command names keep their verb and noun together', t => {
  const f = fixture(t);
  f.write('scripts/files.ps1','function Get-ProjectFiles {}');
  f.write('unrelated.ps1','Get-Content data');
  f.write('other.ps1','Set-ProjectFiles');
  f.write('docs/guide.md','Reference for Set-ProjectFiles and Get-ProjectFiles');
  f.write('tests/guide.test.js','check()');
  f.commit();
  assert.deepEqual(f.plan('Review Get-ProjectFiles').files.map(x => x.path), ['docs/guide.md','scripts/files.ps1']);
});

test('a change finds its direct dependencies, consumers and differently named tests', t => {
  const f = fixture(t);
  f.write('app/currency.ts', 'export const rate = 1;');
  f.write('app/charge.ts', "import { rate } from './currency.js';\nexport const fee = rate;");
  f.write('views/cart.ts', "export {fee} from '../app/charge';");
  f.write('tests/basket.spec.ts', "// regression\nimport {\n fee\n} from '../app/charge.js';");
  f.write('tests/secondary.test.ts', "require('../views/cart');");
  f.write('tests/obsolete.test.ts', '/* import "./charge"; */\n// require("../app/charge")\nconst example = "import \'../app/charge\'";');
  f.commit();
  f.write('app/charge.ts', "import { rate } from './currency.js';\nexport const fee = rate * 2;");
  const call = (...args) => JSON.parse(run('plan','--project',f.root,'--json',...args).stdout);
  const p = call('--changes');
  assert.deepEqual(p.files.map(i => i.path), ['app/charge.ts', 'tests/basket.spec.ts', 'views/cart.ts', 'app/currency.ts']);
  assert.equal(p.files[1].line, 2);
  assert.ok(p.files[1].reasons.includes('imports app/charge.ts'));
  assert.ok(p.files[3].reasons.includes('imported by app/charge.ts'));
  assert.deepEqual(call('--changes','--no-links').files.map(i=>i.path),['app/charge.ts']);
  assert.equal(f.plan('fee').files.find(i => i.path==='app/charge.ts').line,2);
  const focus = call('--focus','views/cart.ts','--exclude','app/charge.ts');
  assert.deepEqual(focus.files.map(i=>i.path),['views/cart.ts','tests/secondary.test.ts']);
  assert.doesNotMatch(JSON.stringify(focus),/charge/);
});

test('focus follows unambiguous in-scope imports only and cannot widen exclusions', t => {
  const f=fixture(t);
  f.write('src/price.js', 'export const n = 1');
  f.write('src/price.ts', 'export const n = 2');
  f.write('src/one/index.js', 'export const n = 3');
  f.write('src/keys.js','secret');
  f.write('src/entry.cjs', "require('./price');import('./one');import './keys.js';require('../../src/price.js');");
  f.commit();
  const focus=(...args)=>run('plan','--project',f.root,'--json','--focus',...args);
  assert.deepEqual(JSON.parse(focus('src/entry.cjs').stdout).files.map(i=>i.path),['src/entry.cjs','src/one/index.js']);
  for (const arg of ['../foo', '/root', 'src/../price.ts', 'src/keys.js','src/missing.ts']) {
    assert.equal(focus(arg).status,1);
  }
  assert.equal(focus('src/price.ts','--changes').status,1);
  assert.equal(focus('src/price.ts','--task','price').status,1);
  assert.equal(focus('src/price.ts','--exclude','src').status,1);
});

test('agreement of two hints cannot displace the edited source from a tight budget', t => {
  const f = fixture(t);
  f.write('price.js', 'export const fare = 1;');
  f.write('price.test.js', "import './price.js';");
  f.commit();
  f.write('price.js', 'export const fare = 2;');
  const p = JSON.parse(run('plan','--project',f.root,'--changes','--budget','22','--json').stdout);
  assert.deepEqual(p.files.map(i=>i.path),['price.js']);
  assert.equal(p.omittedForBudget,1);
});

test('over-budget tests stay discoverable without contributing to the selected byte count', t => {
  const f = fixture(t);
  f.write('math.js','export const a=1;');
  f.write('tests/cart.test.js',"// fixture\nimport '../math.js';\n" + 'x'.repeat(200));
  f.commit();
  const r = run('plan','--project',f.root,'--focus','math.js','--budget','24','--json');
  const p = JSON.parse(r.stdout);
  assert.equal(p.selectedCount,1);
  assert.equal(p.usedBytes,17);
  assert.equal(p.scanTruncated,false);
  assert.equal(p.overBudget[0].path,'tests/cart.test.js');
  assert.equal(p.overBudget[0].line,2);
  assert.equal(p.overBudget[0].bytes,232);
  assert.doesNotMatch(r.stdout,/fixture|xxx/);
});

test('directory shorthand can refer to an unambiguous in-repo index', t => {
  const f = fixture(t);
  f.write('index.js','module.exports = 1;');
  f.write('tests/basket.js',"const cart = require('..');");
  f.write('src/billing/index.js',"const fee = 1;");
  f.write('src/billing/check.js',"const math = require('.');");
  f.commit();
  const focus = path => JSON.parse(run('plan','--project',f.root,'--focus',path,'--json').stdout).files.map(f=>f.path);
  assert.deepEqual(focus('tests/basket.js'),['tests/basket.js','index.js']);
  assert.deepEqual(focus('src/billing/check.js'),['src/billing/check.js','src/billing/index.js']);
});
