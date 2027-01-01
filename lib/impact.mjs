// Explicit, local per-test coverage. Paths inside reports never trigger file reads.
import { createHash } from 'node:crypto';
import { isUtf8 } from 'node:buffer';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fail, filesIn } from './scan.mjs';
import { normalizePath } from './plan.mjs';
import { readReport } from './impact-reports.mjs';

const eligibleTest = path => /(^|[/.\-_])(tests?|spec|__tests__)([/.\-_]|$)/i.test(path) ||
  /(?:Test|Tests|TestCase)\.java$/.test(path);
const maxLines=4096, sorted=set=>[...set].sort((a,b)=>a-b);
const diffArgs=['--no-replace-objects','diff-tree','--no-commit-id','-r','--no-color',
  '--no-ext-diff','--no-textconv','--ignore-submodules=all'];

// Exact object moves need no similarity search through excluded blobs.
// Never return the old path or disclose a filtered path in diagnostics.
function changedFiles(git,base,head,byName) {
  const rows=git(...diffArgs,'--name-status','-z','--find-renames=100%',base,head,'--');
  const current=new Map();
  let deletedFiles=0, unavailableFiles=0;
  for (let i=0;i<rows.length;) {
    const status=rows[i++], old=rows[i++];
    if (status==='D') { deletedFiles++; continue; }
    const path=status==='R100'?rows[i++]:old;
    const file=byName.get(path.normalize('NFC'));
    if (!file || file.path!==path) { unavailableFiles++; continue; }
    current.set(file,status==='R100'?'renamed':status==='A'?'added':'modified');
  }
  return {current,deletedFiles,unavailableFiles};
}

function select(file,lines,change,git,base,head) {
  const requested=new Set();
  const length=file.text.split('\n').length-Number(file.text.endsWith('\n'));
  let deletedLines=0;
  function add(start,end) {
    if (start<1 || start>end || end>length || requested.size+end-start+1>maxLines)
      fail('Use up to 4096 existing lines in the selected file.');
    for (let n=start;n<=end;n++) requested.add(n);
  }
  if (base) {
    if (file.changed || !change) fail('Choose a clean committed focus changed in this range.');
    // Read only admitted paths. The + side always gives HEAD coordinates.
    if (change!=='renamed') {
      const [diff='']=git(...diffArgs,'--no-renames','--unified=0',base,head,'--',':(literal)'+file.path);
      for (const m of diff.matchAll(/^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
        const n=Number(m[2]), count=Number(m[3]??1);
        if (count) add(n,n+count-1);
        else deletedLines+=Number(m[1]??1);
      }
    }
  } else {
    if (!lines || lines.length>16384) fail('Specify --lines 2,5-9 or --last-commit.');
    for (const token of lines.split(',')) {
      const m=/^([1-9]\d{0,6})(?:-([1-9]\d{0,6}))?$/.exec(token);
      if (!m) fail('Specify --lines 2,5-9 or --last-commit.');
      add(Number(m[1]), Number(m[2]??m[1]));
    }
  }
  return {file,requested,change,deletedLines,hits:new Map(),labels:new Map(),hints:new Set(),
    covered:new Set(),ignoredRecords:0,matchedRecords:0};
}

function summarize(state) {
  const {file,requested,change,deletedLines,hits,labels,hints,covered,matchedRecords,ignoredRecords}=state;
  const lines=sorted(requested);
  return {focus:file.path,lines,change:change??'selection',deletedLines,
    tests:[...hits.keys()].sort().map(path=>({path,lines:sorted(hits.get(path))})),
    cases:[...labels.keys()].sort().map(id=>({...labels.get(id),lines:sorted(labels.get(id).lines)})),
    hints:[...hints].filter(path=>!hits.has(path)).sort(),
    unattributed:lines.filter(n=>!covered.has(n)),matchedRecords,ignoredRecords};
}

// Hash bytes already admitted by the scanner and parser. A fingerprint
// detects changed inputs. It cannot prove who ran the tests or when.
const digest=value=>createHash('sha256').update(value).digest('hex');
function recordingId(head,focus,records,reports) {
  const sources=records.map(f=>JSON.stringify([f.path,digest(f.text)])).sort();
  return digest(JSON.stringify(['devcore-impact-v1',head,focus,sources,reports.sort()]));
}

export function impact({project,focus,changes=false,lines,capture=false,recording,'last-commit':lastCommit,
  base,revision,report=[],lcov=[],contexts=[],cases=[],exclude=[]}) {
  if (typeof capture!=='boolean' || (recording!==undefined &&
      (capture || typeof recording!=='string' || !/^[a-f0-9]{64}$/.test(recording)))) {
    fail('Use --capture or --recording with the previously saved fingerprint.');
  }
  const bound=capture || recording!==undefined;
  const inputs=[];
  const omit=exclude.map(name=>normalizePath(name).toLowerCase());
  const wanted=(Array.isArray(focus)?focus:focus===undefined?[]:[focus]).map(normalizePath);
  const ranged=lastCommit || base!==undefined;
  if (changes ? wanted.length || !ranged : !wanted.length || new Set(wanted).size!==wanted.length)
    fail('Choose distinct --focus paths or use --changes with --base or --last-commit.');
  if (ranged && (lines!==undefined || (base!==undefined && lastCommit)))
    fail('Choose one of --lines, --base or --last-commit.');
  const reportCount=report.length+lcov.length+contexts.length+cases.length;
  if (!project || reportCount<1 || reportCount>128) fail('Provide a project and 1 to 128 coverage reports.');
  const {root,records,git,truncated}=filesIn(project,omit);
  const byName=new Map();
  for (const f of records) {
    const key=f.path.normalize('NFC');
    byName.set(key,byName.has(key)?null:f);
  }
  // Accept an alias of the caller-supplied root (e.g. /var on macOS).
  const inputRoot=resolve(project);
  const lookup=raw=>{
    if (!raw || raw.length>4096 || /^[\\/]{2}/.test(raw) || raw.split(/[\\/]/).includes('..')) return;
    const names=isAbsolute(raw)?[relative(root,raw),relative(inputRoot,raw)]:[raw];
    for (const candidate of names) {
      try {
        const match=byName.get(normalizePath(candidate));
        if (match) return match;
      } catch { /* outside this spelling of the checkout */ }
    }
  };
  if (bound && (truncated || records.some(f=>f.changed) || byName.size!==records.length))
    fail('A recording requires a complete, unambiguous and clean scan. Regenerate coverage and run the full suite.');
  const getHead=()=>git('--no-replace-objects','rev-parse','--verify','HEAD')[0].trim();
  const head=(bound || ranged || revision!==undefined)?getHead():undefined;
  if (base!==undefined && (!/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(base) ||
      git('--no-replace-objects','cat-file','-t',base)[0].trim()!=='commit')) fail('Specify a full local base commit ID.');
  const from=lastCommit?head+'^1':base;
  const diff=ranged?changedFiles(git,from,head,byName):undefined;
  const files=changes?[...diff.current.keys()]:wanted.map(path=>byName.get(path));
  if (files.some(f=>!f)) fail('Focus file unavailable or excluded.');
  if (files.length>64) fail('Choose at most 64 files.');
  if (revision!==undefined && (revision!==head || files.some(f=>f.changed))) fail('Report revision must match the clean HEAD files.');
  if (bound && changes && (!files.length || diff.unavailableFiles || diff.deletedFiles))
    fail('Recording cannot cover every changed path. Run the full suite.');
  const targets=new Map(files.map(file=>[file,select(file,lines,diff?.current.get(file),git,from,head)]));
  const seen=new Set(), ids=new Set();
  const times=new Map();
  function stamp(entry) {
    if (!times.has(entry)) times.set(entry,lstatSync(join(root,entry.path)).mtimeMs);
    return times.get(entry);
  }
  const sourceTime=Math.max(...files.map(stamp));
  let bytes=0, links=0;
  const reports=report.map(pair=>{
    const i=pair.indexOf('=');
    const test=i>0 && lookup(pair.slice(0,i));
    if (!test || !eligibleTest(test.path) || (targets.size===1 && targets.has(test))) fail('Use --report test-file=coverage/name.info with an eligible test.');
    return [pair.slice(i+1),'lcov',test];
  });
  for (const path of lcov) reports.push([path,'lcov']);
  for (const path of contexts) reports.push([path,'contexts']);
  for (const path of cases) reports.push([path,'cases']);
  for (const [raw,format,explicit] of reports) {
    const path=normalizePath(raw), key=path.toLowerCase();
    if (!/^coverage\/(?:[\w-]+\/)*[\w.-]+\.(?:info|lcov|json)$/.test(path) || path.endsWith('.json')!==(format!=='lcov') || path.includes('/.') ||
        seen.has(key) || omit.some(p=>key===p || key.startsWith(p+'/'))) fail('Use distinct reports inside coverage/ of the specified format.');
    seen.add(key);
    const full=join(root,path), stat=lstatSync(full);
    if (!stat.isFile() || stat.nlink!==1 || realpathSync(full)!==full || stat.size>8*1024**2 || (bytes+=stat.size)>32*1024**2)
      fail('Use small, regular local coverage files without links.');
    const buf=readFileSync(full);
    if (!buf.length || !isUtf8(buf) || buf.includes(0)) fail('Use a nonempty UTF-8 report.');
    if (bound) inputs.push(JSON.stringify([path,format,explicit?.path??null,digest(buf)]));
    if (stat.mtimeMs<sourceTime) fail('Report predates the source. Regenerate coverage and run the full suite.');
    function record(source,test,executed,label) {
      const state=targets.get(source);
      if (!state) return;
      if (!test || test===source || !eligibleTest(test.path)) { state.ignoredRecords++; return; }
      if (stat.mtimeMs<stamp(test) || (revision!==undefined && test.changed))
        fail('Regenerate coverage for the current tests and run the full suite.');
      state.matchedRecords++;
      if (executed.size) state.hints.add(test.path);
      for (const n of executed) {
        if (!state.requested.has(n)) continue;
        if (++links>250000) fail('Too many links. Narrow the selection.');
        if (!state.hits.has(test.path)) state.hits.set(test.path,new Set());
        state.hits.get(test.path).add(n);
        state.covered.add(n);
        if (label) {
          if (!state.labels.has(label.id)) state.labels.set(label.id,{...label,path:test.path,lines:new Set()});
          state.labels.get(label.id).lines.add(n);
        }
      }
    }
    readReport(format,buf.toString(),explicit,lookup,targets,record,ids);
  }
  if (head && head!==getHead()) fail('Git revision changed during the scan. Regenerate coverage.');
  if (bound) {
    const paths=files.map(f=>f.path).sort();
    const fingerprint=recordingId(head,paths.length===1?paths[0]:paths,records,inputs);
    if (!capture && recording!==fingerprint)
      fail('Recording mismatch. Regenerate coverage and use the full test suite.');
    if ([...targets.values()].some(t=>t.ignoredRecords || !t.matchedRecords))
      fail('Recording lacks complete named evidence. Use the full test suite.');
    if (capture) return {revision:'captured',fingerprint};
  }
  const result={schemaVersion:1,truncated,revision:bound?'snapshot-matched':revision?'declared-head':'unverified',
    recommendation:'full-suite'};
  const summaries=[...targets.values()].map(summarize);
  if (!changes && files.length===1) return {...result,...summaries[0]};
  return {...result,files:summaries,...(changes?{deletedFiles:diff.deletedFiles,unavailableFiles:diff.unavailableFiles}:{})};
}
