// Look up edges only in the already filtered scan. Never resolve a path on disk.
import { createAliasResolver, isScript, requests, resolveRequest } from './aliases.mjs';
import { languageEdges } from './languages.mjs';

export { requests };
export function resolveTarget(index, parent, spec) {
  const name = resolveRequest(index,parent,spec);
  if (name) return index.get(name);
}

function* imports(records, index) {
  const alias = createAliasResolver(records);
  for (const file of records) {
    if (!isScript(file.path)) continue;
    let count = 0;
    for (const { spec, line } of requests(file.text)) {
      if (++count > 512) { yield {truncated:true}; break; }
      const target = resolveRequest(index,file.path,spec,alias);
      if (target) yield {from:file.path, to:target, line};
    }
  }
  yield* languageEdges(records,alias);
  if (alias.truncated) yield {truncated:true};
}

// Breadth first from all seeds. Keep the two directions separate so A -> B
// <- C never makes C a consumer of A just because both import a shared module.
export function linkNeighbors(records, seeds, depth, extra = []) {
  if (!seeds.size) return false;
  const index = new Map(records.map(f=>[f.path,f]));
  const consumers = new Map(), dependencies = new Map();
  let partial = false, size = 0;
  function add(map, path, next, edge) {
    if (!map.has(path)) map.set(path,new Map());
    if (!map.get(path).has(next)) map.get(path).set(next,edge);
  }
  // Prefer a concrete import to a name-based call hypothesis for the same pair.
  for (const edges of [imports(records, index),extra]) {
    for (const edge of edges) {
      if (edge.truncated) { partial = true; continue; }
      const {from,to} = edge;
      if (from === to || !index.has(from) || !index.has(to)) continue;
      if (++size > 65536) { partial = true; break; }
      add(consumers,to,from,edge);
      add(dependencies,from,to,edge);
    }
  }
  const starts = [...seeds].sort();
  for (const [direction, adjacency] of [['consumers',consumers],['dependencies',dependencies]]) {
    const incoming = direction === 'consumers';
    const queue = starts.map(path=>[path]);
    const visited = new Set(starts);
    for (const trace of queue) {
      if (trace.length > depth) break;
      const parent = trace.at(-1), edges = adjacency.get(parent);
      if (!edges) continue;
      for (const path of [...edges.keys()].sort()) {
        if (visited.has(path)) continue;
        visited.add(path);
        const chain = trace.concat(path);
        queue.push(chain);
        const file = index.get(path);
        if (file.trace && file.trace.length <= chain.length) continue;
        const {line,call,definition} = edges.get(path);
        const label = call ? (incoming ? 'possible call to ' : 'possible caller ')
          : incoming ? 'imports ' : 'imported by ';
        file.linked = true;
        file.trace = chain;
        file.direction = direction;
        file.line = incoming ? line : definition;
        file.reasons = [label + parent];
        // Real edits score 2 or more. Indirect tests precede ordinary modules.
        file.score = (incoming ? (file.test ? 1.8 : 1.4) : 1.2) - 0.045*(trace.length-1) - (call ? 0.08 : 0);
      }
    }
  }
  return partial;
}
