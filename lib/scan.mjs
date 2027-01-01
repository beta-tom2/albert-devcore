import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { isUtf8 } from 'node:buffer';

export class UsageError extends Error {}
export const fail = message => { throw new UsageError(message); };
const eligible = /(?:^|\/)go\.mod$|\.(?:cc|hh|cxx|hxx|kts|less|lua|luau|bash|exs?|erl|hs|ml|jl|r|pl|zig|groovy|gd|sol|f90|m|cu|clj|fs|fsx|nim|d|gleam|matlab|glsl|hlsl|bzl|proto|[cm]?[jt]sx?|pyi?|go|rs|java|kt|cs|cpp|hpp|[ch]|rb|php|swift|dart|scala|sh|ps1|psm1|psd1|sql|css|scss|vue|svelte|html?|mdx?|rst|txt|json|ya?ml|toml)$/i;
const blocked = /(^|\/)(?:\.|node_modules\/|vendor\/|coverage\/|target\/|__pycache__\/|obj\/|package-lock\.json$|pnpm-lock\.yaml$)|(?:^|[\/._-])(?:private|local|secrets?|credentials?|tokens?|passwords?|api[-_]?keys?|keys?|id_rsa|auth|keystore|env|session|prod|production|personal|certificates?|oauth|kubeconfig)(?=$|[\/._-])/i;
const outputDirectory = /(?:^|\/)(?:dist|build|bin)\//i;
// This narrow exception is only for Git index names. Check every component
// and catch embedded markers such as accessToken and client_API-Key.
const outputScript = /^(?:[\w@-][\w@.-]*\/)*[\w@-][\w@.-]*\.(?:[cm]?[jt]s|[jt]sx)$/i;
const sensitiveOutput = /private|local|secret|credential|token|password|passwd|key|idrsa|auth|env|session|prod|personal|certificate|config|settings|cookie|bearer/i;

const configuration = /(?:^|[\/._-])(?:config|settings)(?=$|[\/._-])/i;

export function filesIn(project, exclusions = []) {
  return inventory(project,exclusions,false,false);
}

// Separate, explicitly requested Git-only mode. No source path is opened and
// no excluded name becomes readable by plan, MCP or the VS Code extension.
export function trackedNames(project, exclusions = [], publicNames = false, trackedOutputs = false) {
  if (publicNames && trackedOutputs) fail('Choose either --public-names or --tracked-outputs.');
  return inventory(project,exclusions,true,publicNames,trackedOutputs === true);
}

function inventory(project, exclusions, namesOnly, publicNames, trackedOutputs = false) {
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
    const prefix = ['--no-optional-locks','-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null','-C',root];
    const maxBuffer = 8 * 1024 ** 2;
    const deadline = Date.now() + 15000;
    let remaining = 4 * maxBuffer, attempts = 0;
    const unavailable = () => fail('Git metadata unavailable. Check Git, checkout and file names.');
    function read(params) {
      const timeout = deadline - Date.now();
      if (++attempts > 15 || timeout <= 0) unavailable();
      const r = spawnSync('git', [...prefix,...params], {env, cwd:dirname(process.execPath), maxBuffer, timeout});
      // Retry only an overflowing history page. Divide the exact non-merge
      // revision range, including its lookahead, and discard partial output.
      if (r.error?.code === 'ENOBUFS' && params.includes('log')) {
        const start = params.findIndex(p=>/^--skip=\d+$/.test(p));
        const size = params.findIndex(p=>/^--max-count=\d+$/.test(p));
        if (start < 0 || size < 0) unavailable();
        const skip = Number(params[start].slice(7)), count = Number(params[size].slice(12));
        if (count < 2) unavailable();
        const half = Math.floor(count / 2);
        const left = params.slice(), right = params.slice();
        left[size] = '--max-count=' + half;
        right[start] = '--skip=' + (skip + half);
        right[size] = '--max-count=' + (count - half);
        return read(left).concat(read(right));
      }
      if (r.error || r.status !== 0 || !isUtf8(r.stdout)) unavailable();
      remaining -= r.stdout.length;
      if (remaining < 0) unavailable();
      return r.stdout.toString().split('\0').filter(Boolean);
    }
    return read(args);
  }
  if (git('rev-parse', '--is-inside-work-tree', '--show-cdup')[0]?.trim() !== 'true') {
    fail('Use the root of a local Git worktree.');
  }
  const ignored = new Set(git('ls-files','--ignored','--cached','--exclude-standard','-z'));
  const staged = namesOnly ? null : new Set(git('diff','--cached','--no-ext-diff','--no-textconv','--ignore-submodules=all','--no-renames','--name-only','-z','--'));
  const entries = namesOnly ? git('ls-files','--cached','--stage','-z') : git('ls-files','--cached','--stage','--others','--exclude-standard','-z');
  let scanned = 0, bytes = 0, truncated = false;
  const records = [];
  const filtered = { excluded:0, policy:0, configuration:0, ignored:0 };
  for (const line of entries) {
    const entry = /^(\d{6}) ([a-f0-9]+) (\d)\t/.exec(line);
    if (entry && (!entry[1].startsWith('100') || entry[3] !== '0')) continue;
    const path = entry ? line.slice(entry[0].length) : line;
    if (path.split('/').some(part => part === '..' || part === '')) continue;
    const key = path.normalize('NFC').toLowerCase();
    if ((!namesOnly && !eligible.test(path)) || blocked.test(path) || /[\p{Cc}\p{Cf}\\:]|^\//u.test(path)) { filtered.policy++; continue; }
    if (outputDirectory.test(path)) {
      if (!namesOnly || !entry || !outputScript.test(path) || sensitiveOutput.test(path.replace(/[.@_-]/g,''))) {
        filtered.policy++;
        continue;
      }
      // Count omitted candidates before explicit exclusions. Changing an
      // exclusion must not confirm whether a disabled output path exists.
      if (!trackedOutputs && !ignored.has(path)) {
        filtered.outputs = (filtered.outputs || 0) + 1;
        continue;
      }
    }
    if (!publicNames && configuration.test(path)) { filtered.configuration++; continue; }
    if (ignored.has(path)) { filtered.ignored++; continue; }
    if (exclusions.some(item => key === item || key.startsWith(item + '/'))) { filtered.excluded++; continue; }
    if (++scanned > (namesOnly ? 50000 : 4000)) { truncated = true; break; }
    if (namesOnly) { if (entry) records.push({path}); continue; }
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
  return { records, truncated, git, root, ...(namesOnly ? {filtered} : {}) };
}
