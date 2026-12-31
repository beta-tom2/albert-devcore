// DevCore portable reading plan. No providers, project scripts or dependency installs.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { parseArgs } from 'node:util';
import { isUtf8 } from 'node:buffer';

const help = `DevCore | Local file selection with Node.js 20+
  node devcore.mjs demo
  node devcore.mjs plan --project <git-root> (--task <text> | --changes) [--budget <bytes>] [--json]
  --changes         Select edits, new files and related tests without a task.
  --exclude <path>  Omit a project-relative file or directory. Repeat as needed.
Use a trusted local Git checkout. Default budget 32768 bytes, maximum 16777216.
Plans contain paths only, no source or task text. Review paths before sharing.
Scans up to 4000 files, 512 KiB each, 32 MiB total. Skips hidden and private names.
Changed files are inferred from the index and raw bytes, without running Git filters.`;
class UsageError extends Error {}
const fail = message => { throw new UsageError(message); };
const eligible = /\.(?:[cm]?[jt]sx?|pyi?|go|rs|java|kt|cs|cpp|hpp|[ch]|rb|php|swift|dart|scala|sh|ps1|psm1|sql|css|scss|vue|svelte|html?|mdx?|rst|txt|json|ya?ml|toml)$/i;
const exclude = /(^|\/)(?:\.|node_modules\/|vendor\/|dist\/|build\/|coverage\/|target\/|__pycache__\/|bin\/|obj\/|package-lock\.json$|pnpm-lock\.yaml$)|(?:^|[\/._-])(?:private|local|secrets?|credentials?|tokens?|passwords?|api[-_]?keys?|keys?|id_rsa|auth|keystore|env|session|prod|production|personal|certificates?|oauth|kubeconfig|config|settings)(?=$|[\/._-])/i;

function filesIn(project, exclusions) {
  if (/^[\\/]{2}/.test(project)) fail('Choose a local Git checkout.');
  const root = realpathSync(project);
  const metadata = join(root, '.git');
  if (!lstatSync(metadata).isDirectory() || !lstatSync(join(metadata,'HEAD')).isFile()) {
    fail('Use a primary Git checkout root.');
  }
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
  Object.assign(env, { GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0',
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null' });
  function git(...args) {
    const cmd = ['--no-optional-locks','-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null','-C',root,...args];
    const r = spawnSync('git', cmd, { env, cwd: dirname(process.execPath), maxBuffer: 8 * 1024 ** 2, timeout: 15000 });
    if (r.status !== 0 || !isUtf8(r.stdout)) fail('Git metadata unavailable. Check Git, checkout and file names.');
    return r.stdout.toString().split('\0').filter(Boolean);
  }
  if (git('rev-parse', '--is-inside-work-tree', '--show-cdup')[0]?.trim() !== 'true') {
    fail('Use the root of a local Git worktree.');
  }
  const ignored = new Set(git('ls-files','--ignored','--cached','--exclude-standard','-z'));
  const staged = new Set(git('diff','--cached','--no-ext-diff','--no-textconv','--ignore-submodules=all','--no-renames','--name-only','-z','--'));
  const entries = git('ls-files','--cached','--stage','--others','--exclude-standard','-z');
  let scanned = 0, bytes = 0, truncated = false;
  const records = [];
  for (const line of entries) {
    const entry = /^(\d{6}) ([a-f0-9]+) (\d)\t/.exec(line);
    if (entry && (!entry[1].startsWith('100') || entry[3] !== '0')) continue;
    const path = entry ? line.slice(entry[0].length) : line;
    if (path.split('/').some(part => part === '..' || part === '')) continue;
    const key = path.normalize('NFC').toLowerCase();
    if (exclusions.some(item => key === item || key.startsWith(item + '/'))) continue;
    if (!eligible.test(path) || exclude.test(path) || ignored.has(path) || /[\p{Cc}\p{Cf}\\:]|^\//u.test(path)) continue;
    if (++scanned > 4000) { truncated = true; break; }
    try {
      const file = join(root, path);
      const stat = lstatSync(file);
      if (!stat.isFile() || stat.nlink !== 1 || realpathSync(file) !== file) continue;
      if (stat.size > 524288 || bytes + stat.size > 33554432) { truncated = true; continue; }
      const data = readFileSync(file);
      bytes += data.length;
      if (!data.length || data.includes(0) || !isUtf8(data)) continue;
      // Compare Git blob IDs directly. Invoking clean filters might execute project code.
      const hash = buf => createHash(entry?.[2].length === 40 ? 'sha1' : 'sha256')
        .update('blob ' + buf.length + '\0').update(buf).digest('hex');
      let changed = !entry || staged.has(path) || hash(data) !== entry[2];
      const text = data.toString();
      if (changed && entry && !staged.has(path) && text.includes('\r\n')) {
        changed = hash(Buffer.from(text.replaceAll('\r\n','\n'))) !== entry[2];
      }
      records.push({ path, text, changed });
    } catch { truncated = true; }
  }
  return { records, truncated };
}

function plan({ records, truncated = false }, task, budgetBytes) {
  const filler = new Set(('the a an as at on in of or to for is and from with how do we this it fix bug check review ' +
    'из во на по за от до как он она это или что для при не мы нужно проверь проверить исправь').split(' '));
  const terms = [...new Set(task.toLowerCase().match(/[\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)*/gu) || [])].filter(x => x.length > 1);
  const specific = terms.filter(word => !filler.has(word));
  const words = (specific.length ? specific : terms).slice(0, 16);
  // Terms consist only of letters, numbers, underscores and interior hyphens.
  const exact = words.length && new RegExp('(?<![\\p{L}\\p{N}_])(?:' + words.join('|') + ')(?![\\p{L}\\p{N}_])','u');
  const sources = new Map();
  for (const file of records) {
    const path = file.path.toLowerCase(), text = file.text.toLowerCase();
    file.test = /(^|[/.\-_])(tests?|spec|__tests__)([/.\-_]|$)/.test(path);
    file.stem = posix.parse(path).name.replace(/([._-](test|spec)$|^test_)/g, '');
    const folders = path.split('/').slice(0,-1).filter(part => !/^(?:src|lib|tests?|spec|__tests__)$/.test(part));
    file.scope = folders.join('/');
    file.reasons = [];
    file.score = 0;
    if (words.some(w => path.includes(w))) { file.reasons.push('path match'); file.score += 6; }
    if (words.some(w => text.includes(w))) { file.reasons.push('text match'); file.score += 4; }
    if (file.score && (exact.test(path) || exact.test(text))) file.score += 3;
    if (file.changed) { file.reasons.push('changed or new'); file.score += 2; }
    if (!file.test && !/\.(?:mdx?|txt|rst)$/.test(path)) {
      if (!sources.has(file.stem)) sources.set(file.stem, { all: new Set(), matches: new Set() });
      const entry = sources.get(file.stem);
      entry.all.add(file.scope);
      if (file.score) entry.matches.add(file.scope);
    }
  }
  for (const file of records) {
    if (!file.test) continue;
    const source = sources.get(file.stem);
    if (!source?.matches.size) continue;
    // Keep an unambiguous cross-directory match, but never guess between packages.
    if (source.all.size > 1 && !source.matches.has(file.scope)) continue;
    file.reasons.push('related test');
    file.score += 1;
  }
  const files = [], seen = new Set();
  let usedBytes = 0, duplicateBytes = 0, omittedForBudget = 0;
  records.sort((a,b) => b.score - a.score || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  for (const { path, text, reasons, score } of records) {
    if (!score) continue;
    const bytes = Buffer.byteLength(text);
    if (seen.has(text)) { duplicateBytes += bytes; continue; }
    if (usedBytes + bytes > budgetBytes) { truncated = true; omittedForBudget++; continue; }
    seen.add(text);
    usedBytes += bytes;
    files.push({ path, bytes, reasons });
  }
  const scannedBytes = records.reduce((sum, item) => sum + Buffer.byteLength(item.text), 0);
  return { schemaVersion: 1, files, usedBytes, budgetBytes, duplicateBytes,
    scannedCount: records.length, scannedBytes, selectedCount: files.length, omittedForBudget, truncated };
}

function print(result) {
  console.log('DevCore reading plan | ' + result.usedBytes + ' / ' + result.budgetBytes + ' bytes');
  for (const file of result.files) console.log('  ' + file.path + ' (' + file.bytes + ' bytes) - ' + file.reasons.join(', '));
  if (!result.files.length) console.log('No matches fit. Try a specific identifier or a larger budget.');
  console.log(`Picked ${result.selectedCount} of ${result.scannedCount} scanned files. Skipped duplicate bytes: ${result.duplicateBytes}`);
  if (result.omittedForBudget) console.log('Candidates over budget: ' + result.omittedForBudget);
  if (result.truncated) console.log('Partial plan: some files exceeded limits or could not be read.');
}

function main([command, ...args]) {
  if (!command || command === '--help') return console.log(help);
  if (command === 'demo' && !args.length) {
    console.log('Example: trace an invoice calculation across four in-memory files.');
    const text = 'export const InvoiceTotal = prices => prices.reduce((a,b) => a+b, 0);';
    return print(plan({ records: [
      { path: 'src/pricing.js', text }, { path: 'z/copy.js', text },
      { path: 'tests/pricing.test.js', text: 'test("sum");' }, { path: 'src/colors.js', text: 'const blue = 1;' }
    ] }, 'InvoiceTotal', 32768));
  }
  if (command !== 'plan') fail('Unknown command. Run --help.');
  const { values: v } = parseArgs({ args, options: { project: { type:'string' }, task: { type:'string' },
    changes: {type:'boolean'}, exclude: {type:'string', multiple:true, default:[]},
    budget: { type:'string', default:'32768' }, json: { type:'boolean' } } });
  if (!v.project || (v.changes ? v.task !== undefined : (!v.task?.trim() || v.task.length > 2048))) {
    fail('Provide a project root and either --changes or a task of 1 to 2048 characters.');
  }
  const exclusions = v.exclude.map(input => {
    const value = input.replaceAll('\\','/').replace(/^\.\//,'').replace(/\/+$/,'').normalize('NFC').toLowerCase();
    if (value.includes(':') || value.split('/').some(part => !part || part === '.' || part === '..')) {
      fail('Use a project-relative file or directory for --exclude.');
    }
    return value;
  });
  if (!/^[1-9]\d*$/.test(v.budget) || Number(v.budget) > 16777216) fail('Budget must be 1 to 16777216 bytes.');
  const result = plan(filesIn(v.project, exclusions), v.task || '', Number(v.budget));
  if (v.json) console.log(JSON.stringify(result, null, 2));
  else print(result);
}

try { main(process.argv.slice(2)); }
catch (error) {
  console.error(error instanceof UsageError ? error.message : 'Check local Git project, access and options. Run --help.');
  process.exitCode = 1;
}
