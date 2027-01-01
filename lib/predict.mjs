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
function batchPeers(commits, focus, dir, scope) {
  const support = new Map(), name=basename(focus);
  if (!dir) return support;
  const suffix = dir.slice(0,-1).split('/').pop()+'/'+name;
  for (const {batch,wide,paths,touched} of commits) {
    const group = batch || wide || paths;
    if (touched <= 8 || !group.has(focus)) continue;
    const local=[], parallel=[], mirrors=[], peers=[];
    for (const path of group) {
      if (path === focus) continue;
      if (scope && touched>96 && peers.length<5 && path.startsWith(scope)) peers.push(path);
      if (folder(path) === dir && local.length < 9) local.push(path);
      if (basename(path) !== name) continue;
      if (parallel.length < 33) parallel.push(path);
      if (path.endsWith('/'+suffix) && mirrors.length<129) mirrors.push(path);
    }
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

// A distinctive module can appear under different naming conventions.
// Limit this comparison to the admitted 1.8 shortlist. A name alone
// cannot introduce a path or promote a test that already has a bonus.
function prioritize(shortlist, focus, test, diagnostics) {
  if (shortlist.length < 2) return;
  const normalize = path => moduleName(path).stem.replace(/[-_.]/g,'');
  const name = normalize(focus);
  if (!name || generic.test(name)) return;
  const first = shortlist[0];
  const score = item => item.count && item.path !== test && normalize(item.path) === name
    ? item.weight * 2 : item.weight;
  shortlist.sort((a,b) => score(b) - score(a));
  if (first !== shortlist[0]) {
    diagnostics.firstChoice = {reason:'module-name',jointEdits:shortlist[0].count};
  }
}

// Keep co-edit evidence and tentative review suggestions separate. Unlike a
// two-hop graph this pass needs no pair index over the whole repository.
export function reviewChanges(input, enhanced = false, focused = false, firstChoiceDiagnostics) {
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
      const item = candidates.get(path) || {path,count:0,weight:0,smallest:Infinity,first:age,short:0,two:0}; if(commit.touched<=5)item.short++;if(commit.touched==2)item.two++;
      item.weight += strength;
      item.count++;
      item.smallest = Math.min(item.smallest,commit.touched);
      candidates.set(path,item);
    }
  }
  // One short change is insufficient to distinguish an active companion
  // from a popular file that only shared a repository-wide sweep.
  const activity = focused && compactEdits>=2 ? recentActivity(commits,candidates) : null;
  const batch = enhanced ? batchPeers(commits,focus,dir,focused && scope) : new Map();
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
  if (firstChoiceDiagnostics) prioritize(shortlist,focus,test,firstChoiceDiagnostics);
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
  globalThis.ranking={};
  const all=new Map();
  for(const [age,c] of commits.entries()){
    if(c.touched<=96)continue;
    const paths=c.batch||c.wide;
    if(!paths?.has(focus))continue;
    for(const path of paths){
      if(path===focus)continue;
      let a=all.get(path)||{n:0,first:age};
      a.n++;all.set(path,a);
    }
  }
  const scores=new Map();
  const top=shortlist.map(x=>x.path);
  for(const x of shortlist){
    const c=candidates.get(x.path)||{count:0,first:30000,short:0,two:0}
    const a=all.get(x.path)?.n||0;
    const touches=input.totals.get(x.path)||0;
    const p=moduleName(x.path);
    const same=dir&&folder(x.path)===dir;
    const ext=x.path.split('.').pop()===focus.split('.').pop();
    const prefix=path=>moduleName(path).stem.split(/[-._]/)[0];
    const alike=prefix(focus)===prefix(x.path)&&prefix(focus).length>=4;
    const ratio=c.count/(1+touches);
    const age=c.first;
    const recent=Math.exp(-age/80), mid=Math.exp(-age/350)
    const w=x.weight*(x.path!==test&&p.stem.replace(/[-_.]/g,'')===moduleName(focus).stem.replace(/[-_.]/g,'')&&!generic.test(p.stem.replace(/[-_.]/g,''))?2:1);
    const factors={
       sweep:1+a, rareSweep:compactEdits<2?1+a:1, history:1+Math.sqrt(a), hot:1+Math.sqrt(touches), local:same?1.7:1, remote:same?1:1.5,
       ext:ext?1.6:1, ancestor:alike?2:1,
       tiny:1+Math.sqrt(c.two), compact:1+Math.sqrt(c.short), mass:compactEdits<2?Math.sqrt(1+c.count):1,
       verified: (c.count>0&&compactEdits<2)?2:1, burst:compactEdits<2?1+recent*1.6:1,
       prior:1+ratio, stable:1+Math.sqrt(c.count), cooler:1/Math.pow(1+touches,.25), volume:Math.pow(1+touches,.25),
       recent:1+recent*1.6, recent2:1+mid, relative:compactEdits>=2?1+mid:1,
       size:1/(1+Math.log2(Math.min(200,c.smallest||200))*.3), co: c.short>=2?1.35:1, role:same&&ext?1.4:1,
       low:compactEdits<2?1+Math.sqrt(touches):1, active:compactEdits>=2?Math.pow(1+touches,.25):1,
       shared:a>=2?1.5:1,sameBroad:(same&&a)?2:1,sweepOnly:(a&&compactEdits<2)?2:1,
       fresh:a?1+Math.exp(-all.get(x.path).first/320):1
    };
    for(const [name,v] of Object.entries(factors)){let row=scores.get(name)||new Map();row.set(x.path,w*v);scores.set(name,row)}
  }
  const base=selected.map(x=>x.path);
  for (const [mode,ws] of scores)globalThis.ranking[mode]=[...top].sort((a,b)=>ws.get(b)-ws.get(a)).concat(base.slice(top.length))
  const outside=[...all].filter(([p])=>!base.includes(p))
  for (const mode of ['any','same','two','twin','same2','close','all2','active','sibling','short','double','single','all','local']){
    const list=[...base];
    const q=[];
    const near=outside.filter(([p])=>folder(p)===dir)
    const item=(p,w)=>q.push({path:p,weight:w,count:0})
    for(const [p,a] of outside){
      let same=dir&&folder(p)===dir, ext=p.split('.').pop()===focus.split('.').pop();
      if(({any:1,same,two:a.n>=2,twin:same&&a.n>=2,same2:same&&near.length<=24,close:same&&ext&&near.length<=48,all2:a.n>=2&&outside.length<=64,active:input.totals.has(p),sibling:same&&input.totals.has(p)})[mode])
        item(p,a.n*(same?2:1)*(ext?1.25:1)+0.5*Math.exp(-a.first/300))
    }
    for (const [p,c] of candidates)if(!base.includes(p)&&({short:c.smallest<=5,double:c.smallest<=2,single:c.smallest<=5&&input.totals.get(p)>1,all:true,local:folder(p)===dir&&dir})[mode])item(p,c.weight)
    globalThis.ranking['fill_'+mode]=list.concat(q.sort(rank).map(x=>x.path)).slice(0,3)
  }
  return selected;
}
