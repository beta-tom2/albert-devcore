import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { trackedNames, filesIn } from '../lib/scan.mjs';
import { cacheGit, historyHints } from '../lib/history.mjs';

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
  function hints(seeds, limit, options) {
    const scan = filesIn(root, ['omit.py']);
    return historyHints(scan.git, scan.records, new Set(seeds), limit, options);
  }
  return { root, git, edit, commit, hints, env };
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
  assert.deepEqual(shallow.diagnostics.limits, ['shallow']);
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
  assert.equal(result.diagnostics.state, 'unavailable');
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
  assert.deepEqual(result.diagnostics.limits, ['matches']);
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

test('edited renames are opt-in, count the move edit and stop at path reuse', t => {
  const f = fixture(t);
  const before = 'earlier.js', after = 'moved.js', seed = 'seed.js';
  const body = Array.from({length:40}, (_, i) => 'const value' + i + ' = ' + i + ';\n').join('');
  f.commit(1, seed);
  writeFileSync(join(f.root, before), body);
  f.commit(2, seed);
  f.git('mv', before, after);
  writeFileSync(join(f.root, after), body + 'export {value0};\n');
  f.commit(3, seed);
  assert.match(f.git('diff', '--name-status', '--find-renames=80%', 'HEAD~1', 'HEAD'), /^R0[89]\d/m);
  const options = {followEdits:true, sparse:true};
  assert.deepEqual(f.hints([seed]).matches, []);
  const result = f.hints([seed], undefined, options);
  assert.deepEqual(result.matches.map(m => [m.path, m.count]), [[after, 2]]);
  assert.equal(result.diagnostics.editedMoves, 1);
  assert.doesNotMatch(JSON.stringify(result), /earlier|value0|hidden/);
  assert.deepEqual(f.hints([seed], 1, options).leads, []);
  f.commit(4, before, seed);
  assert.deepEqual(f.hints([before], undefined, options).matches, []);
  assert.deepEqual(f.hints([after], undefined, options).matches.map(m => [m.path, m.count]), [[seed, 2]]);
  f.git('rm', after);
  f.commit(5);
  f.commit(6, after);
  assert.deepEqual(f.hints([after], undefined, options).matches, []);
});

test('diagnostics distinguish single edits, excluded partners, rare and repeated pairs', t => {
  const f = fixture(t);
  const seed = 'seed.js';
  const info = limit => f.hints([seed], limit).diagnostics;
  f.commit(1, seed);
  assert.equal(info().state, 'no-history');
  f.commit(2, 'other.js');
  assert.equal(info().state, 'no-seed-edits');
  f.commit(3, seed);
  assert.equal(info().state, 'solo');
  f.commit(4, seed, 'omit.py');
  assert.equal(info().state, 'no-partners');
  f.commit(5, seed, 'other.js');
  assert.equal(info().state, 'no-repeat');
  f.commit(6, seed, 'other.js');
  assert.deepEqual(info(), {
    state:'few', seedCommits:4, soloCommits:1, noPartnerCommits:1, jointCommits:2,
    repeatedPairs:1, editedMoves:0, limits:[]
  });
  assert.deepEqual(info(2).limits, ['history']);
  assert.equal(f.hints(['omit.py']).diagnostics.state, 'ineligible');
  assert.deepEqual(f.hints([seed, 'other.js']).suggestions, []);
});

test('one benchmark snapshot reuses identical Git calls, keeps modes separate and never caches failures', t => {
  const f = fixture(t);
  for (let day = 1; day <= 3; day++) f.commit(day, 'a.js', 'b.js');
  const scan = trackedNames(f.root);
  const calls = [];
  const cached = cacheGit((...args) => {
    calls.push(args);
    if (calls.length === 1) throw Error('temporary error');
    return scan.git(...args);
  });
  const query = (path, followEdits = false) => historyHints(cached, scan.records, new Set([path]), undefined, {followEdits});
  assert.equal(query('a.js').unavailable, true);
  assert.deepEqual(query('a.js'), f.hints(['a.js']));
  assert.deepEqual(query('b.js'), f.hints(['b.js']));
  assert.equal(calls.length, 3);
  assert.deepEqual(query('a.js', true).matches, query('a.js').matches);
  assert.equal(calls.length, 4);
  for (const arg of ['--find-renames=80%', '-l128', '--no-textconv', '--no-ext-diff']) {
    assert.ok(calls.at(-1).includes(arg));
  }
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
  return {calls, run: (limit, seeds=['focus.ts'], opts) => historyHints(git, records, new Set(seeds), limit, opts)};
}

test('edited moves enforce the score boundary, preserve broad-edit limits and reject malformed pages', () => {
  const options = {followEdits:true};
  const events = {
    0:['M','focus.ts','R080','prior.py','peer.py'],
    1:['M','focus.ts','M','prior.py']
  };
  assert.equal(longHistory(2, events).run().unavailable, true);
  const run = () => longHistory(2, events).run(undefined, undefined, options);
  assert.deepEqual(run().matches.map(m => [m.path, m.count]), [['peer.py',2]]);
  events[0].push(...Array.from({length:95}, (_,i) => ['M','ignored-' + i]).flat());
  const broad = run();
  assert.equal(broad.skippedBroad, 1);
  assert.deepEqual(broad.matches, []);
  assert.equal(broad.oneOffPairs, 1); // The move is still tracked backwards.
  events[0] = ['R079','prior.py','peer.py'];
  assert.equal(run().unavailable, true);
  events[1] = ['R085','prior.py'];
  events[0] = ['M','focus.ts'];
  assert.equal(run().unavailable, true);
});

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
  assert.deepEqual(result.diagnostics.limits,['history']);
  assert.equal(result.commits,12000);
  assert.equal(result.truncated,true);
  assert.deepEqual(incomplete.calls,[0,3000,6000,9000]);
  const pair = partners.slice(0,4);
  const failed = longHistory(5000,{0:pair,1:pair},true).run();
  assert.equal(failed.commits,3000);
  assert.equal(failed.matches[0].count,2);
  assert.equal(failed.truncated,true);
  assert.equal(failed.extensionFailed,true);
  assert.deepEqual(failed.diagnostics.limits,['extension']);
  assert.doesNotMatch(JSON.stringify(failed), /private/);
});

test('history CLI explains counts without disclosing filtered names or putting guesses into a plan',t=>{
  const f=fixture(t);
  f.commit(1,'price.ts','price.test.ts','settings.js','secret.js','omit.js');
  f.commit(2,'price.ts','settings.js','secret.js','omit.js');
  const cli=fileURLToPath(new URL('../devcore.mjs',import.meta.url));
  const run=(mode,...opts)=>execFileSync(process.execPath,[cli,mode,'--project',f.root,'--focus','price.ts','--exclude','omit.js',...opts],{encoding:'utf8'});
  const plain=run('history','--explain','--follow-edits');
  assert.match(plain,/No eligible companions/);
  assert.match(plain,/possible test counterpart/);
  const out=run('history','--explain','--json');
  assert.doesNotMatch(plain+out,/secret\.js|omit\.js|settings\.js|hidden-content|hidden-message/);
  const data=JSON.parse(out);
  assert.deepEqual(data.diagnostics.filtered,{excluded:1,policy:1,configuration:1,ignored:0});
  assert.equal(data.suggestions[0].kind,'test-name');
  assert.equal(data.matches.length,0);
  assert.equal(JSON.parse(run('history','--json')).diagnostics.filtered,undefined);
  const plan=JSON.parse(run('plan','--history','--json'));
  assert.equal(plan.history.suggestions,undefined);
  assert.equal(plan.history.matches,0);
});

test('a policy-blocked path cannot be confirmed using an explicit exclusion', t => {
  const f=fixture(t);
  f.commit(1,'price.ts','secret.js','settings.js');
  const summary=options => trackedNames(f.root,options).filtered;
  assert.deepEqual(summary(['missing.ts']),summary(['secret.js','settings.js']));
});

test('1.4 standalone history separates public-name and move permissions and preserves classic ordering',t=>{
  const f=fixture(t);
  f.commit(1,'sample.ts','config.ts','secret.ts','sample.spec.ts');
  f.commit(2,'sample.ts','config.ts','secret.ts');
  f.commit(3,'sample.ts','config.ts','secret.ts');
  const cli=fileURLToPath(new URL('../devcore.mjs',import.meta.url));
  const run=(...opts)=>JSON.parse(execFileSync(process.execPath,[cli,'history','--project',f.root,
    '--focus','sample.ts','--json',...opts],{encoding:'utf8'}));
  const regular=run(), moves=run('--follow-edits'), classic=run('--classic');
  for(const entry of [regular,moves,classic]) assert.doesNotMatch(JSON.stringify(entry),/secret\.ts|config\.ts/);
  const expanded=run('--public-names','--sparse','--follow-edits');
  assert.equal(expanded.suggestions[0].path,'config.ts');
  assert.doesNotMatch(JSON.stringify(expanded),/secret\.ts|hidden-message/);
  assert.deepEqual(run('--public-names','--exclude','config.ts').suggestions,regular.suggestions);
  assert.deepEqual(regular.matches,classic.matches);
});

test('1.7 CLI explains a large folder group without disclosing rejected paths or feeding the planner', t=>{
  const f=fixture(t);
  const focus='billing/total.ts', peer='billing/order.ts';
  mkdirSync(join(f.root,'billing'));
  f.commit(1,'baseline.ts');
  f.commit(2,focus,peer,'billing/omit.ts','billing/settings.ts','billing/credentials.ts',
    ...Array.from({length:202},(_,i)=>'shared'+i+'.ts'));
  const cli=fileURLToPath(new URL('../devcore.mjs',import.meta.url));
  const run=(cmd,...flags)=>execFileSync(process.execPath,[cli,cmd,'--project',f.root,
    '--focus',focus,'--exclude','billing/omit.ts',...flags],{encoding:'utf8'});
  const plain=run('history','--explain');
  const json=run('history','--json');
  assert.match(plain,/small folder group/);
  assert.match(plain,/Recurring history .*96 paths/);
  assert.match(plain,/Large changes involving the focus/);
  assert.doesNotMatch(plain+json,/settings\.ts|omit\.ts|credentials\.ts|hidden-message|hidden-content/);
  assert.deepEqual(JSON.parse(json).suggestions,[{kind:'batch-local',path:peer,count:0,support:1}]);
  assert.deepEqual(JSON.parse(run('history','--classic','--json')).suggestions,[]);
  assert.equal(JSON.parse(run('plan','--history','--json')).history.matches,0);
});

test('1.8 CLI distinguishes name evidence from a weak package link and protects exclusions',t=>{
  const f=fixture(t);
  const a='packages/cart/view/amount.ts', b='packages/cart/core/amount.ts';
  const c='packages/cart/model/summary.ts', d='packages/cart/model/omit.ts';
  for (const dir of ['view','core','model']) mkdirSync(join(f.root,'packages/cart',dir),{recursive:true});
  f.commit(1,'baseline.ts');
  f.commit(2,a,c,d,'packages/cart/core/credentials.ts',...Array.from({length:98},(_,i)=>'shared'+i+'.ts'));
  f.commit(3,a,b);
  const cli=fileURLToPath(new URL('../devcore.mjs',import.meta.url));
  const run=(...options)=>execFileSync(process.execPath,[cli,'history','--project',f.root,
    '--focus',a,'--exclude',d,...options],{encoding:'utf8'});
  const plain=run('--explain');
  assert.match(plain,/matching filename/);
  assert.match(plain,/small package group/);
  const raw=run('--json','--explain');
  assert.doesNotMatch(plain+raw,/credentials|omit\.ts|hidden-message|hidden-content/);
  const data=JSON.parse(raw);
  assert.deepEqual(data.matches,[]);
  assert.deepEqual(data.suggestions.map(s=>[s.kind,s.path,s.count]),
    [['role-pair',b,1],['batch-module',c,1]]);
  assert.deepEqual(JSON.parse(run('--json','--exclude','packages/cart/model')).suggestions,
    data.suggestions.slice(0,1));
  assert.deepEqual(JSON.parse(run('--json','--classic')).suggestions,[]);
});

test('1.9 explains a change to the first suggestion without leaking commit metadata', t => {
  const f=fixture(t);
  const files=['src/cart-price.ts','src/model.ts','tests/cart_price.spec.ts'];
  for (const dir of ['src','tests']) mkdirSync(join(f.root,dir));
  for (const day of [1,2,3]) f.commit(day,...files);
  const args=[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),'history','--project',f.root,'--focus',files[0]];
  const cli=(...extra)=>execFileSync(process.execPath,[...args,...extra],{encoding:'utf8'});
  const data=JSON.parse(cli('--explain','--json'));
  assert.equal(data.suggestions[0].path,files[2]);
  assert.deepEqual(data.diagnostics.firstChoice,{reason:'module-name',jointEdits:2});
  const output=cli('--explain');
  assert.match(output,/First suggestion .*matching module name/);
  assert.doesNotMatch(output,/hidden-message|HiddenName|hidden-content|hidden@example/);
  assert.doesNotMatch(cli(),/First suggestion/);
});

test('1.9 splits oversized Git logs without losing co-edits across the split', t => {
  const f=fixture(t);
  // Two reused trees create over 8 MiB of name/status records. No file
  // content or large working directory is needed for the history scan.
  const input=(args,data)=>execFileSync('git',['-C',f.root,...args],{
    input:data, encoding:'utf8',stdio:'pipe',
    env:f.env
  }).trim();
  const names=Array.from({length:92},(_,i)=>'shared_'+String(i).padStart(3,'0')+'x'.repeat(96)+'.ts');
  const trees=['a','b'].map(text=>{
    const blob=input(['hash-object','-w','--stdin'],text);
    return input(['mktree'],['focus.ts','peer.ts',...names].map(name=>'100644 blob '+blob+'\t'+name+'\n').join(''));
  });
  const commands=[];
  for (let i=0;i<901;i++) {
    commands.push('commit refs/heads/split-history','committer Test <test@example.invalid> '+(1700000000+i)+' +0000',
      'data 1','x','deleteall','M 040000 '+trees[i%2]+' src','');
  }
  input(['fast-import','--quiet'],commands.join('\n')+'\ndone\n');
  f.git('symbolic-ref','HEAD','refs/heads/split-history');
  f.git('read-tree','HEAD');
  const {git,records}=trackedNames(f.root);
  const run=limit=>historyHints(git,records,new Set(['src/focus.ts']),limit,{forecast:true});
  const result=run(900);
  assert.equal(result.unavailable,false);
  assert.equal(result.commits,900);
  assert.equal(result.matches.find(m=>m.path==='src/peer.ts').count,900);
  assert.equal(run(300).commits,300);
});

test('1.10 output inventory admits only narrow tracked names without changing planner access', t => {
  const f=fixture(t);
  const allowed=['dist/widget.min.js','app/build/index.cjs','bin/cli.mts','lib/DIST/view.tsx'];
  const blocked=['dist/ignored.js','dist/apiKey.js','dist/credentials.js','dist/.hidden.ts',
    'dist/accessToken.ts','dist/PRIVATE/user.ts','dist/PROD/pkg.js','dist/oauth/client.js',
    'dist/clientKeyBundle.ts','dist/local.js','dist/auth-service.js','dist/SessionID.ts',
    'dist/settings.js','dist/appConfig.ts','dist/.env.js','dist/env.prod.js',
    'dist/passwordStore.js','dist/secret-token.js','dist/config/app.ts','dist/data.json',
    'dist/widget.js.map','dist/archive.zip.ts.map','dist/vendor/pkg.js','node_modules/dist/pkg.js',
    'vendor/build/widget.js','bin/coverage/summary.js','dist/.cache/lib.js','obj/dist/tool.ts',
    'dist/user info.js','dist/api_key.json.js','dist/client-token.js'];
  if (process.platform !== 'win32') blocked.push('dist/token\\path.ts','dist/odd\npath.ts','dist/meta:stream.ts');
  for (const path of [...allowed,...blocked]) mkdirSync(join(f.root,path.slice(0,path.lastIndexOf('/'))),{recursive:true});
  f.commit(1,'main.ts',...allowed,...blocked);
  writeFileSync(join(f.root,'.gitignore'),'dist/ignored.js\n');
  f.edit('dist/untracked.ts');
  const hash=f.git('rev-parse','HEAD:main.ts').trim();
  f.git('update-index','--add','--cacheinfo','120000,'+hash+',dist/link.js');
  const scan=(opts=[],flag=false)=>trackedNames(f.root,opts,false,flag);
  assert.deepEqual(scan().records,[{path:'main.ts'}]);
  assert.equal(scan().filtered.outputs,allowed.length);
  assert.deepEqual(scan(['dist/widget.min.js']).filtered,scan(['dist/missing.js']).filtered);
  assert.deepEqual(scan(['dist/secret-token.js'],true).filtered,scan(['dist/missing.js'],true).filtered);
  assert.deepEqual(scan([],true).records,[...allowed,'main.ts'].sort().map(path=>({path})));
  assert.equal(scan([],true).filtered.outputs,undefined);
  assert.ok(trackedNames(f.root,[],true).records.every(item=>item.path==='main.ts'));
  assert.ok(filesIn(f.root).records.every(item=>item.path==='main.ts'));
});

test('1.10 CLI keeps tracked outputs opt-in, honors exclusions and separates blob and config permissions', t => {
  const f=fixture(t);
  mkdirSync(join(f.root,'dist'));
  for (const day of [1,2,3]) f.commit(day,'price.ts','dist/price.min.js','dist/config.ts','dist/secret.ts','dist/total.js');
  const cli=fileURLToPath(new URL('../devcore.mjs',import.meta.url));
  const run=(mode,focus,...flags)=>execFileSync(process.execPath,[cli,mode,'--project',f.root,
    '--focus',focus,...flags],{encoding:'utf8',stdio:'pipe'});
  const data=(...flags)=>JSON.parse(run('history','price.ts','--json',...flags));
  assert.equal(data().diagnostics.filtered,undefined);
  assert.equal(data('--explain').diagnostics.filtered.outputs,2);
  assert.equal(data('--public-names').matches.length,0);
  assert.doesNotMatch(run('history','price.ts','--explain'),/dist\/|hidden-content|hidden-message/);
  const opts=['--tracked-outputs','--explain','--exclude','DIST\\total.js'];
  const result=data(...opts);
  assert.deepEqual(result.matches.map(m=>[m.path,m.count]),[['dist/price.min.js',2]]);
  assert.doesNotMatch(JSON.stringify(result)+run('history','price.ts',...opts),/secret\.ts|config\.ts|total\.js|hidden-content|hidden-message/);
  assert.equal(data('--tracked-outputs','--exclude','DiST').matches.length,0);
  assert.match(run('history','dist/price.min.js','--tracked-outputs'),/price\.ts/);
  for (const name of ['dist/price.min.js','dist/secret.ts','dist/missing.js']) {
    assert.throws(()=>run('history',name),e=>e.stderr.trim()==='Tracked path unavailable or excluded.');
  }
  for (const name of ['dist/secret.ts','dist/config.ts','dist/missing.js']) {
    assert.throws(()=>run('history',name,'--tracked-outputs'),e=>e.stderr.trim()==='Tracked path unavailable or excluded.');
  }
  for (const flag of ['--public-names','--follow-edits']) {
    assert.throws(()=>run('history','price.ts','--tracked-outputs',flag));
  }
  assert.throws(()=>run('plan','price.ts','--tracked-outputs'));
});

test('1.10 CLI sweep fallback keeps ignored and excluded siblings out of every result', t=>{
  const f=fixture(t);
  mkdirSync(join(f.root,'parts'));
  const focus='parts/main.ts', peer='parts/a.ts';
  const blocked=['parts/secret.js','parts/hidden-by-user.ts','parts/ignored.ts'];
  const files=[focus,peer,...blocked,...Array.from({length:208},(_,i)=>'parts/b'+i+'.ts')];
  f.commit(1,...files);
  f.commit(2,...files);
  for (const [i,path] of [peer,...blocked].entries()) f.commit(3+i,path);
  writeFileSync(join(f.root,'.gitignore'),'parts/ignored.ts\n');
  const args=[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),'history','--project',f.root,
    '--focus',focus,'--exclude','parts/hidden-by-user.ts','--explain'];
  const cli=(...extra)=>execFileSync(process.execPath,[...args,...extra],{encoding:'utf8'});
  const data=JSON.parse(cli('--json'));
  assert.deepEqual(data.matches,[]);
  assert.deepEqual(data.suggestions,[{kind:'sweep-sibling',path:peer,count:0,support:1}]);
  assert.match(cli(),/active sibling/);
  assert.doesNotMatch(JSON.stringify(data)+cli(),/secret\.js|hidden-by-user|ignored\.ts/);
  assert.deepEqual(JSON.parse(cli('--exclude',peer,'--json')).suggestions,[]);
});

test('1.11 default history explains one-off activity without widening path access',t=>{
  const f=fixture(t);
  for (const dir of ['lib','ui','dist']) mkdirSync(join(f.root,dir));
  const focus='lib/tax.ts', peer='ui/report.ts';
  const hidden=['dist/client.js','ui/auth.js','ui/config.ts','ui/private.ts','ui/ignored.ts','ui/skip.ts'];
  f.commit(1,focus,peer,...hidden);
  f.commit(2,focus,peer,...hidden);
  f.commit(3,peer,...hidden);
  f.commit(4,peer,...hidden);
  writeFileSync(join(f.root,'.gitignore'),'ui/ignored.ts\n');
  const cli=(...extra)=>execFileSync(process.execPath,[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),
    'history','--project',f.root,'--focus',focus,'--exclude','ui/skip.ts',...extra],{encoding:'utf8'});
  const data=JSON.parse(cli('--json','--explain'));
  assert.deepEqual(data.suggestions,[{kind:'active-pair',path:peer,count:1,support:2}]);
  assert.deepEqual(data.matches,[]);
  assert.deepEqual(data.leads,[]);
  assert.match(cli(),/one joint edit.*2 separate edits/);
  const output=cli('--explain')+JSON.stringify(data);
  for (const name of [...hidden,'hidden-content','hidden-message','HiddenName']) assert.ok(!output.includes(name));
  assert.deepEqual(JSON.parse(cli('--json','--exclude','ui')).suggestions,[]);
  assert.deepEqual(JSON.parse(cli('--json','--classic')).suggestions,[]);
});

test('1.11 two-file links use admitted names and never expose hidden source paths',t=>{
  const f=fixture(t);
  for (const dir of ['lib','ui','dist']) mkdirSync(join(f.root,dir));
  const focus='lib/fare.ts', anchor='lib/rates.ts', peer='ui/list.ts';
  const hidden=['dist/client.js','ui/auth.js','ui/config.ts','ui/private.ts','ui/ignored.ts','ui/skip.ts'];
  f.commit(1,focus,anchor,peer,...hidden);
  f.commit(2,focus,anchor);
  f.commit(3,focus,anchor);
  for (const [i,path] of [peer,...hidden].entries()) f.commit(i+4,anchor,path);
  writeFileSync(join(f.root,'.gitignore'),'ui/ignored.ts\n');
  const cli=(...extra)=>execFileSync(process.execPath,[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),
    'history','--project',f.root,'--focus',focus,'--exclude','ui/skip.ts','--explain',...extra],{encoding:'utf8'});
  const data=JSON.parse(cli('--json'));
  assert.deepEqual(data.suggestions[1],{kind:'pair-link',path:peer,via:anchor,count:0,support:1});
  assert.equal(data.suggestions.length,2);
  assert.match(cli(),/indirect via lib\/rates.ts, 1 two-file/);
  const output=cli()+JSON.stringify(data);
  for (const name of [...hidden,'hidden-content','hidden-message','HiddenName']) assert.ok(!output.includes(name));
  assert.deepEqual(JSON.parse(cli('--json','--exclude',anchor)).suggestions,[]);
});

test('1.12 explains a word-based promotion on disk without printing protected or excluded paths',t=>{
  const f=fixture(t);
  mkdirSync(join(f.root,'src'));
  const focus='src/cartPrice.ts', pair='src/z-cart.ts', hub='src/a.ts';
  const hidden=['src/auth.ts','src/skip.ts','src/ignored.ts'];
  f.commit(1,focus,pair,hub,...hidden);
  f.commit(2,focus,hub,pair,...hidden);
  f.commit(3,focus,hub,pair,...hidden);
  writeFileSync(join(f.root,'.gitignore'),'src/ignored.ts\n');
  const cli=(...extra)=>execFileSync(process.execPath,[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),
    'history','--project',f.root,'--focus',focus,'--exclude','src/skip.ts',...extra],{encoding:'utf8'});
  const data=JSON.parse(cli('--json','--explain'));
  assert.equal(data.suggestions[0].path,pair);
  assert.deepEqual(data.diagnostics.firstChoice,{reason:'word-support',jointEdits:2,priorEdits:2});
  assert.deepEqual(JSON.parse(cli('--json')).suggestions,data.suggestions);
  const output=cli('--explain');
  assert.match(output,/First suggestion · shared filename word.*2 joint edits/);
  for (const name of [...hidden,'hidden-content','hidden-message','HiddenName']) {
    assert.ok(!(output+JSON.stringify(data)).includes(name));
  }
  assert.equal(JSON.parse(cli('--json','--exclude',pair)).suggestions[0].path,hub);
});

test('1.12 explains a sweep and ordinary pair as separate changes on disk',t=>{
  const f=fixture(t);
  for(const name of ['src','ui','assets']) mkdirSync(join(f.root,name));
  const focus='src/bill.ts', peer='ui/list.ts';
  const big=[focus,peer,...Array.from({length:220},(_,i)=>'assets/g'+i+'.js'),'ui/secret.js'];
  f.commit(1,...big);
  f.commit(2,...big);
  f.commit(3,focus,peer);
  const cli=(...extra)=>execFileSync(process.execPath,[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),
    'history','--project',f.root,'--focus',focus,'--explain',...extra],{encoding:'utf8'});
  const data=JSON.parse(cli('--json'));
  assert.deepEqual(data.suggestions,[{kind:'sweep-pair',path:peer,count:1,support:1}]);
  assert.deepEqual(data.matches,[]);
  assert.match(cli(),/ordinary co-edit and 1 separate shared sweep/);
  assert.doesNotMatch(cli()+JSON.stringify(data),/secret|hidden-message|hidden-content|HiddenName/);
  assert.deepEqual(JSON.parse(cli('--json','--exclude','ui')).suggestions,[]);
});

test('1.13 a filtered third path cannot unlock a package suggestion on disk',t=>{
  const f=fixture(t);
  for (const dir of ['src','view','admin']) mkdirSync(join(f.root,'packages/shop',dir),{recursive:true});
  const focus='packages/shop/src/cart.ts', peer='packages/shop/view/total.ts';
  const other='packages/shop/admin/model.ts', protectedPath='packages/shop/admin/auth.ts';
  f.commit(1,focus,peer,other,protectedPath);
  f.commit(2,focus,peer,other,protectedPath);
  const cli=(...extra)=>execFileSync(process.execPath,[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),
    'history','--project',f.root,'--focus',focus,'--explain',...extra],{encoding:'utf8'});
  const data=JSON.parse(cli('--json'));
  assert.equal(data.suggestions.length,2);
  assert.ok(data.suggestions.every(s=>s.kind==='package-edit'));
  assert.deepEqual(data.matches,[]);
  assert.match(cli(),/tentative, one small group edit in the same package/);
  const filtered=cli('--json','--exclude',other);
  assert.deepEqual(JSON.parse(filtered).suggestions,[]);
  assert.ok(!filtered.includes(other));
  assert.doesNotMatch(filtered+cli()+JSON.stringify(data),/auth\.ts|hidden-message|hidden-content|HiddenName/);
});

test('1.13 explains a first hit from different edit sizes without using hidden paths as peers',t=>{
  const f=fixture(t);
  mkdirSync(join(f.root,'src'));
  const focus='src/core.ts', peer='src/z.ts', leader='src/a.ts', other='ui.ts';
  const hidden='src/auth.ts';
  f.commit(1,focus,peer,leader,other,hidden);
  f.commit(2,focus,leader);
  f.commit(3,focus,leader);
  f.commit(4,focus,peer);
  f.commit(5,focus,peer,other,hidden);
  const cli=(...extra)=>execFileSync(process.execPath,[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),
    'history','--project',f.root,'--focus',focus,'--explain',...extra],{encoding:'utf8'});
  const data=JSON.parse(cli('--json'));
  assert.equal(data.suggestions[0].path,peer);
  assert.deepEqual(data.diagnostics.firstChoice,{reason:'group-support',jointEdits:2,groupEdits:1,priorEdits:2});
  assert.match(cli(),/First suggestion · 1 group edit.*2 joint edits/);
  const filtered=JSON.parse(cli('--json','--exclude',other));
  assert.equal(filtered.suggestions[0].path,leader);
  assert.equal(filtered.diagnostics.firstChoice,undefined);
  assert.doesNotMatch(JSON.stringify(filtered),/ui\.ts/);
  assert.doesNotMatch(cli()+JSON.stringify(data),/auth\.ts|hidden-message|hidden-content|HiddenName/);
});

test('1.14 a sweep word never exposes excluded or protected paths',t=>{
  const f=fixture(t);
  for (const dir of ['src','view','other']) mkdirSync(join(f.root,dir));
  const focus='src/cartPrice.ts', peer='view/cart-info.ts';
  const hidden=['view/cart-key.ts','view/auth.ts','view/cart-ignored.ts'];
  const files=[focus,peer,...hidden,...Array.from({length:205},(_,i)=>'other/p'+i+'.js')];
  f.commit(1,...files);
  f.commit(2,...files);
  f.commit(3,peer,...hidden);
  writeFileSync(join(f.root,'.gitignore'),'view/cart-ignored.ts\n');
  const cli=(...extra)=>execFileSync(process.execPath,[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),
    'history','--project',f.root,'--focus',focus,'--explain','--exclude',hidden[0],...extra],{encoding:'utf8'});
  const data=JSON.parse(cli('--json'));
  assert.deepEqual(data.suggestions,[{kind:'sweep-word',path:peer,count:0,support:1}]);
  assert.deepEqual(data.matches,[]);
  assert.match(cli(),/shared filename word, 1 sweep and separate activity/);
  const output=cli()+JSON.stringify(data);
  for (const name of [...hidden,'hidden-content','hidden-message','HiddenName']) assert.ok(!output.includes(name));
  assert.deepEqual(JSON.parse(cli('--json','--exclude',peer)).suggestions,[]);
});

test('1.14 explains distinct repeated sweeps and respects exclusions on disk',t=>{
  const f=fixture(t);
  for (const dir of ['src','other']) mkdirSync(join(f.root,dir));
  const focus='src/cart.ts', leader='src/a.ts', peer='src/z.ts';
  const hidden='src/auth.ts', bulk=Array.from({length:210},(_,i)=>'other/p'+i+'.js');
  f.commit(1,focus,leader,peer,hidden,...bulk);
  f.commit(2,focus,leader,peer);
  f.commit(3,focus,leader,peer);
  f.commit(4,focus,peer,hidden,...bulk);
  f.commit(5,focus,peer,hidden,...bulk);
  f.commit(6,focus,leader,hidden,...bulk);
  const cli=(...extra)=>execFileSync(process.execPath,[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),
    'history','--project',f.root,'--focus',focus,'--explain',...extra],{encoding:'utf8'});
  const data=JSON.parse(cli('--json'));
  assert.equal(data.suggestions[0].path,peer);
  assert.deepEqual(data.diagnostics.firstChoice,{reason:'sweep-support',support:2,priorSupport:1});
  assert.match(cli(),/First suggestion · 2 shared sweeps.*1 for the previous lead/);
  const filtered=cli('--json','--exclude',peer);
  assert.equal(JSON.parse(filtered).suggestions[0].path,leader);
  assert.ok(!filtered.includes(peer));
  assert.doesNotMatch(filtered+cli()+JSON.stringify(data),/auth\.ts|hidden-message|hidden-content|HiddenName/);
});

test('1.15 explains a filename tie on short co-edits without exposing unavailable paths',t=>{
  const f=fixture(t);
  for(const name of ['src','lib']) mkdirSync(join(f.root,name));
  const focus='src/cartPrice.ts', leader='src/a.ts', peer='src/z-cart.ts', hidden='src/cart-auth.ts';
  const bulk=Array.from({length:11},(_,i)=>'lib/t'+i+'.js');
  f.commit(1,focus,peer,leader,hidden,...bulk);
  f.commit(2,focus,leader);
  f.commit(3,focus,peer);
  f.commit(4,focus,leader);
  f.commit(5,focus,peer);
  f.commit(6,focus,leader,...bulk);
  const cli=(...extra)=>execFileSync(process.execPath,[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),
    'history','--project',f.root,'--focus',focus,'--explain',...extra],{encoding:'utf8'});
  const data=JSON.parse(cli('--json'));
  assert.equal(data.suggestions[0].path,peer);
  assert.deepEqual(data.diagnostics.firstChoice,{reason:'short-word',shortEdits:2,priorShortEdits:2});
  assert.match(cli(),/First suggestion · shared filename word, 2 joint edits of up to 12 paths/);
  const filtered=cli('--json','--exclude',peer);
  assert.equal(JSON.parse(filtered).suggestions[0].path,leader);
  assert.ok(!filtered.includes(peer));
  assert.doesNotMatch(filtered+cli()+JSON.stringify(data),/cart-auth|hidden-message|hidden-content|HiddenName/);
});

test('1.16 explains exact test pairs on disk and honors default and explicit exclusions',t=>{
  const f=fixture(t);
  for (const dir of ['src','tests']) mkdirSync(join(f.root,dir));
  const focus='src/meter.ts', lead='src/engine.ts', peer='tests/render.ts', hidden='tests/auth.ts';
  f.commit(1,focus,lead,peer,hidden);
  f.commit(2,focus,lead);
  f.commit(3,focus,peer);
  f.commit(4,focus,lead);
  f.commit(5,focus,peer);
  f.commit(6,lead,hidden);
  const cli=(...extra)=>execFileSync(process.execPath,[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),
    'history','--project',f.root,'--focus',focus,'--explain',...extra],{encoding:'utf8'});
  const data=JSON.parse(cli('--json'));
  assert.equal(data.suggestions[0].path,peer);
  assert.deepEqual(data.diagnostics.firstChoice,{reason:'test-pair',exactPairs:2,priorPairs:2,separateEdits:0,priorSeparateEdits:1});
  assert.match(cli(),/First suggestion · 2 exact source.test pairs.*0 separate edits vs 1/);
  const filtered=cli('--json','--exclude',peer);
  assert.equal(JSON.parse(filtered).suggestions[0].path,lead);
  assert.ok(!filtered.includes(peer));
  assert.doesNotMatch(filtered+cli()+JSON.stringify(data),/auth\.ts|hidden-message|hidden-content|HiddenName/);
});

function companionHistory(t, focus, populate) {
  const f=fixture(t);
  const lines=[];
  function change(...names) {
    const id=lines.length+1;
    lines.push('commit refs/heads/example','committer HiddenName <hidden@example.invalid> '+(1700000000+id)+' +0000',
      'data 14','hidden-message');
    for (const p of names) {
      const content='hidden-content '+id;
      lines.push('M 100644 inline '+p,'data '+content.length,content);
    }
    lines.push('');
  }
  populate(change);
  f.git('symbolic-ref','HEAD','refs/heads/example');
  execFileSync('git',['-C',f.root,'fast-import','--quiet'],{env:f.env,input:lines.join('\n')+'\n'});
  f.git('read-tree','HEAD');
  return (...extra)=>execFileSync(process.execPath,[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),
    'history','--project',f.root,'--focus',focus,'--explain',...extra],{encoding:'utf8'});
}

test('1.17 explains recent support on disk and respects exclusions before ranking',t=>{
  const focus='src/core.ts', peer='src/core-b.ts', prior='src/plain.ts', noise='src/other.ts';
  const cli=companionHistory(t,focus,change=>{
    change(focus,peer,prior,noise,'src/auth.ts');
    for(let i=0;i<4;i++) change(focus,prior);
    for(let i=0;i<67;i++) change(noise);
    for(let i=0;i<3;i++) change(focus,peer);
  });
  const data=JSON.parse(cli('--json'));
  assert.equal(data.suggestions[0].path,peer);
  assert.deepEqual(data.diagnostics.firstChoice,{reason:'recent-support',ordinary:3,priorOrdinary:4});
  const filtered=cli('--json','--exclude',peer);
  assert.equal(JSON.parse(filtered).suggestions[0].path,prior);
  assert.ok(!filtered.includes(peer));
  const text=cli();
  assert.doesNotMatch(filtered+text+JSON.stringify(data),/auth\.ts|hidden-message|hidden-content|HiddenName/);
  assert.match(text,/First suggestion · recent history and local evidence.*3 ordinary co-edits vs 4/);
});

test('1.18 explains a dedicated partner in Git without exposing excluded paths',t=>{
  const focus='src/core.ts', peer='src/z.ts', prior='src/a.ts';
  const bulk=Array.from({length:6},(_,i)=>'util/helper'+i+'.ts');
  const cli=companionHistory(t,focus,change=>{
    for (let i=0;i<80;i++) change(prior,...bulk);
    for (let i=0;i<350;i++) change('src/noise.ts');
    for (let i=0;i<3;i++) change(focus,peer,'src/auth.ts');
    for (let i=0;i<4;i++) change(focus,prior);
  });
  const result=cli('--json'), report=cli(), filtered=cli('--json','--exclude',peer);
  assert.equal(JSON.parse(result).suggestions[0].path,peer);
  assert.equal(JSON.parse(filtered).suggestions[0].path,prior);
  assert.ok(!filtered.includes(peer));
  assert.doesNotMatch(filtered+result+report,/auth\.ts|hidden-message|hidden-content|HiddenName/);
  assert.match(report,/companion history, 7 of 7 ordinary focus edits touched up to five paths, 3 co-edits vs 4/);
});

test('1.19 shows alternative evidence and honors hidden paths before measuring group size',t=>{
  const focus='src/core.ts', peer='src/q.ts', other='src/z.ts';
  const hints=hidden=>companionHistory(t,focus,change=>{
    for (let i=0;i<70;i++) change('src/noise.ts');
    for (let i=0;i<4;i++) change(focus,peer,other,...hidden);
    for (let i=0;i<6;i++) change(focus,'src/a.ts','src/b.ts','src/c.ts');
  });
  const cli=hints(['src/auth.ts']);
  const visible=cli('--json'), report=cli(), filtered=cli('--json','--exclude',peer);
  assert.equal(JSON.parse(visible).suggestions[2].path,peer);
  assert.match(report,/Alternative at position 3 · 4 ordinary co-edits, 4 without the other two suggestions vs 0/);
  assert.ok(!filtered.includes(peer));
  const large=hints(Array.from({length:10},(_,i)=>'auth/part'+i+'.ts'))('--json');
  assert.equal(JSON.parse(large).diagnostics.alternative,undefined);
  assert.doesNotMatch(large+filtered+visible+report,/auth[./]|hidden-message|hidden-content|HiddenName/);
});

test('1.20 explains indirect context only when independent activity stays visible',t=>{
  const focus='src/core.ts', peer='src/core-panel.ts';
  const hints=hidden=>companionHistory(t,focus,change=>{
    for (let i=0;i<3;i++) change(focus,'src/a.ts','src/b.ts','src/c.ts');
    for (let i=0;i<950;i++) change('other/noise.ts');
    for (let i=0;i<12;i++) change(peer,'ui/view'+i+'.ts','ui/icon'+i+'.ts',...hidden);
  });
  const cli=hints(['auth/part.ts']);
  const visible=cli('--json'), report=cli(), filtered=cli('--json','--exclude',peer);
  assert.deepEqual(JSON.parse(visible).diagnostics.activeContext,
    {position:3,independent:12,linked:0,local:12});
  assert.match(report,/Active context at position 3 · 12 small co-edits outside the previous list/);
  assert.match(report,/12 small co-edits away from the focus, 0 direct co-edit/);
  assert.ok(!filtered.includes(peer));
  const large=hints(Array.from({length:10},(_,i)=>'auth/part'+i+'.ts'))('--json');
  assert.equal(JSON.parse(large).diagnostics.activeContext,undefined);
  assert.doesNotMatch(large+filtered+visible+report,/auth\/part|HiddenName|hidden-content|hidden-message/);
});
