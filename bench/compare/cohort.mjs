// One immutable, isolated training checkout. Git can compare blobs for the moves profile.
import { readFileSync } from 'node:fs';
import { trackedNames } from '../../lib/scan.mjs';
import { cacheGit, historyHints } from '../../lib/history.mjs';

const startScan=performance.now();
const regular = trackedNames(process.cwd());
const scanMs=performance.now()-startScan;
const final = process.argv.includes('--final111');
const confirmed = process.argv.includes('--final112');
const context = process.argv.includes('--review120');
const coverage = context || process.argv.includes('--review119');
const paired = coverage || process.argv.includes('--review118');
const challenge = paired || process.argv.includes('--review117');
const structure = challenge || process.argv.includes('--review116');
const small = structure || process.argv.includes('--review115');
const mass = small || process.argv.includes('--review114');
const compact = mass || process.argv.includes('--review113');
const pairs = compact || confirmed || process.argv.includes('--review112');
const defaults = pairs || final || process.argv.includes('--review111');
const admitted = defaults ? new Set(regular.records.map(item=>item.path)) : null;
const release = process.argv.includes('--review110');
const outputs = release ? trackedNames(process.cwd(), [], false, true) : null;
if (outputs?.truncated) throw Error('Partial output inventory');
const expanded = defaults ? regular : trackedNames(process.cwd(), [], true);
if (regular.truncated || expanded.truncated) throw Error('Partial inventory');
const git = cacheGit(regular.git);
const shortGit = cacheGit(regular.git);
const latest = process.argv.includes('--review19');
const current = process.argv.includes('--review18');
const paths = results => results.map(x => x.path);

function rank(path) {
  function run(records, options, limit) {
    const hints = historyHints(limit ? shortGit : git, records, new Set([path]), limit, options);
    if (hints.unavailable || hints.shallow || hints.extensionFailed) throw Error('Incomplete Git checkout');
    return hints;
  }
  if (defaults || release || latest || current || process.argv.includes('--review17')) {
    const start=performance.now();
    const forecast=context ? true : coverage ? 'v119' : paired ? 'v118' : challenge ? 'v117' : structure ? 'v116' : small ? 'v115' : mass ? 'v114' : compact ? 'v113' : confirmed ? 'v112' : pairs ? 'v112rc1' : final ? 'v111' : defaults ? 'v111rc1' : release ? 'v110' : latest ? 'v19' : current ? 'v18' : 'v17';
    const normal=run(regular.records,{forecast});
    const elapsed=performance.now()-start;
    const options={forecast,followEdits:true};
    const {state,seedCommits}=normal.diagnostics;
    const baseline=paths(run(regular.records,{forecast:context ? 'v119' : coverage ? 'v118' : paired ? 'v117' : challenge ? 'v116' : structure ? 'v115' : small ? 'v114' : mass ? 'v113' : compact ? 'v112' : pairs ? 'v111' : defaults ? 'v110' : release ? 'v19' : latest ? 'v18' : current ? 'v17' : 'v16'}).suggestions);
    const regularPaths=paths(normal.suggestions);
    if (defaults) {
      if (context) {
        const change=normal.diagnostics.activeContext;
        const changed=regularPaths.flatMap((p,i)=>p===baseline[i]?[]:[i+1]);
        if (regularPaths.length!==baseline.length ||
            (change ? baseline.length!==3 || changed.length!==1 || changed[0]!==change.position ||
                      change.position<2 || change.independent<1 || change.independent+change.linked<2
                    : changed.length!==0)) {
          throw Error('Invalid 1.20 context change');
        }
      } else if (coverage) {
        const entered=regularPaths.filter(p=>!baseline.includes(p));
        if (regularPaths.length!==baseline.length || entered.length>1 ||
            regularPaths[0]!==baseline[0] || entered.length!==Number(!!normal.diagnostics.alternative)) {
          throw Error('Invalid 1.19 coverage or first suggestion');
        }
      } else if (paired) {
        const entered=regularPaths.filter(p=>!baseline.includes(p));
        if (regularPaths.length!==baseline.length || entered.length>1 ||
            (baseline.length && (!regularPaths.includes(baseline[0]) || !baseline.includes(regularPaths[0]))) ||
            entered.length!==Number(!!normal.diagnostics.pairReplacement)) {
          throw Error('Invalid 1.18 shortlist change');
        }
      } else if (challenge) {
        const removed=baseline.filter(p=>!regularPaths.includes(p));
        if (regularPaths.length!==baseline.length || removed.length>1 ||
            (baseline.length && (!regularPaths.includes(baseline[0]) || !baseline.includes(regularPaths[0]))) ||
            removed.length!==Number(!!normal.diagnostics.shortlistChange)) {
          throw Error('Invalid 1.17 shortlist change');
        }
      } else if (pairs) {
        const prior = regularPaths.slice(0,baseline.length);
        if (baseline.some(p=>!prior.includes(p))) throw Error('Prior shortlist displaced');
      } else if (baseline.some((p,i)=>regularPaths[i]!==p)) throw Error('Prior suggestion order changed');
      if (final) {
        const first=paths(run(regular.records,{forecast:'v111rc1'}).suggestions);
        if (first.some((p,i)=>regularPaths[i]!==p)) throw Error('First candidate suggestion order changed');
      }
      for (const list of [regularPaths,baseline]) {
        if (list.length>3 || new Set(list).size!==list.length ||
            list.some(p=>p===path || !admitted.has(p)) || (!admitted.has(path) && list.length)) {
          throw Error('Invalid suggestion or changed path policy');
        }
      }
      const scores={regular:regularPaths,baseline};
      if (context && process.argv.includes('--trace118')) {
        scores.older=paths(run(regular.records,{forecast:'v118'}).suggestions);
      } else if (coverage && process.argv.includes('--trace117')) {
        scores.older=paths(run(regular.records,{forecast:'v117'}).suggestions);
      } else if (paired && process.argv.includes('--trace116')) {
        scores.older=paths(run(regular.records,{forecast:'v116'}).suggestions);
      }
      return {state,seedCommits,elapsed,scores};
    }
    if (release && baseline.some(p=>!regularPaths.includes(p))) throw Error('Prior suggestion removed');
    if (latest && (regularPaths.length !== baseline.length || baseline.some(p=>!regularPaths.includes(p)))) {
      throw Error('Shortlist membership changed');
    }
    return {state,seedCommits,elapsed,scores:{
      regular:regularPaths, baseline,
      ...(release ? {outputs:paths(run(outputs.records,{forecast}).suggestions)} : {}),
      moves:paths(run(regular.records,options).suggestions),
      expanded:paths(run(expanded.records,{...options,sparse:true}).suggestions)
    }};
  }
  if (process.argv.includes('--review16')) {
    const normal=run(regular.records,{forecast:'v16'});
    const options={forecast:'v16',followEdits:true};
    return {state:normal.diagnostics.state,scores:{
      regular:paths(normal.suggestions),
      baseline:paths(run(regular.records,{forecast:'v14'}).suggestions),
      moves:paths(run(regular.records,options).suggestions),
      expanded:paths(run(expanded.records,{...options,sparse:true}).suggestions)
    }};
  }
  if (process.argv.includes('--profiles') || process.argv.includes('--confirm')) {
    const normal=run(regular.records,{forecast:'v14'});
    const options={forecast:'v14',followEdits:true};
    return {state:normal.diagnostics.state,scores:{
      regular:paths(normal.suggestions),
      ...(process.argv.includes('--confirm')?{baseline:paths(run(regular.records).suggestions)}:{}),
      moves:paths(run(regular.records,options).suggestions),
      expanded:paths(run(expanded.records,{...options,sparse:true}).suggestions)
    }};
  }
  const normal = run(regular.records);
  if (process.argv.includes('--forecast')) {
    const forecast = (options = {})=>paths(run(regular.records,{forecast:'v14',...options}).suggestions);
    const open = options=>paths(run(expanded.records,{forecast:'v14',...options}).suggestions);
    return {state:normal.diagnostics.state, scores:{
      regular:forecast(), baseline:paths(normal.suggestions),
      regular_sparse:forecast({sparse:true}), public:open(), public_sparse:open({sparse:true})
    }};
  }
  if (process.argv.includes('--extra')) return {
    state:normal.diagnostics.state,
    scores:{
      regular:paths(normal.suggestions),
      module:paths(run(regular.records,{moduleTests:true}).suggestions),
      both:paths(run(regular.records,{moduleTests:true,followEdits:true}).suggestions)
    }
  };
  const recent = run(regular.records, {}, 100);
  return {
    state: normal.diagnostics.state,
    scores: {
      regular: paths(normal.suggestions),
      baseline: paths(normal.matches),
      regular_sparse: paths(run(regular.records, {sparse:true}).suggestions),
      public: paths(run(expanded.records).suggestions),
      public_sparse: paths(run(expanded.records, {sparse:true}).suggestions),
      moves: paths(run(regular.records, {followEdits:true}).suggestions),
      short: paths(recent.suggestions),
      short_baseline: paths(recent.matches)
    }
  };
}

const queries = JSON.parse(readFileSync(0, 'utf8'));
const rows = queries.map(rank);
if (defaults || release || latest || current || process.argv.includes('--review17')) {
  rows[0].scanMs=scanMs;
  rows[0].peakKiB=process.resourceUsage().maxRSS;
}
console.log(JSON.stringify(rows));
