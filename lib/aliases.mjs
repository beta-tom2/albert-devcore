// Resolve only declarations and targets already in the filtered scan.
import { isBuiltin } from 'node:module';
import { posix } from 'node:path';

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const plain = value => typeof value === 'string' && value.length > 0 && value.length <= 1024 &&
  !/[\p{Cc}\p{Cf}\\%?:#*$]/u.test(value) && !value.startsWith('/') && !value.includes('//');
const bare = value => plain(value) && !value.startsWith('.') && !value.endsWith('/') &&
  !value.split('/').some(s => s === '.' || s === '..' || s === 'node_modules');
const suffixes = ['.ts','.tsx','.js','.jsx','.mts','.cts','.mjs','.cjs'];
const substitutions = new Map([['.js',['.ts','.tsx']],['.jsx',['.tsx']],['.mjs',['.mts']],['.cjs',['.cts']]]);

export function isScript(file) {
  return suffixes.includes(posix.extname(file));
}

// Both Map and Set inventories work. Components and plain scripts share the
// same extension substitutions, ambiguity checks and per-scan alias budget.
export function resolveRequest(index, parent, spec, alias) {
  if (!spec.startsWith('.')) return alias?.(parent,spec);
  if (!/^\.\.?(?:\/|$)/.test(spec) || /[?#:\\]/.test(spec) || spec.length > 1024) return;
  const path = posix.join(posix.dirname(parent), spec).replace(/\/$/, '');
  if (path === '..' || path.startsWith('../')) return;
  const directory = /(?:^|\/)\.{1,2}$|\/$/.test(spec);
  return scriptTarget(index,path,directory) ?? undefined;
}

// Null distinguishes an ambiguous path from an absent path when checking
// several alternatives in the same tsconfig mapping.
function scriptTarget(paths,name,directory = false) {
  if (paths.has(name)) return name;
  const ext = posix.extname(name);
  const candidates = directory
    ? suffixes.map(s => posix.join(name,'index'+s))
    : substitutions.has(ext)
    ? substitutions.get(ext).map(s => name.slice(0,-ext.length)+s)
    : suffixes.flatMap(s => [name+s,posix.join(name,'index'+s)]);
  const hits = candidates.filter(p=>paths.has(p));
  return hits.length === 1 ? hits[0] : hits.length ? null : undefined;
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

function parse(text, comments) {
  try {
    let source = text.replace(/^\uFEFF/,'');
    if (comments) {
      // Sticky scanning stops at an unterminated string or block comment.
      // Preserve quoted wildcard paths and keep token boundaries intact.
      const tokens = /"(?:[^"\\]|\\[\s\S])*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|\s+|[\w.+-]+|[^\s"/]/y;
      const out = [];
      let comma = false;
      while (tokens.lastIndex < source.length) {
        const match = tokens.exec(source);
        if (!match) return;
        const token = match[0];
        if (token.startsWith('/') || /^\s/.test(token)) continue;
        if (token === ',' && (comma || ['{','[',':'].includes(out.at(-1)))) return;
        if (comma && token !== '}' && token !== ']') out.push(',');
        comma = token === ',';
        if (!comma) out.push(token);
      }
      if (comma) return;
      source = out.join(' ');
    }
    const value = JSON.parse(source);
    if (object(value)) return value;
  } catch { /* malformed or unsupported metadata */ }
}

function nearest(map, dir) {
  if (!map.size) return;
  while (!map.has(dir) && dir !== '.' && dir !== '/') dir = posix.dirname(dir);
  return map.has(dir) ? dir : undefined;
}

// Exact keys win. For wildcard keys prefer the longest literal prefix.
// Returning an empty object blocks fallback after an ambiguous match.
function select(rules, spec) {
  if (Object.hasOwn(rules,spec)) return {target:rules[spec]};
  let best = -1, match;
  for (const key of Object.keys(rules)) {
    const star = key.indexOf('*');
    if (star < 0 || star < best || key.lastIndexOf('*') !== star || spec.length < key.length-1) continue;
    const tail = key.slice(star+1);
    if (!spec.startsWith(key.slice(0,star)) || !spec.endsWith(tail)) continue;
    match = star === best ? {} : {target:rules[key], capture:spec.slice(star,spec.length-tail.length)};
    best = star;
  }
  return match;
}

function localTarget(paths, dir, candidate, capture) {
  if (typeof candidate !== 'string' || candidate.length > 1024) return;
  const raw = capture === undefined ? candidate : candidate.replace('*',()=>capture);
  if (!plain(raw)) return;
  const name = posix.join(dir,raw);
  if (name === '..' || name.startsWith('../') || name.split('/').includes('node_modules')) return;
  return scriptTarget(paths,name);
}

function patterns(value) {
  const list = object(value) ? value.packages : value;
  if (!Array.isArray(list) || list.length > 64) return [];
  const rules = [];
  for (const glob of list) {
    if (typeof glob !== 'string' || glob.length > 512) return [];
    const parts = glob.replace(/^\.\//,'').replace(/\/$/,'').split('/');
    if (!parts.every(p=>p === '*' || (/^[\w@.-]+$/.test(p) && p !== '.' && p !== '..'))) return [];
    rules.push(parts);
  }
  return rules;
}

function workspaceTarget(paths, owner, group, spec) {
  const segments = spec.split('/');
  const name = segments.splice(0,spec.startsWith('@') ? 2 : 1).join('/');
  const member = group.names.get(name);
  if (!member) return;
  const { dir, manifest } = member;
  const deps = [owner.dependencies,owner.devDependencies,owner.optionalDependencies,owner.peerDependencies]
    .filter(x=>object(x) && Object.hasOwn(x,name)).map(x=>x[name]);
  if (!deps.length || !deps.every(v=> typeof v === 'string' && v.length <= 64 &&
    (['*','workspace:*','workspace:^','workspace:~'].includes(v) || (v === manifest.version && /^\d+\.\d+\.\d+$/.test(v))))) return;
  const key = segments.length ? './'+segments.join('/') : '.';
  const map = typeof manifest.exports === 'string' ? {'.':manifest.exports} : manifest.exports;
  if (!object(map) || Object.keys(map).some(k=>k !== '.' && !k.startsWith('./'))) return;
  const {target,capture} = select(map,key) || {};
  if (typeof target !== 'string' || target.length > 1024 || !target.startsWith('./')) return;
  const sub = capture === undefined ? target.slice(2) : target.slice(2).replace('*',()=>capture);
  if (!bare(sub)) return;
  const file = posix.join(dir,sub);
  if (paths.has(file)) return file;
}

export function createAliasResolver(records) {
  const paths = new Set(records.map(r=>r.path));
  const oversized = map => object(map) && (Object.keys(map).length > 128 || Object.keys(map).some(k=>k.length > 1024));
  const configs = new Map(), packages = new Map(), groups = new Map(), memberships = new Map();
  let requests = 0;
  resolve.truncated = false;
  for (const {path,text} of records) {
    const name = posix.basename(path);
    if (name !== 'package.json' && name !== 'tsconfig.json') continue;
    const dir = posix.dirname(path), ts = name === 'tsconfig.json';
    const meta = text.length <= 131072 ? parse(text,ts) : undefined;
    if (text.length > 131072) resolve.truncated = true;
    if (ts) {
      const opts = meta?.compilerOptions;
      if (oversized(opts?.paths)) {
        resolve.truncated = true;
        configs.set(dir,undefined);
      } else configs.set(dir,meta && !meta.extends ? (opts || {}) : undefined);
    } else {
      packages.set(dir,meta);
      if (meta?.workspaces) {
        const rules = patterns(meta.workspaces);
        if (!rules.length && (meta.workspaces.packages ?? meta.workspaces).length) resolve.truncated = true;
        const group = {rules,names:new Map()};
        groups.set(dir,group);
        memberships.set(dir,group);
      }
    }
  }
  for (const [dir,manifest] of packages) {
    if (!manifest || groups.has(dir)) continue;
    const root = nearest(groups,dir);
    if (!root) continue;
    const group = groups.get(root);
    const parts = (root === '.' ? dir : dir.slice(root.length+1)).split('/');
    if (!group.rules.some(rule=>rule.length===parts.length && rule.every((p,i)=>p==='*' || p===parts[i]))) continue;
    memberships.set(dir,group);
    const name = manifest.name;
    if (!bare(name)) continue;
    if (oversized(manifest.exports)) {
      resolve.truncated = true;
      group.names.set(name,null);
    } else group.names.set(name,group.names.has(name) ? null : {dir,manifest});
  }

  const owners = new Map();
  function resolve(from,spec) {
    if ((!configs.size && !groups.size) || !paths.has(from) || !bare(spec) || isBuiltin(spec)) return;
    if (++requests > 32768) { resolve.truncated = true; return; }
    if (!owners.has(from)) {
      const dir = posix.dirname(from);
      owners.set(from,{base:nearest(configs,dir),owner:nearest(packages,dir)});
    }
    const {base,owner} = owners.get(from);
    if (base) {
      const opts = configs.get(base);
      if (!opts) return;
      const rule = object(opts.paths) && select(opts.paths,spec);
      if (rule) {
        const root = opts.baseUrl ?? '.';
        if (!plain(root) || !Array.isArray(rule.target)) return;
        if (rule.target.length > 8) { resolve.truncated = true; return; }
        const folder = posix.join(base,root);
        if (folder === '..' || folder.startsWith('../')) return;
        const hits = new Set();
        for (const item of rule.target) {
          const hit = localTarget(paths,folder,item,rule.capture);
          if (hit === null) return;
          if (hit) hits.add(hit);
        }
        if (hits.size === 1) return [...hits][0];
        return;
      }
    }
    const group = memberships.get(owner);
    if (group) return workspaceTarget(paths,packages.get(owner),group,spec);
  }
  return resolve;
}
