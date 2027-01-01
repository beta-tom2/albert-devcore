// Offline comparison. The separately invoked prepare.mjs is the only network step.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { comparePlan, summarize, tokenCounter, verified } from './metrics.mjs';

const cache = resolve(process.argv[2] || '.');
const root = dirname(fileURLToPath(import.meta.url));
const cases = JSON.parse(readFileSync(join(root, 'cases.json')));
const current = join(root, '..', 'devcore.mjs');
const oldSource = verified(readFileSync(join(cache, 'v0.5.0.mjs')),
  '048aa8b4eebbf739f601727c4daea4f685e20157d4c78ec8b40b07e967a47be2');
const count = tokenCounter(verified(readFileSync(join(cache, 'o200k_base.tiktoken')),
  '446a9538cb6c348e3516120d7c08b09f57c36495e2acfffe59a5bf8b0cfb1a2d'));
for (const [text, expected] of [['antidisestablishmentarianism', 6], ['2 + 2 = 4', 7], ['お誕生日おめでとう', 8]]) {
  if (count(text) !== expected) throw new Error('o200k_base reference mismatch');
}

function corpus(item, index) {
  const buffers = [], entries = [];
  for (const [phase, paths] of [['before', item.paths], ['after', item.edit]]) {
    for (const path of paths) {
      if (!/^(?:[\w-]+\/)*[\w.-]+\.js$/.test(path)) throw new Error('Unexpected corpus path');
      const data = readFileSync(join(cache, 'input', String(index), phase, path));
      buffers.push(Buffer.from(phase + '/' + path + '\0' + data.length + '\0'), data);
      entries.push({ path, data, phase });
    }
  }
  verified(Buffer.concat(buffers), item.sha256);
  return entries;
}

const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
Object.assign(env, { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null',
  GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0' });
const budget = 32768;
function replay(item, index) {
  const entries = corpus(item, index);
  const work = mkdtempSync(join(tmpdir(), 'devcore-replay-'));
  const project = join(work, 'sample');
  const old = join(work, 'baseline.mjs');
  const files = new Map();
  try {
    mkdirSync(project);
    writeFileSync(old, oldSource);
    const git = (...args) => execFileSync('git', args, { cwd: project, env });
    git('init', '-q', '--template=');
    for (const phase of ['before', 'after']) {
      for (const entry of entries.filter(e => e.phase === phase)) {
        const path = join(project, entry.path);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, entry.data);
        files.set(entry.path, { bytes: entry.data.length, tokens: count(entry.data.toString()) });
      }
      if (phase === 'before') {
        git('add', '--all');
        git('-c', 'user.name=Replay', '-c', 'user.email=replay@example.invalid', 'commit', '-qm', 'Baseline');
      }
    }
    function run(cli) {
      const plan = JSON.parse(execFileSync(process.execPath, [cli, 'plan', '--project', project,
        '--changes', '--budget', String(budget), '--json'], { env }));
      if (plan.scannedCount !== files.size || plan.budgetBytes !== budget) throw new Error('Unexpected scan: ' + item.repo);
      if (!item.edit.every(path => plan.files.some(f => f.path === path))) throw new Error('Edit missing: ' + item.repo);
      return comparePlan(plan, files, item.target);
    }
    const all = { files: files.size, tokens: 0, bytes: 0 };
    for (const f of files.values()) { all.tokens += f.tokens; all.bytes += f.bytes; }
    return { repo: item.repo, testBytes: files.get(item.target).bytes, all, baseline: run(old), current: run(current) };
  } finally { rmSync(work, { recursive: true, force: true }); }
}

const results = cases.map(replay);
const { hits, ...all } = summarize(results.map(r => r.all));
const baseline = summarize(results.map(r => r.baseline));
const currentPlan = summarize(results.map(r => r.current));
console.log(JSON.stringify({ tokenizer: 'o200k_base', budget, baselineVersion: '0.5.0',
  currentVersion: execFileSync(process.execPath, [current, '--version'], { encoding: 'utf8' }).trim(),
  totals: { all, baseline, current: currentPlan }, results }, null, 2));
