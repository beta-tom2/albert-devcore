// Look up edges only in the already filtered scan. Never resolve a path on disk.
import { posix } from 'node:path';

const suffixes = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.mts', '.cjs', '.cts'];
const substitutions = new Map([
  ['.js',['.ts','.tsx']], ['.jsx',['.tsx']], ['.mjs',['.mts']], ['.cjs',['.cts']]
]);

function resolveTarget(index, parent, spec) {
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
function* requests(text) {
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

export function linkNeighbors(records) {
  const modules = records.filter(f => suffixes.includes(posix.extname(f.path)));
  const index = new Map(modules.map(f => [f.path, f]));
  const roots = new Set(modules.filter(f => f.score > 0));
  if (!roots.size) return false;
  let partial = false;
  function hint(file, reason, score, line) {
    if (file.linked) return;
    file.linked = true;
    file.reasons.push(reason);
    if (!file.line && line) file.line = line;
    if (!roots.has(file)) file.score = Math.max(file.score, score);
  }
  for (const file of modules) {
    let count = 0;
    for (const { spec, line } of requests(file.text)) {
      if (++count > 512) { partial = true; break; }
      const target = resolveTarget(index, file.path, spec);
      if (!target || target === file) continue;
      if (roots.has(target)) hint(file, 'imports ' + target.path, file.test ? 1.8 : 1.4, line);
      if (roots.has(file)) hint(target, 'imported by ' + file.path, 1.2);
    }
  }
  return partial;
}
