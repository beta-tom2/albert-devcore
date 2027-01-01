// Look up edges only in the already filtered scan. Never resolve a path on disk.
import { posix } from 'node:path';
import { createAliasResolver } from './aliases.mjs';
import { languageEdges } from './languages.mjs';

const suffixes = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.mts', '.cjs', '.cts'];
const substitutions = new Map([
  ['.js',['.ts','.tsx']], ['.jsx',['.tsx']], ['.mjs',['.mts']], ['.cjs',['.cts']]
]);

export function resolveTarget(index, parent, spec) {
  if (!/^\.\.?(?:\/|$)/.test(spec) || /[?#:\\]/.test(spec) || spec.length > 1024) return;
  const path = posix.join(posix.dirname(parent), spec).replace(/\/$/, '');
  if (path === '..' || path.startsWith('../')) return;
  if (index.has(path)) return index.get(path);
  const ext = posix.extname(path);
  const candidates = /(?:^|\/)\.{1,2}$|\/$/.test(spec)
    ? suffixes.map(s => posix.join(path, 'index' + s))
    : substitutions.has(ext)
    ? substitutions.get(ext).map(s => path.slice(0, -ext.length) + s)
    : suffixes.flatMap(s => [path + s, posix.join(path, 'index' + s)]);
  const hits = candidates.filter(p => index.has(p));
  if (hits.length === 1) return index.get(hits[0]);
}

// A small lexer for literal module requests. It is intentionally not a parser.
// Comments, templates and non-module strings are opaque. Cap the distance
// between an import/export keyword and its specifier, including multiline lists.
export function* requests(text) {
  const tokens = /\/\/[^\n\r]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\\n\r])*(?:"|(?=[\n\r]|$))|'(?:\\[\s\S]|[^'\\\n\r])*(?:'|(?=[\n\r]|$))|`(?:\\[\s\S]|[^`\\])*(?:`|$)|[\w$]+|[^\s]/g;
  let state, start, line = 1, sourceLine, previous = '', offset = 0;
  for (const match of text.matchAll(tokens)) {
    const token = match[0];
    for (;offset < match.index;offset++) if (text.charCodeAt(offset) === 10) line++;
    if (token.startsWith('//') || token.startsWith('/*')) continue;
    if (state && match.index - start > 4096) state = undefined;
    if ((token === 'import' || token === 'export' || token === 'require') && previous !== '.') {
      state = token;
      start = match.index;
      sourceLine = line;
    } else if (token === '(' && (state === 'import' || state === 'require')) {
      state = 'literal';
    } else if (token.startsWith("'") || token.startsWith('"')) {
      if ((state === 'import' || state === 'from' || state === 'literal') &&
          token.length > 2 && token.at(-1) === token[0]) {
        const value = token.slice(1,-1);
        if (state === 'literal') {
          state = { value };
          previous = token;
          continue;
        }
        yield { spec: value, line: sourceLine };
      }
      state = undefined;
    } else if (state && typeof state === 'object') {
      if (token === ')' || token === ',') yield { spec: state.value, line: sourceLine };
      state = undefined;
    } else if (state === 'import' || state === 'export' || state === 'bindings') {
      if (token === 'from') state = 'from';
      else state = /^(?:[\w$]+|[{},*])$/.test(token) ? 'bindings' : undefined;
    } else state = undefined;
    previous = token;
  }
}

function* imports(records, index) {
  const alias = createAliasResolver(records);
  for (const file of records) {
    if (!suffixes.includes(posix.extname(file.path))) continue;
    let count = 0;
    for (const { spec, line } of requests(file.text)) {
      if (++count > 512) { yield {truncated:true}; break; }
      const target = spec.startsWith('.') ? resolveTarget(index, file.path, spec)?.path : alias(file.path,spec);
      if (target) yield {from:file.path, to:target, line};
    }
  }
  if (alias.truncated) yield {truncated:true};
  yield* languageEdges(records);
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
