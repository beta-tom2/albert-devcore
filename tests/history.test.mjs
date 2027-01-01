import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { trackedNames, filesIn } from '../lib/scan.mjs';
import { historyHints } from '../lib/history.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'devcore history '));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
  Object.assign(env, { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: join(root, '.git/empty'),
    GIT_AUTHOR_NAME: 'HiddenName', GIT_AUTHOR_EMAIL: 'hidden@example.invalid',
    GIT_COMMITTER_NAME: 'HiddenName', GIT_COMMITTER_EMAIL: 'hidden@example.invalid' });
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { env, encoding: 'utf8', stdio: 'pipe' });
  git('init', '--quiet', '--template=');
  let sequence = 0;
  function edit(...paths) {
    for (const path of paths) writeFileSync(join(root, path), 'hidden-content ' + ++sequence + '\n');
  }
  function commit(day, ...paths) {
    env.GIT_COMMITTER_DATE = env.GIT_AUTHOR_DATE = new Date(Date.UTC(2025, 0, day)).toISOString();
    edit(...paths);
    git('add', '--all');
    git('commit', '-qm', 'hidden-message');
  }
  function hints(seeds, limit) {
    const scan = filesIn(root, ['omit.py']);
    return historyHints(scan.git, scan.records, new Set(seeds), limit);
  }
  return { root, git, edit, commit, hints };
}

test('requires repeated commits and only reports allowed current paths, even with spaces', t => {
  const f = fixture(t);
  const a = 'привет world.ts', b = 'billing.py';
  const paths = [a, b, 'credentials.json', 'omit.py'];
  if (process.platform !== 'win32') paths.push('\u00011234567890', 'odd\npath.js');
  f.edit(a);
  assert.deepEqual(f.hints([a]).matches, []);
  assert.equal(f.hints([a]).truncated, false);
  f.commit(1, ...paths);
  f.commit(2, ...paths);
  assert.deepEqual(f.hints([a]).matches, []); // Initial import is not evidence.
  f.commit(3, ...paths);
  f.edit(a, 'pending.ts');
  f.git('add', '--all');
  const before = f.git('status', '--porcelain');
  const result = f.hints([a, 'omit.py', 'pending.ts']);
  assert.deepEqual(result.matches.map(({ path, via, count }) => [path, via, count]), [[b, a, 2]]);
  assert.ok(result.matches[0].score > 0 && result.matches[0].score <= 1);
  assert.equal(result.truncated, false);
  assert.doesNotMatch(JSON.stringify(result), /hidden|odd|credentials|omit|pending|1234567890/i);
  assert.equal(f.git('status', '--porcelain'), before);
});

test('recent co-edits rank higher, and unrelated seeds never pool evidence', t => {
  const f = fixture(t);
  const a = 'main.ts', b = 'bridge.py', old = 'aaa.py', recent = 'zzz.py', noise = 'noise.txt';
  f.commit(1, a, b, old, recent, noise);
  // Keep the edit sizes equal so this isolates the effect of age.
  f.commit(2, a, old, 'ignored.bin');
  f.commit(3, a, old, 'ignored.bin');
  f.commit(4, a, noise);
  f.commit(5, b, noise);
  f.commit(201, a, b, recent);
  f.commit(202, a, b, recent);
  const result = f.hints([a, b]);
  assert.deepEqual(result.matches.map(m => m.path), [recent, old]);
  assert.equal(result.matches[0].via, b);
  assert.ok(result.matches[0].score > result.matches[1].score);
  assert.deepEqual(result, f.hints([b, a]));
  const limited = f.hints([a], 2);
  assert.equal(limited.truncated, true);
  assert.equal(limited.commits, 2);
  assert.deepEqual(limited.matches.map(m => m.path), [b, recent]);
  // At a shallow boundary the oldest snapshot must not become a spurious co-edit.
  writeFileSync(join(f.root, '.git/shallow'), f.git('rev-parse', 'HEAD~1'));
  const shallow = f.hints([a]);
  assert.equal(shallow.shallow, true);
  assert.equal(shallow.truncated, true);
  assert.deepEqual(shallow.matches, []);
});

test('bulk commits stay excluded before path filtering', t => {
  const f = fixture(t);
  const files = ['main.py', 'helper.py', ...Array.from({ length: 95 }, (_, i) => 'ignored' + i + '.bin')];
  f.commit(1, ...files);
  f.commit(2, 'main.py', 'helper.py');
  f.commit(3, ...files);
  const result = f.hints(['main.py']);
  assert.equal(result.skippedBroad, 1);
  assert.deepEqual(result.matches, []);
});

test('unavailable history does not echo Git errors and empty seeds skip Git', () => {
  const records = Object.freeze([Object.freeze({path: 'main.ts'}), Object.freeze({path: 'tests.ts'})]);
  let called = false;
  function broken() { called = true; throw Error('private details'); }
  assert.deepEqual(historyHints(broken, records, new Set(['other.js'])).matches, []);
  assert.equal(called, false);
  const result = historyHints(broken, records, new Set(['main.ts']));
  assert.equal(result.truncated, true);
  assert.equal(result.unavailable, true);
  assert.doesNotMatch(JSON.stringify(result), /private/);
});

test('the history and result caps are deterministic even when scores tie', t => {
  const f = fixture(t);
  const a = 'focus.js';
  const neighbors = Array.from({ length: 65 }, (_, i) => 'path' + String(i).padStart(2, '0') + '.js');
  f.commit(1, a);
  for (let i = 0; i < neighbors.length; i += 13) {
    const group = neighbors.slice(i, i + 13);
    f.commit(2, a, ...group);
    f.commit(2, a, ...group);
  }
  const result = f.hints([a]);
  assert.deepEqual(result.matches.map(m => m.path), neighbors.slice(0, 64));
  assert.equal(result.truncated, true);
  assert.throws(() => historyHints(null, [], new Set(), 3001), RangeError);
});

test('merge commits do not inflate support, broad companions get less weight', t => {
  const f = fixture(t);
  const seed = 'src.js', sibling = 'totals.py', common = 'README.md';
  f.commit(1, seed, sibling, common);
  f.commit(2, seed, sibling, common);
  f.commit(3, seed, sibling, common);
  f.commit(4, common);
  f.git('branch', 'before-merge');
  f.git('checkout', '-qb', 'side');
  f.commit(5, 'another.js');
  f.git('checkout', '-q', 'before-merge');
  f.commit(6, 'unrelated.js');
  f.git('merge', '--no-ff', '--quiet', '-m', 'hidden-merge', 'side');
  const result = f.hints([seed]);
  assert.equal(result.commits, 6);
  assert.deepEqual(result.matches.map(m => m.path), [sibling, common]);
  assert.ok(result.matches[0].score > result.matches[1].score);
});

test('small joint edits outweigh a shared sweep with equal pair counts',t=>{
  const f=fixture(t);
  f.commit(1,'seed.js');
  f.commit(2,'seed.js','direct.js');
  f.commit(2,'seed.js','direct.js');
  f.commit(2,'seed.js','batch.js','docs.txt','work.txt');
  f.commit(2,'seed.js','batch.js','docs.txt','work.txt');
  const matches=f.hints(['seed.js']).matches;
  assert.equal(matches[0].path,'direct.js');
  assert.ok(matches[0].score>matches[1].score);
});

test('history-only inventory has no source or untracked paths, and public names stays opt-in',t=>{
  const f=fixture(t);
  const items=['app.unknown','get-config.js','main.js','settings.yaml','credentials.json','omit.js'];
  for (let day=1;day<=3;day++) f.commit(day,...items);
  f.edit('scratch.js');
  const list=toggle=>trackedNames(f.root,['omit.js'],toggle).records;
  assert.deepEqual(list(false),[{path:'app.unknown'},{path:'main.js'}]);
  assert.deepEqual(list(true).map(f=>f.path),['app.unknown','get-config.js','main.js','settings.yaml']);
  assert.ok(filesIn(f.root).records.every(f=>!f.path.includes('config')));
  const cli=new URL('../devcore.mjs',import.meta.url);
  const args=[fileURLToPath(cli),'history','--project',f.root,'--focus','main.js','--exclude','omit.js','--json'];
  const run=(...opts)=>execFileSync(process.execPath,[...args,...opts],{encoding:'utf8'});
  assert.deepEqual(JSON.parse(run()).matches.map(m=>m.path),['app.unknown']);
  const out=run('--public-names');
  assert.equal(JSON.parse(out).matches.length,3);
  assert.doesNotMatch(out,/credentials|hidden-content|omit.js|scratch/);
});

test('follow exact renames across commits without leaking past names or joining reused paths',t=>{
  const f=fixture(t);
  f.commit(1,'seed.js');
  f.commit(2,'seed.js','earlier.js');
  f.commit(3,'seed.js','earlier.js');
  f.git('mv','earlier.js','moved.js');
  f.git('commit','-qm','move');
  assert.deepEqual(f.hints(['seed.js']).matches.map(m=>[m.path,m.count]),[['moved.js',2]]);
  f.commit(5,'earlier.js','seed.js');
  assert.deepEqual(f.hints(['seed.js']).matches.map(m=>[m.path,m.count]),[['moved.js',2]]);
  assert.deepEqual(f.hints(['earlier.js']).matches,[]);
  f.git('rm','moved.js');
  f.git('commit','-qm','delete');
  f.commit(7,'moved.js');
  assert.deepEqual(f.hints(['moved.js']).matches,[]);
});

test('sparse leads need an explicit request, exactly two touched files and no recurring partner', t => {
  const f = fixture(t);
  const a = 'focus.ts', b = 'rare.py', c = 'newer.py';
  f.commit(1, a, b, c);
  f.commit(2, a, b);
  f.commit(3, a, c);
  f.commit(4, a, 'other.ts', 'omit.py'); // Still a three-way edit before filtering.
  f.commit(5, a, 'credentials.json');
  function query(seeds = [a], sparse = true) {
    const scan = trackedNames(f.root, ['omit.py']);
    return historyHints(scan.git, scan.records, new Set(seeds), undefined, {sparse});
  }
  assert.deepEqual(query([a], false).leads, []);
  assert.deepEqual(query().matches, []);
  assert.deepEqual(query().leads, [
    {path:c, via:a, count:1, kind:'single-pair', ageDays:2},
    {path:b, via:a, count:1, kind:'single-pair', ageDays:3},
  ]);
  assert.equal(query().oneOffPairs, 3);
  assert.deepEqual(query([a,b]).leads, []);
  f.commit(6, a, b);
  assert.deepEqual(query().leads, []);
  assert.deepEqual(query().matches.map(m => [m.path, m.count]), [[b, 2]]);
});

test('sparse leads cap at three and a commit containing an exact move is not a two-file lead', t => {
  const f = fixture(t);
  f.commit(1, 'focus.ts', 'move.ts');
  for (let i=2; i<=6; i++) f.commit(i, 'focus.ts', i+'.ts');
  f.git('mv','move.ts','renamed.ts');
  f.commit(7, 'focus.ts','with-move.ts');
  const scan = trackedNames(f.root);
  const result = historyHints(scan.git, scan.records, new Set(['focus.ts']), undefined, {sparse:true});
  assert.deepEqual(result.leads.map(m=>m.path), ['6.ts','5.ts','4.ts']);
  assert.deepEqual(result.matches, []);
});

// Git output imitation keeps boundary tests fast even on Windows.
function longHistory(size, changes, failAfterFirst = false) {
  const calls = [];
  const head = 'a'.repeat(40);
  function git(...args) {
    if (args.includes('rev-parse')) return ['false\n' + head + '\n'];
    assert.equal(args.at(-2), head);
    const skip = Number(args.find(a=>a.startsWith('--skip='))?.split('=')[1] || 0);
    calls.push(skip);
    if (skip && failAfterFirst) throw Error('private');
    const count = Number(args.find(a=>a.startsWith('--max-count=')).split('=')[1]);
    const batch = [];
    for (let i=skip; i<Math.min(skip + count, size); i++) {
      batch.push('\x01' + (20000 - i), ...(changes[i] || ['M', 'other.ts']));
    }
    return batch;
  }
  const records = ['focus.ts', 'peer.py', 'two.ts', 'third.ts'].map(path=>({path}));
  return {calls, run: (limit, seeds=['focus.ts']) => historyHints(git, records, new Set(seeds), limit)};
}

test('sparse single focus can recover co-edits across a 3,000-commit boundary and an exact move', () => {
  const events = {
    23:['M','focus.ts','M','peer.py'],
    2999:['R100','earlier.py','peer.py'],
    3000:['M','focus.ts','M','earlier.py']
  };
  const bounded = longHistory(3001, events);
  const first = bounded.run(3000);
  assert.deepEqual(first.matches, []);
  assert.equal(first.truncated, true);
  assert.deepEqual(bounded.calls, [0]);
  const adaptive = longHistory(3001, events);
  const result = adaptive.run();
  assert.deepEqual(adaptive.calls,[0,3000]);
  assert.equal(result.commits, 3001);
  assert.equal(result.truncated, false);
  assert.deepEqual(result.matches.map(m=>[m.path,m.count]), [['peer.py',2]]);
  assert.doesNotMatch(JSON.stringify(result), /earlier/);
  const multiple = longHistory(3001, events);
  multiple.run(undefined, ['focus.ts','two.ts']);
  assert.deepEqual(multiple.calls,[0]);
});

test('stop on enough partners, a new file, the 12,000-commit cap or a failed extension', () => {
  const partners = ['M','focus.ts','M','peer.py','M','two.ts','M','third.ts'];
  const enough = longHistory(5000, {0:partners, 1:partners});
  assert.equal(enough.run().matches.length,3);
  assert.deepEqual(enough.calls,[0]);
  const born = longHistory(5000, {10:['A','focus.ts']});
  assert.equal(born.run().commits,3000);
  assert.deepEqual(born.calls,[0]);
  const incomplete = longHistory(13000, {});
  const result = incomplete.run();
  assert.equal(result.commits,12000);
  assert.equal(result.truncated,true);
  assert.deepEqual(incomplete.calls,[0,3000,6000,9000]);
  const pair = partners.slice(0,4);
  const failed = longHistory(5000,{0:pair,1:pair},true).run();
  assert.equal(failed.commits,3000);
  assert.equal(failed.matches[0].count,2);
  assert.equal(failed.truncated,true);
  assert.equal(failed.extensionFailed,true);
  assert.doesNotMatch(JSON.stringify(failed), /private/);
});
