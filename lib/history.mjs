import { predict, forecastChanges, reviewChanges } from './predict.mjs';

// Only report paths admitted by the current scan. Git supplies name/status
// metadata and timestamps. No historical names, messages or patches escape.
const MAX_PATHS = 96;
const MAX_FORECAST_PATHS = 200;
const MAX_BATCH_PATHS = 4096;
const MAX_PAIRS = 262144;
const MAX_HINTS = 64;
const HALF_LIFE = 180 * 86400;

const BATCH = 3000;
const MAX_BATCHES = 4;
const MIN_PARTNERS = 3;

// One immutable benchmark checkout only. Reserve enough space for HEAD and
// four pages per mode. Normal interactive queries always use live Git.
export function cacheGit(git) {
  const cache = new Map();
  return (...args) => {
    if (args[0] !== '--no-replace-objects' || !(args[1] === 'rev-parse' || args.includes('log'))) return git(...args);
    const key = JSON.stringify(args);
    if (cache.has(key)) return cache.get(key);
    const value = git(...args);
    if (cache.size < 1 + MAX_BATCHES * 2) cache.set(key, value);
    return value;
  };
}

function changes(git, limit, allowed, seeds, result, followEdits, batches) {
  const [revision] = git('--no-replace-objects', 'rev-parse', '--is-shallow-repository', '--revs-only', 'HEAD');
  const head = /^(true|false)(?:\r?\n([a-f0-9]{40}(?:[a-f0-9]{24})?))?$/.exec(revision?.trim());
  if (!head) throw Error('Unexpected Git revision');
  result.truncated = result.shallow = head[1] === 'true';
  if (result.shallow) result.diagnostics.limits.push('shallow');
  if (!head[2]) return []; // Unborn branch.

  // Walk the same revision even if the working branch changes. Carry the
  // name mapping over page boundaries. An explicit limit is always strict.
  const current = new Map([...allowed].map(name=>[name,name]));
  const commits = [];
  const adaptive = limit === undefined && seeds.size === 1;
  const [focus] = seeds;
  const seen = new Set(), repeated = new Set();
  for (let page = 0; page < MAX_BATCHES; page++) {
    let batch;
    try {
      batch = readBatch(git, head[2], commits.length, limit ?? BATCH, current, followEdits, batches);
    } catch (error) {
      if (!page) throw error;
      // Preserve complete earlier pages. Do not rank a half-read page.
      result.extensionFailed = true;
      result.diagnostics.limits.push('extension');
      result.truncated = true;
      break;
    }
    commits.push(...batch.commits);
    result.skippedBroad += batch.skippedBroad;
    result.diagnostics.editedMoves += batch.editedMoves;
    if (!batch.more) break;
    if (adaptive && page + 1 < MAX_BATCHES) {
      for (const {paths} of batch.commits) {
        if (!paths.has(focus)) continue;
        for (const path of paths) {
          if (path === focus) continue;
          if (seen.has(path)) repeated.add(path);
          seen.add(path);
        }
      }
      if (repeated.size < MIN_PARTNERS && [...current.values()].includes(focus)) continue;
    }
    result.truncated = true;
    result.diagnostics.limits.push('history');
    break;
  }
  return commits;
}

function readBatch(git, revision, skip, limit, current, followEdits, batches) {
  const cap = batches ? MAX_BATCH_PATHS : MAX_FORECAST_PATHS;
  // Pin HEAD across calls. Suppressing root diffs is particularly important
  // for shallow clones, where a boundary snapshot could mimic a bulk edit.
  // Only opt-in similarity detection compares local blobs. Bound Git's
  // exhaustive search and never run external diff or text conversion tools.
  const renames = followEdits ? ['--find-renames=80%', '-l128'] : ['--find-renames=100%'];
  const entries = git('--no-replace-objects', '-c', 'log.showRoot=false', '-c', 'log.showSignature=false',
    'log', '--topo-order', '--no-merges', ...renames, '--no-ext-diff', '--no-textconv', '--ignore-submodules=all',
    '--no-notes', '--no-show-signature', '--no-color', '--no-decorate', '--name-status', '-z',
    '--format=tformat:%x01%ct', '--skip=' + skip, '--max-count=' + (limit + 1), revision, '--');
  // Track only admitted HEAD names backwards. An exact move can be matched
  // by object ID without comparing source contents. Never report old names.
  const commits = [];
  let skippedBroad = 0, editedMoves = 0;
  for (let i = 0; i < entries.length;) {
    if (commits.length === limit) return {commits, skippedBroad, editedMoves, more:true};
    const header = /^\x01(\d{1,15})$/.exec(entries[i++]);
    if (!header) throw Error('Unexpected Git timestamp');
    const paths = new Set(), moves = [];
    let touched = 0, moved = false;
    while (i < entries.length && !entries[i].startsWith('\x01')) {
      // A path may itself look like a timestamp or status. Always consume
      // the entire status/path pair, even for excluded and deleted entries.
      const status = entries[i++].trim();
      const editedMove = followEdits && /^R0[89]\d$/.test(status);
      if ((!editedMove && !/^(?:[AMDT]|R100)$/.test(status)) || i === entries.length) {
        throw Error('Unexpected Git path status');
      }
      const path = entries[i++];
      if (status === 'R100' || editedMove) {
        if (i === entries.length) throw Error('Missing rename destination');
        moved = true;
        const destination = entries[i++];
        const mapped = current.get(destination);
        current.delete(destination);
        if (mapped) moves.push([path,mapped]);
        if (editedMove) {
          touched++;
          if (mapped) {
            editedMoves++;
            if (touched <= cap) paths.add(mapped);
          }
        }
        continue;
      }
      const mapped = current.get(path);
      if (++touched <= cap && status !== 'D' && mapped) paths.add(mapped);
      if (status !== 'M') current.delete(path);
    }
    for (const [oldName,name] of moves) current.set(oldName,name);
    const wide = touched > MAX_PATHS && touched <= MAX_FORECAST_PATHS ? new Set(paths) : undefined;
    const batch = batches && touched > MAX_FORECAST_PATHS && touched <= cap ? paths : undefined;
    if (touched > MAX_PATHS) skippedBroad++;
    commits.push({ time: Number(header[1]), paths:touched > MAX_PATHS ? new Set() : paths, wide, batch, touched, exactPair: touched === 2 && !moved });
  }
  return {commits, skippedBroad, editedMoves, more:false};
}

const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const rank = (a, b) => b.score - a.score || b.count - a.count || compare(a.path, b.path) || compare(a.via, b.via);

function evidenceState(commits, d) {
  if (!commits.some(c => c.touched)) return 'no-history';
  if (!d.seedCommits) return 'no-seed-edits';
  if (d.seedCommits === d.soloCommits) return 'solo';
  if (!d.jointCommits) return 'no-partners';
  if (!d.repeatedPairs) return 'no-repeat';
  return d.repeatedPairs < MIN_PARTNERS ? 'few' : 'ready';
}

export function historyHints(git, records, seeds, limit, {sparse = false, followEdits = false, moduleTests = false, forecast = false} = {}) {
  if (limit !== undefined && (!Number.isInteger(limit) || limit < 1 || limit > BATCH)) throw RangeError('History limit must be 1 to 3000 commits.');
  const diagnostics = { state:'ineligible', seedCommits:0, soloCommits:0, noPartnerCommits:0,
    jointCommits:0, repeatedPairs:0, editedMoves:0, limits:[] };
  const result = { matches: [], leads: [], suggestions: [], diagnostics, commits: 0, truncated: false, shallow: false,
    skippedBroad: 0, oneOffPairs: 0, unavailable: false, extensionFailed: false };
  const allowed = new Set(records.map(f => f.path));
  if (!records.some(f => seeds.has(f.path))) return result;

  const batches = forecast === true || forecast === 'v18' || forecast === 'v17';
  let commits;
  try {
    commits = changes(git, limit, allowed, seeds, result, followEdits === true, batches);
  } catch {
    // Includes Git being unavailable, malformed output, timeouts and the
    // scanner's output byte cap. Never echo Git diagnostics into the plan.
    diagnostics.state = 'unavailable';
    diagnostics.limits.push('unavailable');
    return { ...result, truncated: true, unavailable: true };
  }
  result.commits = commits.length;
  const newest = Math.max(0, ...commits.map(c => c.time));
  const totals = new Map(), pairs = new Map();
  let allocated = 0;
  for (const { time, paths, touched, exactPair } of commits) {
    // Give older evidence a floor. A mature library may see useful edits
    // months apart. Give less credit to mass refactors than targeted pairs.
    const weight = 0.25 + 0.75 * 2 ** (-(newest - time) / HALF_LIFE);
    const strength = weight / Math.max(1, touched - 1);
    let seedCount = 0;
    for (const path of paths) {
      totals.set(path, (totals.get(path) || 0) + weight);
      if (seeds.has(path)) seedCount++;
    }
    if (!seedCount) continue;
    diagnostics.seedCommits++;
    if (touched === 1) diagnostics.soloCommits++;
    else if (paths.size === seedCount) diagnostics.noPartnerCommits++;
    else diagnostics.jointCommits++;
    for (const via of paths) {
      if (!seeds.has(via)) continue;
      if (!pairs.has(via)) pairs.set(via, new Map());
      const neighbors = pairs.get(via);
      for (const path of paths) {
        if (seeds.has(path)) continue;
        if (!neighbors.has(path) && ++allocated > MAX_PAIRS) {
          result.truncated = true;
          continue;
        }
        const pair = neighbors.get(path) || { count: 0, mass: 0 };
        if (sparse === true && seeds.size === 1 && exactPair) pair.singleAt = time;
        pair.count++;
        pair.mass += strength;
        neighbors.set(path, pair);
      }
    }
  }

  if (allocated > MAX_PAIRS) diagnostics.limits.push('pairs');
  const best = new Map(), leads = [];
  for (const [via, neighbors] of pairs) {
    for (const [path, { count, mass, singleAt }] of neighbors) {
      if (count < 2) {
        result.oneOffPairs++;
        if (singleAt !== undefined) leads.push({path, via, count, singleAt});
        continue;
      }
      diagnostics.repeatedPairs++;
      // Combine conditional and symmetric association. Shrink weak pairs.
      const support = mass / totals.get(via);
      const cosine = mass / Math.sqrt(totals.get(via) * totals.get(path));
      const match = { path, via, count, score: Math.sqrt(support*cosine) * mass / (mass + 2) };
      if (!best.has(path) || rank(match, best.get(path)) < 0) best.set(path, match);
    }
  }
  if (best.size > MAX_HINTS) {
    result.truncated = true;
    diagnostics.limits.push('matches');
  }
  diagnostics.state = evidenceState(commits, diagnostics);
  result.matches = [...best.values()].sort(rank).slice(0, MAX_HINTS);
  // Never score a one-off as a recurring match or put it into a plan.
  if (!best.size && !result.extensionFailed) {
    result.leads = leads.sort((a,b)=>b.singleAt-a.singleAt || compare(a.path,b.path))
      .slice(0,3).map(({path,via,count,singleAt})=>({
        path, via, count, kind:'single-pair', ageDays:Math.floor((newest-singleAt)/86400)
      }));
  }
  if (seeds.size === 1) {
    const inputs={pairs,totals,commits,records,seeds,matches:result.matches,leads:result.leads,moduleTests:moduleTests===true};
    if (batches) {
      const [focus] = seeds;
      diagnostics.batchEdits = commits.filter(c=>c.batch?.has(focus)).length;
    }
    result.suggestions = forecast === true ? reviewChanges(inputs, true, true, diagnostics) :
      forecast === 'v18' ? reviewChanges(inputs, true, true) :
      forecast === 'v17' ? reviewChanges(inputs, true) :
      forecast === 'v16' ? reviewChanges(inputs) :
      forecast === 'v14' ? forecastChanges(inputs) : predict(inputs);
  }
  return result;
}
