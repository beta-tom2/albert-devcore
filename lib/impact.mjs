// Explicit, local per-test LCOV. Paths inside reports never trigger file reads.
import { createHash } from 'node:crypto';
import { isUtf8 } from 'node:buffer';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fail, filesIn } from './scan.mjs';
import { normalizePath } from './plan.mjs';

const malformed = () => fail('Invalid LCOV data or conflicting test identity.');
const testName = /(^|[/.\-_])(tests?|spec|__tests__)([/.\-_]|$)/i;
const maxLines = 4096;

function selection(lines, lastCommit, base, file, git, head) {
  const result = new Set();
  const length = file.text.split('\n').length - Number(file.text.endsWith('\n'));
  function add(start, end) {
    if (start<1 || start>end || end>length || result.size + end-start+1 > maxLines)
      fail('Use up to 4096 existing lines in the selected file.');
    for (let n=start;n<=end;n++) result.add(n);
  }
  if (lastCommit || base!==undefined) {
    if (!head || file.changed || lines!==undefined || (base!==undefined && lastCommit))
      fail('Use either --base or --last-commit with a clean committed focus file.');
    if (base!==undefined && (!/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(base) ||
      git('--no-replace-objects','cat-file','-t',base)[0].trim()!=='commit')) fail('Specify a full local base commit ID.');
    // Diff two immutable trees. Never invoke a worktree clean filter or textconv.
    const [diff=''] = git('--no-replace-objects','diff-tree','--no-commit-id','-r','--no-color',
      '--no-ext-diff','--no-textconv','--no-renames','--ignore-submodules=all','--unified=0',
      base??(head+'^1'),head,'--',':(literal)'+file.path);
    for(const m of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
      const n=Number(m[1]), count=Number(m[2]??1);
      if (count) add(n,n+count-1);
    }
    if (!result.size) fail('No added or modified lines found in the chosen Git diff. Choose --lines.');
  } else {
    if (!lines || lines.length>16384) fail('Specify --lines 2,5-9 or --last-commit.');
    for (const token of lines.split(',')) {
      const m=/^([1-9]\d{0,6})(?:-([1-9]\d{0,6}))?$/.exec(token);
      if (!m) fail('Specify --lines 2,5-9 or --last-commit.');
      add(Number(m[1]), Number(m[2]??m[1]));
    }
  }
  return [...result].sort((a,b)=>a-b);
}

function trace(text, explicit, lookup, source, requested, record) {
  let test, file, hits, named=false;
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    if (line.length>16384) malformed();
    if (line.startsWith('TN:')) {
      if (file!==undefined || named) malformed();
      named=true;
      const id=line.slice(3);
      test=id ? lookup(id) : undefined;
      if (explicit && id && test!==explicit) malformed();
    } else if (line.startsWith('SF:')) {
      if (file!==undefined || !line.slice(3)) malformed();
      file=lookup(line.slice(3)) ?? null;
      hits=new Set();
    } else if (line.startsWith('DA:')) {
      const m=/^DA:([1-9]\d{0,8}),(\d{1,16})(?:,[^,]*)?$/.exec(line);
      if (!m || file===undefined) malformed();
      if (file===source && Number(m[2])>0 && requested.has(Number(m[1]))) hits.add(Number(m[1]));
    } else if (line==='end_of_record') {
      if (file===undefined) malformed();
      if (file===source) record(explicit??test,hits);
      file=undefined;
      named=false;
      test=undefined;
    } else if (!/^(?:BRDA|BRF|BRH|FN|FNDA|FNL|FNA|FNF|FNH|LF|LH|VER|MCDC|MCDH|MCDF):/.test(line)) malformed();
  }
  if (file!==undefined || named) malformed();
}

// coverage.py --show-contexts. Only pytest node IDs resolving to an admitted
// test file are usable. Drop arguments, names, and phase suffixes from output.
function pythonContexts(text, lookup, source, requested, record) {
  let data;
  try { data=JSON.parse(text); } catch { malformed(); }
  if (!data?.meta?.show_contexts || !data.files || typeof data.files!=='object' || Array.isArray(data.files)) malformed();
  for (const [path,info] of Object.entries(data.files)) {
    if (lookup(path)!==source) continue;
    if (!info?.contexts || typeof info.contexts!=='object' || Array.isArray(info.contexts) || !Array.isArray(info.executed_lines)) malformed();
    const ran = new Set(info.executed_lines);
    const groups = new Map();
    for (const n of requested) {
      const entries=info.contexts[n];
      if (entries===undefined) continue;
      if (!Array.isArray(entries) || !ran.has(n)) malformed();
      for (const id of entries) {
        if (typeof id!=='string') malformed();
        const test=lookup(id.split('::',1)[0].split('|',1)[0]);
        if (!groups.has(test)) groups.set(test,new Set());
        groups.get(test).add(n);
      }
    }
    for (const [test,executed] of groups) record(test,executed);
  }
}

// A local comparison with previously captured inputs. Hash the bytes already
// admitted by the scanner and parser. Never reopen report-provided paths and
// never treat an operator-provided checksum as proof that a test was run.
const digest = value=>createHash('sha256').update(value).digest('hex');
function recordingId(head, focus, records, reports) {
  const sources=records.map(f=>JSON.stringify([f.path,digest(f.text)])).sort();
  return digest(JSON.stringify(['devcore-impact-v1',head,focus,sources,reports.sort()]));
}

export function impact({project,focus,lines,capture=false,recording,'last-commit':lastCommit,base,revision,report=[],lcov=[],contexts=[],exclude=[]}) {
  if (typeof capture!=='boolean' || (recording!==undefined &&
      (capture || typeof recording!=='string' || !/^[a-f0-9]{64}$/.test(recording)))) {
    fail('Use --capture or --recording with the previously saved fingerprint.');
  }
  const bound=capture || recording!==undefined;
  const inputs=[];
  const omit=exclude.map(name=>normalizePath(name).toLowerCase());
  const wanted=normalizePath(focus);
  if (!project || report.length+lcov.length+contexts.length<1 || report.length+lcov.length+contexts.length>128)
    fail('Provide a project and 1 to 128 coverage reports.');
  const {root,records,git,truncated} = filesIn(project,omit);
  const byName=new Map();
  for (const f of records) {
    const key=f.path.normalize('NFC');
    byName.set(key,byName.has(key) ? null : f);
  }
  // A checkout can be opened through a directory alias (e.g. /var on macOS).
  // Accept either spelling of this one caller-supplied root. Never resolve a
  // report-provided path on disk or accept a path outside the allowed inventory.
  const inputRoot=resolve(project);
  const lookup = raw => {
    if (!raw || raw.length>4096 || /^[\\/]{2}/.test(raw) || raw.split(/[\\/]/).includes('..')) return;
    const names=isAbsolute(raw) ? [relative(root,raw),relative(inputRoot,raw)] : [raw];
    for (const candidate of names) {
      try {
        const match=byName.get(normalizePath(candidate));
        if (match) return match;
      } catch { /* outside this spelling of the checkout */ }
    }
  };
  const file=byName.get(wanted);
  if (!file) fail('Focus file unavailable or excluded.');
  if (bound && (truncated || records.some(f=>f.changed) || byName.size!==records.length))
    fail('A recording requires a complete, unambiguous and clean scan. Regenerate coverage.');
  const head=(bound || lastCommit || base!==undefined || revision!==undefined) ? git('--no-replace-objects','rev-parse','--verify','HEAD')[0].trim() : undefined;
  if (revision!==undefined && (revision!==head || file.changed)) fail('Report revision must match the clean HEAD file.');
  const selected=selection(lines,lastCommit,base,file,git,head);
  const requested=new Set(selected), hits=new Map(), seen=new Set(), covered=new Set();
  const stamp=entry=>lstatSync(join(root,entry.path)).mtimeMs;
  const sourceTime=stamp(file);
  let bytes=0, ignoredRecords=0, matchedRecords=0;
  const reports = report.map(pair=>{
    const i=pair.indexOf('=');
    const test=i>0 && lookup(pair.slice(0,i));
    if (!test || !testName.test(test.path) || test===file) fail('Use --report test-file=coverage/name.info with an eligible test.');
    return [pair.slice(i+1),test];
  });
  for (const path of lcov) reports.push([path,undefined]);
  for (const path of contexts) reports.push([path,undefined,true]);
  for (const [raw,explicit,python] of reports) {
    const path=normalizePath(raw), key=path.toLowerCase();
    if (!/^coverage\/(?:[\w-]+\/)*[\w.-]+\.(?:info|lcov|json)$/.test(path) || path.endsWith('.json')!==Boolean(python) || path.includes('/.') ||
        seen.has(key) || omit.some(p=>key===p || key.startsWith(p+'/'))) fail('Use distinct reports inside coverage/ of the specified format.');
    seen.add(key);
    const full=join(root,path), stat=lstatSync(full);
    if (!stat.isFile() || stat.nlink!==1 || realpathSync(full)!==full || stat.size>8*1024**2 || (bytes+=stat.size)>32*1024**2)
      fail('Use small, regular local coverage files without links.');
    const buf=readFileSync(full);
    if (!buf.length || !isUtf8(buf) || buf.includes(0)) malformed();
    if (bound) inputs.push(JSON.stringify([path,python?'contexts':'lcov',explicit?.path??null,digest(buf)]));
    if (stat.mtimeMs<sourceTime) fail('Report predates the source. Regenerate coverage.');
    const record = (test,executed)=>{
      if (!test || test===file || !testName.test(test.path)) { ignoredRecords++; return; }
      if (stat.mtimeMs<stamp(test) || (revision!==undefined && test.changed)) fail('Regenerate coverage for the current tests.');
      matchedRecords++;
      if (!executed.size) return;
      if (!hits.has(test.path)) hits.set(test.path,new Set());
      for (const n of executed) {hits.get(test.path).add(n);covered.add(n);}
    };
    if (python) pythonContexts(buf.toString(),lookup,file,requested,record);
    else trace(buf.toString(),explicit,lookup,file,requested,record);
  }
  if (bound) {
    if (head!==git('--no-replace-objects','rev-parse','--verify','HEAD')[0].trim())
      fail('Git revision changed during the scan. Regenerate coverage.');
    const fingerprint=recordingId(head,file.path,records,inputs);
    if (!capture && recording!==fingerprint)
      fail('Recording mismatch. Regenerate coverage and use the full test suite.');
    if (ignoredRecords || !matchedRecords)
      fail('Recording lacks complete named evidence. Use the full test suite.');
    if (capture) return {revision:'captured',fingerprint};
  }
  const tests=[...hits.keys()].sort().map(path=>({path,lines:[...hits.get(path)].sort((a,b)=>a-b)}));
  return {schemaVersion:1,focus:file.path,lines:selected,tests,unattributed:selected.filter(n=>!covered.has(n)),
    matchedRecords,ignoredRecords,truncated,revision:bound?'snapshot-matched':revision?'declared-head':'unverified'};
}
