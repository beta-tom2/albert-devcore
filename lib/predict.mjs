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
  const links = new Map(direct.slice(0,6).map(item=>[item.path, new Map()]));
  const result = new Map();
  if (!links.size || direct.length >= 3) return result;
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
  for (const {path:via,weight} of direct) {
    for (const [path,mass] of links.get(via)) {
      if (mass < 1.5) continue;
      const strength = weight * mass / Math.sqrt(totals.get(via)*totals.get(path));
      if ((result.get(path)?.weight ?? 0) < strength) result.set(path,{path,via,weight:strength});
    }
  }
  return result;
}

export function predict({pairs, totals, commits, records, seeds, leads}) {
  const [focus] = seeds;
  const neighbors = pairs.get(focus) ?? new Map();
  const test = companion(focus, records);
  const items = [];
  for (const [path,{count,mass}] of neighbors) {
    if (count < 2) continue;
    // Keep some credit for broad edits. Discount highly active files gently
    // so ubiquitous files cannot dominate just by appearing in many changes.
    const weight = (mass + 0.18 * count) / (1 + totals.get(path)) ** 0.22;
    items.push({path, count, weight:weight*(path === test ? 1.65 : 1), kind:'recurring'});
  }
  items.sort(rank);
  const choices = new Map(items.slice(0,3).map(item=>[item.path,item]));
  if (test && !choices.has(test) && (neighbors.get(test)?.count ?? 0) < 2) {
    choices.set(test,{path:test,count:neighbors.get(test)?.count ?? 0,weight:0.68,kind:'test-name'});
  }
  for (const item of bridges(focus,commits,items,totals).values()) {
    if (!choices.has(item.path)) choices.set(item.path,{...item,weight:Math.min(0.35,item.weight),
      count:neighbors.get(item.path)?.count ?? 0,kind:'shared-neighbor'});
  }
  const selected = [...choices.values()].sort(rank).slice(0,3).map(({weight,...item})=>item);
  for (const lead of leads) {
    if (selected.length >= 3) break;
    if (!choices.has(lead.path)) selected.push(lead);
  }
  return selected;
}
