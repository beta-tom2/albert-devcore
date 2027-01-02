// A shortlist for a single question. Keep the recurring evidence list intact.
// Names and counts come exclusively from the caller's admitted paths.
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const rank = (a,b) => b.weight-a.weight || b.count-a.count || compare(a.path,b.path);

function moduleName(path) {
  const name = path.slice(path.lastIndexOf('/') + 1).toLowerCase().replace(/\.[^.]*$/, '');
  const stem = name.replace(/^test[_-]|[._-](?:spec|tests?)$/g, '');
  return {stem, test:name !== stem || /(?:^|\/)(?:__tests__|tests?|specs?)\//i.test(path),
    scope:/^(?:.*\/)?(?:packages|apps|modules|libs|services)\/[^/]+\//.exec(path)?.[0] || ''};
}

function companion(focus, records) {
  const source = moduleName(focus);
  if (!source.stem || /^(index|main|mod|init|__init__|app|utils|helpers?|types?|common|test)$/.test(source.stem)) return;
  let found;
  for (const {path} of records) {
    if (path === focus) continue;
    const candidate = moduleName(path);
    if (candidate.scope !== source.scope || candidate.test === source.test || candidate.stem !== source.stem) continue;
    if (found) return; // Two equally plausible names. Don't guess between them.
    found = path;
  }
  return found;
}

// A bridge needs evidence in separate commits, outside the focus edits.
// Limit fanout, ignore sweeping edits and keep the strongest bridge per target.
function bridges(focus, commits, direct, totals) {
  const links = new Map(direct.map(item=>[item.path, new Map()]));
  const result = new Map();
  if (!links.size) return result;
  for (const {paths,touched} of commits) {
    if (touched > 8 || paths.size < 2 || paths.has(focus)) continue;
    for (const via of paths) {
      const row = links.get(via);
      if (!row) continue;
      for (const path of paths) {
        if (via === path || links.has(path)) continue;
        row.set(path, (row.get(path) || 0) + 1 / (touched-1));
      }
    }
  }
  for (const {path:via,score} of direct) {
    for (const [path,mass] of links.get(via)) {
      if (mass < 1.5) continue;
      const strength = score * mass / Math.sqrt(totals.get(via)*totals.get(path));
      if ((result.get(path)?.weight ?? 0) < strength) result.set(path,{path,via,weight:strength});
    }
  }
  return result;
}

// Index and test are common entrypoint names. Only accept a unique,
// reciprocal pairing within the exact same non-root directory and dialect.
function modulePair(focus, records) {
  const match = /^(.+\/)(index|test|index\.test|index\.spec)\.([cm]?[jt]sx?)$/.exec(focus);
  if (!match) return;
  const [,dir,role,ext] = match;
  const sources = [], tests = [];
  for (const {path} of records) {
    if (!path.startsWith(dir)) continue;
    const local = path.slice(dir.length);
    if (/^index\.[cm]?[jt]sx?$/.test(local)) sources.push(path);
    if (/^(?:test|index\.test|index\.spec)\.[cm]?[jt]sx?$/.test(local)) tests.push(path);
  }
  if (sources.length !== 1 || tests.length !== 1) return;
  const other = role === 'index' ? tests[0] : sources[0];
  if (other.endsWith('.'+ext)) return other;
}

// Preserve the existing order and every previously available top-three hit.
// Add a lead only in a free slot, with a reason distinct from recurring evidence.
export function predict({pairs, totals, commits, records, seeds, matches, leads, moduleTests}) {
  const [focus] = seeds;
  const neighbors = pairs.get(focus) ?? new Map();
  const result = matches.slice(0,3).map(({path,count})=>({path,count,kind:'recurring'}));
  if (result.length === 3) return result;
  const used = new Set(result.map(item=>item.path));
  function add(item) {
    if (result.length === 3 || used.has(item.path)) return;
    used.add(item.path);
    result.push(item);
  }
  const test = companion(focus, records);
  if (test) add({path:test,count:neighbors.get(test)?.count ?? 0,kind:'test-name'});
  if (moduleTests) {
    const path = modulePair(focus,records);
    if (path) add({path,count:neighbors.get(path)?.count ?? 0,kind:'module-test'});
  }
  for (const lead of leads) add(lead);
  if (result.length === 3) return result;
  const indirect = [...bridges(focus,commits,matches,totals).values()].map(item=>({
    ...item, count:neighbors.get(item.path)?.count ?? 0
  }));
  for (const {path,via,count} of indirect.sort(rank)) {
    add({path,via,count,kind:'shared-neighbor'});
  }
  return result;
}

// Standalone 1.4 shortlist. This ranking never changes matches or planner
// evidence. Use commit distance so activity during a sprint counts for more
// than idle calendar time. Do not equate an infrequent edit with no signal.
export function forecastChanges(input) {
  const {commits, records, seeds, matches, leads} = input;
  const [focus] = seeds;
  const neighbors = input.pairs.get(focus) ?? new Map();
  const candidates = new Map();
  const test = companion(focus,records) || modulePair(focus,records);
  const scope = moduleName(focus).scope;
  const dir = focus.slice(0,focus.lastIndexOf('/')+1);
  const sibling = path=>dir && path.slice(0,path.lastIndexOf('/')+1)===dir;
  for (const [age,commit] of commits.entries()) {
    const paths = commit.wide || commit.paths;
    if (!paths.has(focus) || paths.size < 2) continue;
    const contribution=(0.035 + 0.965 * Math.exp(-age/490)) / (commit.touched-1);
    for (const path of paths) {
      if (path===focus || (!candidates.has(path) && candidates.size>=50000)) continue;
      const item=candidates.get(path) || {path,weight:0,count:0,smallest:Infinity};
      item.count++;
      item.smallest=Math.min(item.smallest,commit.touched);
      item.weight+=contribution;
      candidates.set(path,item);
    }
  }
  const scores = [];
  for (const {path,weight,count,smallest} of candidates.values()) {
    const recurring=(neighbors.get(path)?.count||0)>=2;
    const same=sibling(path);
    let kind=recurring ? 'recurring' : 'broad-pair';
    if (count===1) {
      // Require corroboration beyond one shared event. A small edit confined
      // to siblings in a non-root folder can be a useful lead.
      if (!same || smallest>8 || path===test) continue;
      kind='local-pair';
    }
    const local=scope && moduleName(path).scope===scope;
    const factor=(same?1.18:1)*(local?1.09:1)*(test===path?1.85:1);
    scores.push({path,kind,count,weight:weight*factor*(count===1?0.11:1)});
  }
  if (test && (candidates.get(test)?.count||0)<2) {
    scores.push({path:test,kind:/\/(?:index|test|index\.spec|index\.test)\.[cm]?[jt]sx?$/.test(focus) &&
      /\/(?:index|test|index\.spec|index\.test)\.[cm]?[jt]sx?$/.test(test) ? 'module-test' : 'test-name',
      count:candidates.get(test)?.count||0,weight:candidates.has(test)?0.95:0.22});
  }
  const selected=scores.sort(rank).slice(0,3).map(({weight,...item})=>item);
  if (selected.length<3 && (matches.length<3 || leads.length)) {
    for (const item of predict(input)) {
      if (selected.length===3) break;
      if (!selected.some(s=>s.path===item.path)) selected.push(item);
    }
  }
  return selected;
}

// Learn the files that accompany this folder from OTHER changes. Each commit
// supplies at most one vote per destination, even when it has many siblings.
// Paths are already mapped to admitted names at HEAD by readBatch.
const folder = path => path.slice(0, path.lastIndexOf('/') + 1);
function folderHistory(commits, focus, dir) {
  const support = new Map();
  for (const [age,{paths,touched}] of commits.entries()) {
    if (paths.size < 2 || touched > 24 || paths.has(focus)) continue;
    let siblings = 0;
    for (const path of paths) if (folder(path) === dir) siblings++;
    if (!siblings) continue;
    for (const path of paths) {
      if (siblings === 1 && folder(path) === dir) continue;
      if (!support.has(path) && support.size >= 50000) continue;
      const item = support.get(path) || {count:0,weight:0};
      item.count++;
      item.weight += (0.02 + Math.exp(-age/260)) / Math.sqrt(touched-1);
      support.set(path,item);
    }
  }
  return support;
}

const basename = path => path.slice(path.lastIndexOf('/') + 1);
const generic = /^(?:index|main|mod|init|app|utils|common|test|types?|helpers?)$/i;

// A large sweep alone says little. Inspect only the focus row, never build
// O(n²) pairs. Ignore ties involving a whole flat directory or ubiquitous name.
function batchPeers(commits, focus, dir, scope, sweeps) {
  const support = new Map(), name=basename(focus);
  if (!dir && !sweeps) return support;
  const suffix = dir.slice(0,-1).split('/').pop()+'/'+name;
  for (const [age,{batch,wide,paths,touched}] of commits.entries()) {
    const group = batch || wide || paths;
    if (touched <= 8 || !group.has(focus)) continue;
    const local=[], parallel=[], mirrors=[], peers=[];
    for (const path of group) {
      if (path === focus) continue;
      if (sweeps && touched>96) {
        const observed = sweeps.get(path);
        if (observed) observed.support++;
        else if (sweeps.size<50000) sweeps.set(path,{age,support:1});
      }
      if (!dir) continue;
      if (scope && touched>96 && peers.length<5 && path.startsWith(scope)) peers.push(path);
      if (folder(path) === dir && local.length < 9) local.push(path);
      if (basename(path) !== name) continue;
      if (parallel.length < 33) parallel.push(path);
      if (path.endsWith('/'+suffix) && mirrors.length<129) mirrors.push(path);
    }
    if (!dir) continue;
    const add=(path,kind)=>{
      const item=support.get(path) || {path,kind,support:0,bulk:0};
      if (kind!=='batch-peer') item.kind=kind;
      item.support++;
      if (batch) item.bulk++;
      support.set(path,item);
    };
    // Two independent replicas of the same trailing folder and file.
    // Generic entrypoint names need this extra directory evidence.
    const shaped = mirrors.length>=2 && mirrors.length<=128 ? mirrors :
      !generic.test(moduleName(focus).stem) && parallel.length>=2 && parallel.length<=32 ? parallel : [];
    for (const path of shaped) add(path,'layout-peer');
    if (!shaped.length && batch && parallel.length<=32) {
      for (const path of parallel) add(path,'batch-peer');
    }
    // A package can span several folders. Count its entire admitted group
    // including immediate neighbors. Never count the same occurrence twice.
    if (peers.length<=4) for (const path of peers) {
      if (folder(path)!==dir && basename(path)!==name) add(path,'batch-module');
    }
    if (local.length<=8 && (batch || local.length<=4)) {
      for (const path of local) add(path,local.length<=4 ? 'batch-local' : 'batch-peer');
    }
  }
  return support;
}

// Ties between two peer files often reflect the arbitrary path order in a
// bulk edit. Prefer a repeated distinctive role or a small, tight co-edit.
function roleFactor(focus, path, smallest) {
  const name = basename(focus);
  const sameRole = name === basename(path) && !generic.test(moduleName(focus).stem);
  return (sameRole ? 1.65 : 1) * (smallest === 2 ? 1.17 : 1);
}

// Rank only established candidates. Independent edits can influence the
// order but cannot increase the number of direct co-edits. Cap activity to
// avoid letting frequently edited hubs dominate every query.
function recentActivity(commits, candidates) {
  const sums = new Map();
  for (const [age,{paths,touched}] of commits.entries()) {
    if (age>1500) break;
    if (!touched || touched>32) continue;
    const contribution = Math.exp(-age/260) / Math.sqrt(touched);
    for (const path of paths) {
      if (candidates.has(path)) sums.set(path,(sums.get(path)||0)+contribution);
    }
  }
  return sums;
}

const extension = path => /\.[^./]+$/.exec(path)?.[0];

// All adjustments are confined to the three paths already admitted by 1.8.
// Apply each signal in turn so explanations reflect the change of winner.
function prioritize(shortlist, focus, test, diagnostics, sweeps) {
  if (shortlist.length < 2) return;
  const normalize = path => moduleName(path).stem.replace(/[-_.]/g,'');
  const name = normalize(focus);
  const ext = extension(focus);
  function adjust(reason, factor) {
    const first = shortlist[0];
    for (const item of shortlist) item.weight *= factor(item);
    shortlist.sort((a,b) => b.weight - a.weight);
    if (first === shortlist[0]) return;
    const winner = shortlist[0];
    diagnostics.firstChoice = reason === 'shared-sweep'
      ? {reason,support:sweeps.get(winner.path).support}
      : {reason,jointEdits:winner.count};
  }
  if (name && !generic.test(name)) {
    adjust('module-name', item =>
      item.count && item.path !== test && normalize(item.path) === name ? 2 : 1);
  }
  if (!sweeps) return;
  if (ext) adjust('file-type', item => item.count && extension(item.path) === ext ? 1.6 : 1);
  adjust('shared-sweep', item => {
    const event = sweeps.get(item.path);
    return event ? 1 + Math.exp(-event.age/320) : 1;
  });
}

// Independent ordinary edits distinguish active siblings from hundreds of
// otherwise interchangeable paths. Only fill slots left empty by 1.9.
function appendSweepSiblings(selected, focus, dir, sweeps, totals, candidates) {
  if (!dir || selected.length===3 || !sweeps.size) return;
  const ext = extension(focus);
  const peers = [];
  for (const [path,{support,age}] of sweeps) {
    if (!totals.has(path) || folder(path)!==dir || selected.some(s=>s.path===path)) continue;
    const weight = support*(ext && extension(path)===ext ? 1.25 : 1) + 0.25*Math.exp(-age/300);
    peers.push({path,kind:'sweep-sibling',support,count:candidates.get(path)?.count||0,weight});
  }
  for (const {weight,...item} of peers.sort(rank).slice(0,3-selected.length)) selected.push(item);
}

// Compare whole words in base names. Ignore generic test suffixes,
// numbers and short fragments such as "id" or "ui".
function fileWords(path) {
  return basename(path).replace(/\.[^.]+$/,'').replace(/([a-z0-9])([A-Z])/g,'$1 $2')
    .toLowerCase().split(/[^a-z0-9]+/)
    .filter(w=>w.length>=3 && /[a-z]/.test(w) && !generic.test(w) && !/^(?:tests|specs?|src|lib|dist)$/.test(w));
}

// A name can break a close contest, never erase a frequency advantage.
// Freeze the incumbent before applying the same test to each candidate.
function prioritizeWords(shortlist, focus, candidates, diagnostics) {
  if (shortlist.length < 2) return;
  const first=shortlist[0], words=new Set(fileWords(focus));
  if (!words.size || !first.count) return;
  for (const item of shortlist) {
    if (item.count>=first.count && candidates.get(item.path)?.smallest<=12 &&
        fileWords(item.path).some(w=>words.has(w))) item.weight*=1.5;
  }
  shortlist.sort((a,b)=>b.weight-a.weight);
  if (first!==shortlist[0]) {
    diagnostics.firstChoice={reason:'word-support',jointEdits:shortlist[0].count,priorEdits:first.count};
  }
}

// A companion seen in both a small group and a different-sized edit
// can break a close contest. Compare every path with the same leader.
function prioritizeGroups(shortlist, candidates, diagnostics) {
  if (shortlist.length<2) return;
  const first=shortlist[0];
  for (const item of shortlist) {
    const history=candidates.get(item.path);
    if (item.count>=first.count && history?.groupEdits && history.otherSize) item.weight*=2;
  }
  shortlist.sort((a,b)=>b.weight-a.weight);
  const winner=shortlist[0];
  if (winner!==first) {
    diagnostics.firstChoice={reason:'group-support',jointEdits:winner.count,
      groupEdits:candidates.get(winner.path).groupEdits,priorEdits:first.count};
  }
}

// A sweep is a weak signal on its own. Rank repeated co-occurrences
// only when compact edits support the candidate at least as often.
function prioritizeSweeps(shortlist, candidates, sweeps, diagnostics) {
  if (shortlist.length<2 || !sweeps.size) return;
  const first=shortlist[0];
  const compact=item=>candidates.get(item.path)?.compact || 0;
  const support=item=>sweeps.get(item.path)?.support || 0;
  for (const item of shortlist) {
    const count=support(item);
    if (count>=2 && compact(item)>=compact(first)) item.weight*=1+count;
  }
  shortlist.sort((a,b)=>b.weight-a.weight);
  if (shortlist[0]!==first) {
    diagnostics.firstChoice={reason:'sweep-support',support:support(shortlist[0]),priorSupport:support(first)};
  }
}

// Compare short co-edits against the same leader after sweep ranking.
// The word is a tie-break signal. Never change which paths made the list.
function prioritizeShortWords(shortlist, focus, candidates, sweeps, diagnostics) {
  if (shortlist.length<2) return;
  const words=new Set(fileWords(focus));
  if (!words.size) return;
  const short=item=>candidates.get(item.path)?.shortEdits || 0;
  const broad=item=>sweeps.get(item.path)?.support || 0;
  const first=shortlist[0], priorShortEdits=short(first);
  for (const item of shortlist) {
    if (short(item) && short(item)>=priorShortEdits && broad(item)>=broad(first) &&
        fileWords(item.path).some(word=>words.has(word))) item.weight*=1.5;
  }
  shortlist.sort((a,b)=>b.weight-a.weight);
  if (shortlist[0]!==first) {
    diagnostics.firstChoice={reason:'short-word',shortEdits:short(shortlist[0]),priorShortEdits};
  }
}

// Compare the direct shortlist with one fixed leader. Count commits without
// the focus separately so frequent files cannot gain extra pair evidence.
function prioritizeCompanions(shortlist, focus, candidates, sweeps, commits, diagnostics) {
  if (shortlist.length<2) return;
  const first=shortlist[0], words=new Set(fileWords(focus));
  const isTest=moduleName(focus).test;
  const pairs=item=>candidates.get(item.path)?.exactPairs || 0;
  const evidence=shortlist.map(item=>({
    item, separate:0,
    testPair:pairs(item)>0 && pairs(item)>=pairs(first) && moduleName(item.path).test!==isTest,
    shared:item.count>0 && item.count>=first.count && fileWords(item.path).some(w=>words.has(w))
  }));
  if (!evidence.some(e=>e.testPair || e.shared)) return;
  for (const {paths,touched} of commits) {
    if (touched>96 || paths.has(focus)) continue;
    for (const e of evidence) if (paths.has(e.item.path)) e.separate++;
  }
  const prior=evidence[0].separate;
  for (const e of evidence) {
    const {item}=e;
    if (e.shared && (e.separate || candidates.get(item.path)?.shortEdits || sweeps.has(item.path))) {
      item.weight*=1.5;
    }
    if (e.testPair && e.separate<prior) item.weight*=2;
  }
  shortlist.sort((a,b)=>b.weight-a.weight);
  const winner=shortlist[0];
  if (winner===first) return;
  const result=evidence.find(e=>e.item===winner);
  diagnostics.firstChoice=result.testPair && result.separate<prior
    ? {reason:'test-pair',exactPairs:pairs(winner),priorPairs:pairs(first),separateEdits:result.separate,priorSeparateEdits:prior}
    : {reason:'backed-word',jointEdits:winner.count,priorEdits:first.count};
}

// Reconsider established companions only. The first three votes and the
// shortlist contain the same objects, but the prior passes may have sorted
// the shortlist differently. Compare everyone against the same incumbents.
function reviewCompanions(shortlist, votes, focus, test, candidates, sweeps, commits, diagnostics, adapt) {
  // Keep the previous ranking until we can observe a full recent window.
  if (shortlist.length < 2 || commits.length < 70) return;
  const pool = [...shortlist, ...votes.slice(3,adapt ? 14 : 10)];
  const evidence = new Map(pool.map(item => [item.path, {
    item, shortEdits:candidates.get(item.path)?.shortEdits || 0,
    sweeps:sweeps.get(item.path)?.support || 0,
    ordinary:0, recent:0, longer:0, separate:0, independent:0, smallSeparate:0, oneNeighbor:0, fewNeighbors:0
  }]));
  if (!pool.some(item=>item.count>=2 && evidence.get(item.path).shortEdits)) return;

  // Commit age follows the same topological order as the earlier passes.
  // Local density describes admitted neighbors, never an exact Git pair.
  // Both the ordinary and short-edit gates use the full change size.
  let total=0, small=0;
  for (const [age,{paths,touched}] of commits.entries()) {
    if (!paths.size) continue;
    const shared=paths.has(focus);
    if (shared) {
      total++;
      if (touched<=5) small++;
    }
    const recent=Math.exp(-age/70), longer=Math.exp(-age/330);
    for (const e of evidence.values()) {
      if (!paths.has(e.item.path)) continue;
      if (!shared) {
        e.separate+=recent;
        e.independent++;
        if (touched<=5) e.smallSeparate++;
        continue;
      }
      e.ordinary++;
      e.recent+=recent;
      e.longer+=longer;
      if (paths.size===2) e.oneNeighbor++;
      if (paths.size<=5) e.fewNeighbors++;
    }
  }
  const source=moduleName(focus), dir=folder(focus), words=new Set(fileWords(focus));
  const log=Math.log1p;
  for (const e of evidence.values()) {
    const {path}=e.item, peer=moduleName(path);
    const locality=Number(folder(path)===dir) + Number(!!source.scope && peer.scope===source.scope);
    const roles=Number(source.test!==peer.test) + Number(path===test);
    const names=Number(source.stem===peer.stem) + Number(fileWords(path).some(word=>words.has(word)));
    const naming=roles+names;
    // Count repeated support with diminishing returns. Names carry less
    // weight when moving an already selected path to first position.
    const history=2*(log(e.recent)+log(e.longer)+log(e.sweeps)) +
      log(e.separate)+log(e.oneNeighbor)+log(e.fewNeighbors);
    e.first=history+locality/2+naming;
    e.entry=history+locality+2*naming;
    if (adapt) scoreCompanion(e, locality, names, roles, (small/Math.max(1,total))**1.5);
  }
  const compact=e=>candidates.get(e.item.path)?.compact || 0;
  // Do not lift an indistinguishable co-edit on naming alone, or let
  // extra sweeps overturn a stronger history of small changes.
  const canChallenge=(e,prior)=>e.ordinary>=2 && e.shortEdits>0 && e.sweeps>=prior.sweeps &&
    (e.sweeps===prior.sweeps || compact(e)>=compact(prior)) &&
    (e.recent!==prior.recent || e.separate!==prior.separate || e.ordinary!==prior.ordinary);
  const [first,second,third,...others]=pool.slice(0,10).map(item=>evidence.get(item.path));
  let winner=first;
  for (const peer of third ? [second,third] : [second]) {
    if (canChallenge(peer,first) && peer.first>first.first+1 && peer.first>winner.first) winner=peer;
  }
  if (winner!==first) {
    const index=shortlist.indexOf(winner.item);
    shortlist[index]=first.item;
    shortlist[0]=winner.item;
    diagnostics.firstChoice={reason:'recent-support',ordinary:winner.ordinary,priorOrdinary:first.ordinary};
  }
  if (others.length) {
    const weaker=second.entry<=third.entry ? second : third;
    let best=weaker;
    if (weaker!==winner) for (const peer of others) {
      if (canChallenge(peer,weaker) && peer.entry>weaker.entry+2 && peer.entry>best.entry) best=peer;
    }
    if (best!==weaker) {
      const index=shortlist.indexOf(weaker.item);
      shortlist[index]=best.item;
      diagnostics.shortlistChange={position:index+1,ordinary:best.ordinary,shortEdits:best.shortEdits};
    }
  }
  if (adapt && total) refinePairs(shortlist,evidence,small,total,diagnostics);
}

// An active path can be useful on broad work. For a focus usually edited
// in small commits, discount peers that mostly change in unrelated batches.
// The blend uses raw sizes, including hidden paths, never the next edit.
function scoreCompanion(e, locality, names, roles, blend) {
  const log=Math.log1p;
  const active=log(e.separate);
  const dedicated=active+log(e.smallSeparate)-log(e.independent);
  const neighbors=log(e.fewNeighbors)+log(e.oneNeighbor)/2;
  const shared=log(e.recent)+log(e.longer)+log(e.sweeps)+locality/2;
  const broad=(neighbors+active+names+roles)/2+log(e.ordinary)/4;
  const small=neighbors+0.4*dedicated+names+1.5*roles;
  e.leadScore=shared+(1-blend)*broad+blend*small;
  e.slotScore=shared+0.75*(log(e.fewNeighbors)+names)+0.25*log(e.oneNeighbor)+
    0.4*active+0.2*dedicated+roles;
}

function refinePairs(shortlist, evidence, compact, total, diagnostics) {
  const listed=shortlist.map(item=>evidence.get(item.path));
  const [first]=listed;
  const canReplace=(peer, prior)=>peer.ordinary>=2 && peer.shortEdits>0 && peer.sweeps>=prior.sweeps &&
    (peer.recent!==prior.recent || peer.separate!==prior.separate || peer.ordinary!==prior.ordinary);
  let winner=first;
  for (const peer of listed.slice(1)) {
    if (canReplace(peer,first) && peer.leadScore>first.leadScore+0.5 &&
        peer.leadScore>winner.leadScore) winner=peer;
  }
  if (winner!==first) {
    const index=listed.indexOf(winner);
    shortlist[index]=first.item;
    shortlist[0]=winner.item;
    if (diagnostics.shortlistChange?.position===index+1) diagnostics.shortlistChange.position=1;
    diagnostics.firstChoice={reason:'pair-history',ordinary:winner.ordinary,priorOrdinary:first.ordinary,compact,total};
  }
  // Both leaders stay listed. A new path may take one lower slot only.
  if (listed.length!==3) return;
  const weak=listed.slice(1).filter(e=>e!==winner).sort((a,b)=>a.slotScore-b.slotScore)[0];
  let best=weak;
  for (const peer of evidence.values()) {
    if (!listed.includes(peer) && canReplace(peer,weak) && peer.slotScore>weak.slotScore+0.75 &&
        peer.slotScore>best.slotScore) best=peer;
  }
  if (best===weak) return;
  const position=listed.indexOf(weak)+1;
  shortlist[position-1]=best.item;
  if (diagnostics.shortlistChange?.position===position) delete diagnostics.shortlistChange;
  diagnostics.pairReplacement={position,ordinary:best.ordinary,shortEdits:best.shortEdits};
}

// Reproduce the archived V/W experiment only. Its aggressive recency
// weighting regressed on independent histories and is off by default.
function prioritizePairs(shortlist, focus, candidates, diagnostics) {
  if (shortlist.length < 2) return;
  const first=shortlist[0], words=new Set(fileWords(focus));
  const sharedWord=path=>candidates.get(path)?.smallest<=12 && fileWords(path).some(w=>words.has(w));
  for (const item of shortlist) {
    const recent=candidates.get(item.path)?.pairWeight || 0;
    item.weight*=1 + (sharedWord(item.path) ? 2 : 0) + 0.5*recent;
  }
  shortlist.sort((a,b)=>b.weight-a.weight);
  if (first===shortlist[0]) return;
  const {path}=shortlist[0];
  diagnostics.firstChoice={reason:'compact-pair',exactPairs:candidates.get(path).exactPairs || 0,
    sharedWord:sharedWord(path)};
}

// Compare the additional history covered by each lower slot, conditional
// on keeping both other suggestions. A frequently repeated group of three
// may otherwise occupy every slot even when a second pattern recurs.
function alternativeCompanion(selected, votes, candidates, focus, test, sweeps, commits, diagnostics) {
  if (selected.length!==3 || commits.length<70 || candidates.size<2) return;
  const source=moduleName(focus), words=new Set(fileWords(focus));
  const names=path=>fileWords(path).filter(word=>words.has(word)).length;
  const pool=new Map(selected.map(item=>[item.path,item]));
  for (const item of votes.slice(0,16)) if (!pool.has(item.path)) pool.set(item.path,item);

  // Consider a few cross-folder edits that missed the local vote cut.
  // Keep the search bounded even on a large sweep.
  const strong=[], related=[];
  function retain(list, item, limit) {
    if (list.length===limit && rank(item,list[limit-1])>=0) return;
    list.push(item);
    list.sort(rank);
    if (list.length>limit) list.pop();
  }
  for (const item of candidates.values()) {
    if (pool.has(item.path) || item.smallest>24) continue;
    retain(strong,item,4);
    if (names(item.path) || moduleName(item.path).stem===source.stem) retain(related,item,3);
  }
  for (const {path,count} of [...strong,...related]) {
    pool.set(path,{path,count,kind:'alternative-pair'});
  }
  if (pool.size===3) return;
  const evidence=new Map();
  for (const [path,item] of pool) {
    if (path===selected[0].path) continue;
    const slot=()=>({distinct:0,short:0,recent:0});
    evidence.set(path,{item,sweeps:sweeps.get(path)?.support||0,ordinary:0,recent:0,longer:0,
      separate:0,few:0,slots:[slot(),slot()]});
  }
  const [lead,second,third]=selected;
  for (const [age,{paths,touched}] of commits.entries()) {
    if (!paths.size) continue;
    const shared=paths.has(focus), recent=Math.exp(-age/70), longer=Math.exp(-age/330);
    const covered=paths.has(lead.path);
    for (const e of evidence.values()) {
      if (!paths.has(e.item.path)) continue;
      if (!shared) { e.separate+=recent; continue; }
      e.ordinary++;
      e.recent+=recent;
      e.longer+=longer;
      if (paths.size<=5) e.few++;
      if (covered) continue;
      for (let i=0;i<2;i++) {
        if (paths.has(i===0?third.path:second.path)) continue;
        const slot=e.slots[i];
        slot.distinct++;
        slot.recent+=longer;
        if (touched<=12) slot.short++;
      }
    }
  }
  const dir=focus.split('/').slice(0,-1), log=Math.log1p;
  for (const [path,e] of evidence) {
    const peer=moduleName(path), other=path.split('/').slice(0,-1);
    let common=0;
    while (common<Math.min(dir.length,other.length) && dir[common]===other[common]) common++;
    const distance=dir.length+other.length-2*common;
    const overlap=names(path);
    const stem=source.stem===peer.stem;
    const nested=source.stem.length>=4 && peer.stem.length>=4 &&
      (source.stem.includes(peer.stem) || peer.stem.includes(source.stem));
    const affinity=Number(stem)+Number(nested)+Number(overlap>0)+overlap/2+
      Number(source.test!==peer.test)+Number(path===test)+Number(!!source.scope && source.scope===peer.scope)/2;
    e.score=log(e.recent)+log(e.longer)+log(e.separate)+log(e.sweeps)+log(e.few)+affinity-log(distance)/2;
    e.eligible=candidates.get(path)?.shortEdits &&
      (e.ordinary>=2 || e.item.kind!=='alternative-pair' || overlap || stem || e.separate>0);
  }
  const score=(e,i)=>e.score+log(e.slots[i].recent)+log(e.slots[i].short)/2;
  let margin=0.75, replacement;
  // Prefer preserving position two on a tie. Never promote an outside
  // candidate to first place or let names alone separate identical histories.
  for (const i of [1,0]) {
    const prior=evidence.get(selected[i+1].path);
    for (const e of evidence.values()) {
      if (!e.eligible || e.sweeps<prior.sweeps || selected.includes(e.item)) continue;
      if (e.ordinary===prior.ordinary && e.recent===prior.recent && e.separate===prior.separate) continue;
      const gain=score(e,i)-score(prior,i);
      if (gain>margin) { margin=gain; replacement={e,prior,i}; }
    }
  }
  if (!replacement) return;
  const {e,prior,i}=replacement, {weight,...item}=e.item;
  selected[i+1]=item;
  for (const key of ['shortlistChange','pairReplacement']) {
    if (diagnostics[key]?.position===i+2) delete diagnostics[key];
  }
  diagnostics.alternative={position:i+2,ordinary:e.ordinary,
    distinct:e.slots[i].distinct,priorDistinct:prior.slots[i].distinct};
}

// A file can become active after the last edit to the focus. Look for
// independent, small edits in its neighborhood outside the old shortlist.
// The caller has already enforced the path policy and raw Git size limits.
function activeContext(selected, input, candidates, sweeps, focus, test, diagnostics) {
  const {commits}=input;
  if (selected.length!==3 || commits.length<70 || input.records.length>50000) return;
  const dir=folder(focus), source=moduleName(focus), words=new Set(fileWords(focus));
  const [lead,second,third]=selected.map(s=>s.path);
  const items=new Map();
  function record(path) {
    let v=items.get(path);
    if (!v) {
      v={path,short:0,recent:0,activity:0,ordinary:0,joint:0,other:0,
        independent:0,linked:0,local:0,freeRecent:0,free:0,withoutThird:0,withoutSecond:0};
      items.set(path,v);
    }
    return v;
  }
  selected.forEach(s=>record(s.path));
  // One pass over the already admitted history. Never use a hidden path
  // as the other half of a co-edit, even when it contributes to touched.
  for (const [age,{paths,touched}] of commits.entries()) {
    if (!paths.size) continue;
    const shared=paths.has(focus), covered=paths.has(lead);
    const left=paths.has(second), right=paths.has(third);
    const independent=!covered && !left && !right;
    const recent=Math.exp(-age/90), activity=Math.exp(-age/400);
    const nearby=dir && touched<=12 && !shared && [...paths].some(p=>folder(p)===dir);
    for (const path of paths) {
      if (path===focus) continue;
      const v=record(path);
      v.recent+=recent;
      v.activity+=activity;
      if (touched<=12) v.short++;
      if (shared) {
        v.ordinary++;
        v.joint+=activity;
        if (!covered && !left) v.withoutThird+=activity;
        if (!covered && !right) v.withoutSecond+=activity;
      } else if (touched<=12 && paths.size>=2) {
        v.other++;
        if (nearby) v.local++;
        if (independent) {
          v.independent++;
          v.freeRecent+=recent;
          v.free+=activity;
        } else v.linked++;
      }
    }
  }
  const log=Math.log1p, root=focus.split('/').slice(0,-1);
  function score(v) {
    const p=v.path, peer=moduleName(p), dirs=p.split('/').slice(0,-1);
    let common=0;
    while (common<root.length && common<dirs.length && root[common]===dirs[common]) common++;
    const distance=root.length+dirs.length-2*common;
    const stem=source.stem, nested=stem.length>=4 && peer.stem.length>=4 &&
      (stem.includes(peer.stem) || peer.stem.includes(stem));
    const affinity=1.5*Number(p===test)+0.5*(fileWords(p).filter(w=>words.has(w)).length+Number(nested))+
      0.25*(Number(!!source.scope && peer.scope===source.scope)+Number(source.test!==peer.test)+
        Number(stem===peer.stem)+Number(extension(p)===extension(focus)));
    const direct=candidates.get(p);
    const evidence=Number(!!direct)+Number(v.linked>0)+Number(v.local>0)+
      0.5*(Number(!!direct?.shortEdits)+Number(!!direct?.compact));
    // Discount routine activity. A burst outside the listed group and
    // earlier direct support both matter more than raw edit volume.
    const activity=log(v.recent)+log(v.activity)+log(v.short)-log(v.other)+log(v.freeRecent)-log(v.free);
    return affinity+0.5*(evidence+activity+log(v.ordinary)+log(v.joint)-log(distance));
  }
  const used=new Set([lead,second,third]);
  const incumbents=[items.get(third),items.get(second)];
  const prior=incumbents.map(score);
  let margin=1, winner;
  for (const v of items.values()) {
    if (used.has(v.path) || v.other<2 || !v.independent || v.freeRecent<0.2) continue;
    const direct=candidates.get(v.path);
    // 1.19 already compares direct partners with short co-edits.
    if (direct?.shortEdits || !(v.ordinary || v.linked || v.local)) continue;
    const strength=score(v);
    for (const [i,key] of ['withoutThird','withoutSecond'].entries()) {
      const current=incumbents[i];
      if ((sweeps.get(v.path)?.support||0)<(sweeps.get(current.path)?.support||0)) continue;
      const gain=strength+log(v[key])-prior[i]-log(current[key]);
      if (gain>margin || (gain===margin && winner &&
          (i<winner.i || (i===winner.i && compare(v.path,winner.v.path)<0)))) {
        winner={v,i};
        margin=gain;
      }
    }
  }
  if (!winner) return;
  const {v,i}=winner, position=3-i;
  selected[position-1]={path:v.path,kind:'active-context',count:candidates.get(v.path)?.count||0,support:v.other};
  for (const key of ['shortlistChange','pairReplacement','alternative']) {
    if (diagnostics[key]?.position===position) delete diagnostics[key];
  }
  diagnostics.activeContext={position,independent:v.independent,linked:v.linked,local:v.local};
}

// Require distinct evidence. Changes of 97–200 paths can appear in both
// maps, so membership alone would double count a single sweep.
function appendSweepPairs(selected, candidates, sweeps, totals) {
  if (selected.length===3 || !sweeps.size) return;
  const peers=[];
  for (const [path,{support}] of sweeps) {
    const candidate=candidates.get(path);
    if (!candidate || candidate.smallest>96 || selected.some(s=>s.path===path)) continue;
    peers.push({kind:'sweep-pair',path,count:candidate.count,support,weight:totals.get(path)});
  }
  for (const {weight,...item} of peers.sort(rank).slice(0,3-selected.length)) selected.push(item);
}

// A single sweep needs independent activity. Totals only include
// ordinary edits (up to 96 paths), so a sweep cannot support itself.
function appendSweepWords(selected, focus, candidates, sweeps, totals) {
  if (selected.length===3 || !sweeps.size) return;
  const words=new Set(fileWords(focus));
  if (!words.size) return;
  const peers=[];
  for (const [path,{support}] of sweeps) {
    const weight=totals.get(path)||0;
    if ((!weight && support<2) || selected.some(s=>s.path===path)) continue;
    if (!fileWords(path).some(w=>words.has(w))) continue;
    peers.push({path,kind:'sweep-word',count:candidates.get(path)?.count||0,support,weight});
  }
  peers.sort((a,b)=>b.weight-a.weight || b.support-a.support || compare(a.path,b.path));
  for (const {weight,...item} of peers.slice(0,3-selected.length)) selected.push(item);
}

// Never displace a prior suggestion. Count independent edits only for
// admitted names. An edit shared with the focus cannot corroborate itself.
function appendActivePeers(selected, focus, candidates, {commits,totals}, sweeps) {
  if (selected.length===3) return;
  const words=new Set(fileWords(focus)), scope=moduleName(focus).scope;
  const used=new Set(selected.map(item=>item.path));
  const shared=path=>words.size && fileWords(path).some(word=>words.has(word));
  const activity=new Map();
  for (const {paths,touched} of commits) {
    if (touched>12 || paths.has(focus)) continue;
    for (const path of paths) {
      if (!used.has(path)) activity.set(path,(activity.get(path)||0)+1);
    }
  }
  const add=items=>{
    for (const {weight,...item} of items.sort(rank).slice(0,3-selected.length)) selected.push(item);
  };
  const direct=[];
  for (const {path,count,smallest,weight} of candidates.values()) {
    if (count!==1 || smallest>96 || used.has(path)) continue;
    const support=activity.get(path)||0;
    if (support>=2) direct.push({kind:'active-pair',path,count,support,weight});
    else if (shared(path)) direct.push({kind:'word-pair',path,count,weight});
  }
  add(direct);
  if (selected.length===3) return;
  const related=[];
  for (const [path,support] of activity) {
    if (support<2 || candidates.has(path) || moduleName(path).scope!==scope || !shared(path)) continue;
    related.push({kind:'active-name',path,count:0,support,weight:totals.get(path)});
  }
  add(related);
  if (!sweeps || selected.length===3) return;
  // A true two-path commit can connect a recurring peer to one other
  // admitted file. Freeze anchors so the new leads cannot form a chain.
  const anchors=new Set(selected.filter(item=>item.kind==='recurring').map(item=>item.path));
  const links=new Map();
  if (anchors.size) for (const {paths,exactPair} of commits) {
    if (!exactPair || paths.size!==2 || paths.has(focus)) continue;
    const [a,b]=paths;
    if (anchors.has(a)===anchors.has(b)) continue;
    const [via,path]=anchors.has(a)?[a,b]:[b,a];
    if (candidates.has(path) || selected.some(s=>s.path===path)) continue;
    const link=links.get(path) || {kind:'pair-link',path,via,count:0,support:0,weight:0};
    if (link.via!==via) continue;
    link.support++;
    link.weight=link.support;
    links.set(path,link);
  }
  add([...links.values()]);
  if (selected.length===3 || !sweeps.size) return;
  const broad=[];
  for (const [path,support] of activity) {
    if (support<2 || !sweeps.has(path) || selected.some(s=>s.path===path) ||
        moduleName(path).scope!==scope) continue;
    broad.push({kind:'sweep-active',path,count:candidates.get(path)?.count||0,
      support,weight:totals.get(path)});
  }
  add(broad);
}

// Revisit empty slots after all previous rules. Only ordinary commits
// without the focus count, so a sweep cannot corroborate its own link.
function appendOrdinaryPeers(selected, focus, candidates, commits) {
  if (selected.length===3) return;
  const activity=new Map(), skip=new Set(selected.map(item=>item.path));
  const words=new Set(fileWords(focus)), scope=moduleName(focus).scope;
  for (const [age,{paths,touched}] of commits.entries()) {
    if (!paths.size || touched>96 || paths.has(focus)) continue;
    const weight=Math.exp(-age/260)/Math.sqrt(touched);
    for (const path of paths) {
      if (skip.has(path)) continue;
      let item=activity.get(path);
      if (!item) {
        if (activity.size>=50000) continue;
        const candidate=candidates.get(path);
        if (candidate) {
          if (candidate.count!==1 || candidate.smallest>96) continue;
        } else if (!words.size || !fileWords(path).some(word=>words.has(word)) ||
                   moduleName(path).scope!==scope) {
          // A path's name and scope stay fixed throughout this query.
          if (skip.size<50000) skip.add(path);
          continue;
        }
        item={path,kind:candidate?'active-pair':'active-name',count:candidate?1:0,support:0,weight:0};
        activity.set(path,item);
      }
      item.support++;
      item.weight+=weight;
    }
  }
  const peers=[...activity.values()].filter(item=>item.support>=2+item.count);
  for (const {weight,...item} of peers.sort(rank).slice(0,3-selected.length)) selected.push(item);
}

// Crossing packages needs stronger corroboration than a within-package lead.
// Reuse the bounded sweep map and never let a shared edit count twice.
function appendCrossSweeps(selected, focus, candidates, sweeps, commits) {
  if (selected.length===3 || !sweeps.size) return;
  const scope=moduleName(focus).scope;
  const used=new Set(selected.map(item=>item.path));
  const active=new Map();
  for (const [age,{paths,touched}] of commits.entries()) {
    if (touched>12 || !paths.size || paths.has(focus)) continue;
    const weight=Math.exp(-age/260)/Math.sqrt(touched);
    for (const path of paths) {
      const shared=sweeps.get(path);
      if (!shared || used.has(path)) continue;
      const item=active.get(path) || {kind:'cross-sweep',path,count:candidates.get(path)?.count||0,
        support:0,sweeps:shared.support,weight:0};
      item.support++;
      item.weight+=weight;
      active.set(path,item);
    }
  }
  const peers=[...active.values()].filter(item=>item.support>=(item.sweeps>=2?2:3) &&
    moduleName(item.path).scope!==scope);
  for (const {weight,...item} of peers.sort(rank).slice(0,3-selected.length)) selected.push(item);
}

// Keep co-edit evidence and tentative review suggestions separate. Unlike a
// two-hop graph this pass needs no pair index over the whole repository.
export function reviewChanges(input, minor, diagnostics, forecast) {
  const enhanced = minor>=7, focused = minor>=8;
  const sweeps = minor>=10 ? new Map() : null;
  const {commits, records, seeds, pairs, leads} = input;
  const [focus] = seeds;
  const dir = folder(focus), scope = moduleName(focus).scope;
  const test = companion(focus,records) || modulePair(focus,records);
  const neighbors = pairs.get(focus);
  const candidates = new Map();
  let present = false, compactEdits = 0;
  for (const [age,commit] of commits.entries()) {
    const paths = commit.wide || commit.paths;
    if (!paths.has(focus)) continue;
    present = true;
    if (commit.touched<=5) compactEdits++;
    if (paths.size < 2) continue;
    // Mix short-term activity with long-lived relationships. Sublinear size
    // cost avoids suppressing repeated work spanning several layers.
    const activity = 0.08 + 0.60 * Math.exp(-age/190) + 0.32 * Math.exp(-age/1600);
    const strength = activity / (commit.touched-1)**0.65;
    for (const path of paths) {
      if (path === focus || (!candidates.has(path) && candidates.size >= 50000)) continue;
      const item = candidates.get(path) || {path,count:0,weight:0,smallest:Infinity};
      if ((minor>=16 || forecast==='v112rc1') && commit.exactPair) {
        if (forecast==='v112rc1') item.pairWeight=(item.pairWeight||0)+Math.exp(-age/260);
        item.exactPairs=(item.exactPairs||0)+1;
      }
      if (minor>=15 && commit.touched<=12) item.shortEdits=(item.shortEdits||0)+1;
      if (minor>=14 && commit.touched<=5) item.compact=(item.compact||0)+1;
      if (minor>=13) {
        // Count size before filtering, but never let a hidden third
        // path supply the evidence for a group of admitted files.
        if (commit.touched<3 || commit.touched>5) item.otherSize=true;
        if (paths.size>=3 && commit.touched<=12) {
          item.groupEdit=true;
          if (commit.touched<=5) item.groupEdits=(item.groupEdits||0)+1;
        }
      }
      item.weight += strength;
      item.count++;
      item.smallest = Math.min(item.smallest,commit.touched);
      candidates.set(path,item);
    }
  }
  // One short change is insufficient to distinguish an active companion
  // from a popular file that only shared a repository-wide sweep.
  const activity = focused && compactEdits>=2 ? recentActivity(commits,candidates) : null;
  const batch = enhanced ? batchPeers(commits,focus,dir,focused && scope,sweeps) : new Map();
  const context = present || (enhanced && dir) ? folderHistory(commits,focus,dir) : new Map();
  const votes = [];
  for (const {path,count,weight,smallest} of candidates.values()) {
    const same = dir && folder(path) === dir;
    const local = scope && moduleName(path).scope === scope;
    const prior = present ? context.get(path) : undefined;
    let kind = (neighbors?.get(path)?.count||0) >= 2 ? 'recurring' : 'broad-pair';
    if (count === 1) {
      if (path === test) continue;
      if (same && smallest <= 8) kind='local-pair';
      else if (smallest <= 24 && prior?.count >= 2) kind='context-pair';
      else if (enhanced && smallest <= 96 && dir && same && prior?.count >= 1) kind='context-pair';
      else if (focused && smallest<=5 && dir && prior?.count) kind='context-pair';
      else if (focused && smallest<=5 && basename(path)===basename(focus) &&
        !generic.test(moduleName(focus).stem)) kind='role-pair';
      else continue;
    }
    const factor = (same?1.26:1) * (local?1.15:1) * (test===path?2.2:1);
    const boost = 1 + Math.min(0.65,0.16*Math.log1p(prior?.weight || 0));
    const tieBreak = enhanced ? roleFactor(focus,path,smallest) : 1;
    // A compact, recent joint edit contributes more than an old sweep.
    // Dampen both factors to keep long-running pairs competitive.
    const adjust = activity
      ? Math.sqrt((weight/count)**0.25 * Math.min(2,(1+(activity.get(path)||0))**0.38))
      : 1;
    votes.push({path,kind,count,weight:weight*factor*boost*tieBreak*adjust*(count===1?0.31:1),
      ...(kind==='context-pair'?{support:prior.count}:{})});
  }
  if (test && (candidates.get(test)?.count||0)<2) {
    const paired = /\/(?:index|test|index\.spec|index\.test)\.[cm]?[jt]sx?$/.test(focus) &&
      /\/(?:index|test|index\.spec|index\.test)\.[cm]?[jt]sx?$/.test(test);
    votes.push({path:test,kind:paired?'module-test':'test-name',
      count:candidates.get(test)?.count||0,weight:candidates.has(test)?1.05:0.31});
  }
  const shortlist = votes.sort(rank).slice(0,3);
  if (minor>=9) prioritize(shortlist,focus,test,diagnostics,sweeps);
  if (forecast==='v112rc1') prioritizePairs(shortlist,focus,candidates,diagnostics);
  else if (minor>=12) prioritizeWords(shortlist,focus,candidates,diagnostics);
  if (minor>=13) prioritizeGroups(shortlist,candidates,diagnostics);
  if (minor>=14) prioritizeSweeps(shortlist,candidates,sweeps,diagnostics);
  if (minor>=15) prioritizeShortWords(shortlist,focus,candidates,sweeps,diagnostics);
  if (minor>=16) prioritizeCompanions(shortlist,focus,candidates,sweeps,commits,diagnostics);
  if (minor>=17) reviewCompanions(shortlist,votes,focus,test,candidates,sweeps,commits,diagnostics,minor>=18);
  const selected = shortlist.map(({weight,...item})=>item);
  const append = item => {
    if (selected.length<3 && !selected.some(s=>s.path===item.path)) selected.push(item);
  };
  if (selected.length<3) {
    for (const lead of leads) append(lead);
    for (const item of predict(input)) append(item);
  }
  if (selected.length<3 && batch.size) {
    const peers=[];
    for (const {path,support,bulk,kind} of batch.values()) {
      if (kind==='batch-peer' && bulk<2) continue;
      const count = candidates.get(path)?.count || 0;
      const reason=bulk>=2 ? 'batch-peer' : kind;
      const weight = support*(reason==='batch-peer'?2:1)*roleFactor(focus,path,0);
      peers.push({path,count,kind:reason,support:reason==='batch-peer'?bulk:support,weight});
    }
    for (const {weight,...item} of peers.sort(rank)) {
      append(item);
      if (selected.length===3) break;
    }
  }
  if (selected.length<3 && context.size) {
    const extra=[];
    for (const [path,{count,weight}] of context) {
      if (count < (present ? 2 : 3) || candidates.has(path)) continue;
      if (!present) {
        const inPackage = focused && scope && moduleName(path).scope===scope;
        if (weight<0.5 || (folder(path)!==dir && !inPackage)) continue;
      }
      extra.push({path,weight:weight*(folder(path)===dir?1.35:1),count});
    }
    for (const {path,count} of extra.sort(rank)) {
      append({kind:present?'folder-history':'folder-prior',path,count:0,support:count});
      if (selected.length===3) break;
    }
  }
  // Last resort for an isolated file. Require repeated, independent
  // activity in a small folder, not merely a matching extension.
  if (enhanced && selected.length<3 && dir) {
    const siblings = new Map();
    const ext = /\.[^./]+$/.exec(focus)?.[0];
    if (ext) for (const {path} of records) {
      if (path === focus || !path.endsWith(ext) || folder(path)!==dir) continue;
      siblings.set(path,{path,weight:0,count:0});
      if (siblings.size>12) break;
    }
    if (siblings.size && siblings.size<=12) {
      for (const [age,{paths,touched}] of commits.entries()) {
        if (touched>12 || paths.has(focus)) continue;
        for (const path of paths) {
          const item=siblings.get(path);
          if (!item) continue;
          item.count++;
          item.weight+=Math.exp(-age/600)/Math.sqrt(touched);
        }
      }
      for (const {path,count,weight} of [...siblings.values()].sort(rank)) {
        if (count < (present ? 2 : 3) || weight < 0.4 || candidates.has(path)) continue;
        append({kind:'active-sibling',path,count:0,support:count});
        if (selected.length===3) break;
      }
    }
  }
  if (sweeps) appendSweepSiblings(selected,focus,dir,sweeps,input.totals,candidates);
  if (minor>=11) appendActivePeers(selected,focus,candidates,input,forecast==='v111rc1' ? null : sweeps);
  if (minor>=12) appendSweepPairs(selected,candidates,sweeps,input.totals);
  // One group edit inside a named package can fill a vacancy, never
  // displace an existing suggestion or create recurring evidence.
  if (minor>=13 && scope && selected.length<3) {
    const peers=[];
    for (const item of candidates.values()) {
      if (item.count===1 && item.groupEdit && moduleName(item.path).scope===scope) peers.push(item);
    }
    for (const {path,count} of peers.sort(rank)) {
      append({kind:'package-edit',path,count});
      if (selected.length===3) break;
    }
  }
  if (minor>=14) appendSweepWords(selected,focus,candidates,sweeps,input.totals);
  if (minor>=15) appendOrdinaryPeers(selected,focus,candidates,commits);
  if (minor>=16) appendCrossSweeps(selected,focus,candidates,sweeps,commits);
  if (minor>=19) alternativeCompanion(selected,votes,candidates,focus,test,sweeps,commits,diagnostics);
  if (minor>=20) activeContext(selected,input,candidates,sweeps,focus,test,diagnostics);
  return selected;
}
