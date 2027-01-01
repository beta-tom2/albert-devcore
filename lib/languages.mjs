// Literal import hints in the filtered scan only. No package execution, filesystem
// probes, case folding, basename guesses or imports inferred from missing files.
import { posix as path } from 'node:path';
import { createAliasResolver, requests, resolveRequest } from './aliases.mjs';

const jvm = new Set(['.java','.kt','.kts','.scala','.groovy']);
const headers = new Set(['.c','.h','.cc','.cpp','.cxx','.hh','.hpp','.hxx','.cu','.glsl','.hlsl']);
const components = new Set(['.vue','.svelte']);
const hashComments = new Set(['.rb','.ex','.exs','.jl','.sh','.bash']);
const declarations = new Set([...jvm,'.cs','.ex','.exs','.hs','.d']);
const supported = new Set([...jvm,...headers,...components,'.cs','.py','.pyi','.go','.rs',
  ...hashComments,'.php','.dart','.css','.less','.scss','.ps1','.psm1','.psd1','.lua','.luau','.zig','.proto','.hs',
  '.fs','.fsx','.d','.sol']);
const maxLine = 4096;
const maxPerFile = 512;

function unique(paths, candidates) {
  const found = [...new Set(candidates.filter(p=>paths.has(p)))];
  return found.length === 1 ? found[0] : undefined;
}
function local(dir, value) {
  if (!value || value.length > 1024 || /[?#:\\$\x00-\x1F]|^\//.test(value)) return;
  const target = path.join(dir,value);
  if (target !== '..' && !target.startsWith('../')) return target;
}

// Strip comments without treating markers inside quoted paths as comments.
// Keep line numbers stable. Ignore multiline literals instead of parsing their contents.
function* lines(text, ext) {
  const python = ext === '.py' || ext === '.pyi';
  const power = /^\.ps[md]?1$/.test(ext);
  const lua = ext === '.lua' || ext === '.luau';
  const hash = python || power || hashComments.has(ext);
  const hs = ext === '.hs';
  const marker = /\/\*|\/\/|--\[\[|--|<#|#=|#|\{-|\(\*|\/\+|"""|'''|["'`]/g;
  let end = '', line = 0;
  for (const raw of text.split('\n')) {
    line++;
    if (power && end.length === 2 && end[1] === '@') {
      if (raw.startsWith(end)) end = '';
      continue;
    }
    let out = '', start = 0;
    while (start < raw.length) {
      if (end) {
        const close = raw.indexOf(end,start);
        if (close < 0) break;
        start = close + end.length;
        end = '';
        out += ' ';
      }
      marker.lastIndex = start;
      const match = marker.exec(raw);
      if (!match) { out += raw.slice(start); break; }
      out += raw.slice(start,match.index);
      const token = match[0];
      start = marker.lastIndex;
      if (lua && token === '--[[') end = ']]';
      else if (hs && token === '{-') end = '-}';
      else if ((ext === '.fs' || ext === '.fsx') && token === '(*') end = '*)';
      else if (ext === '.d' && token === '/+') end = '+/';
      else if (ext === '.jl' && token === '#=') end = '=#';
      else if (power && token === '<#') end = '#>';
      else if (!hash && !lua && token === '/*') end = '*/';
      else if ((hash || ext === '.php') && token.startsWith('#') ||
        !hash && !lua && token === '//' || (lua || hs) && token.startsWith('--')) break;
      else if (token.length === 3 && (python || hashComments.has(ext) || jvm.has(ext) || ext === '.cs')) end = token;
      else if (/^["'`]/.test(token)) {
        const quote = token[0];
        if (power && quote !== '`' && raw[match.index-1] === '@' && !raw.slice(start).trim()) {
          end = quote+'@';
          break;
        }
        let i = match.index + 1;
        if (power) {
          if (quote === '`') { out += ' '; start++; continue; }
          while (i < raw.length) {
            if (raw[i] === quote) {
              if (raw[i+1] !== quote) break;
              i += 2;
            } else i += quote === '"' && raw[i] === '`' ? 2 : 1;
          }
          if (i >= raw.length) { end = quote; break; }
        } else {
          while (i < raw.length && raw[i] !== quote) i += raw[i] === '\\' ? 2 : 1;
          if (i === raw.length && quote === '`') end = quote;
        }
        out += ext === '.cs' || jvm.has(ext) ? ' ' : raw.slice(match.index,i+1);
        start = i+1;
      } else out += token;
    }
    out = out.trim();
    if (out) yield {code:out,line};
  }
}

// Track braces after removing comments and strings. Only ordinary named
// declarations at file level can be imported directly from a Kotlin package.
function kotlinName(code) {
  const match = /^(?:(?:public|internal|open|abstract|sealed|final|data|value|enum|annotation|suspend|inline|tailrec|operator|infix|external|const|lateinit)\s+)*(class|interface|object|fun|val|var|typealias)\s+(\w+)\b/.exec(code);
  if (!match) return;
  if (match[1] === 'fun' && !code.slice(match[0].length).trimStart().startsWith('(')) return;
  return match[2];
}

// Two files declaring the same qualified name are ambiguous even under tests/.
function buildIndex(records) {
  const types = new Map(), modules = new Map(), packages = new Map(), paths = new Set(), namespaces = new Map();
  let truncated = false;
  for (const {path:file,text} of records) {
    paths.add(file);
    const ext = path.extname(file).toLowerCase(), dir = path.dirname(file);
    if (path.basename(file) === 'go.mod') {
      let module;
      for (const {code} of lines(text,ext)) {
        module = /^module\s+"?([^\s"]+)"?$/.exec(code)?.[1];
        if (module) break;
      }
      modules.set(dir,module);
    } else if (ext === '.go' && !file.endsWith('_test.go') && !path.basename(file).startsWith('_')) {
      if (!packages.has(dir)) packages.set(dir,[]);
      packages.get(dir).push(file);
    } else if (declarations.has(ext)) {
      const declaration = jvm.has(ext) ? 'package' : ext === '.cs' ? 'namespace' :
        ext === '.hs' || ext === '.d' ? 'module' : 'defmodule';
      const kotlin = ext === '.kt' || ext === '.kts';
      let scope, depth = 0, count = 0;
      for (const {code} of lines(text,ext)) {
        if (code.length > maxLine) break; // Flagged in the per-file scan.
        const match = /^(package|namespace|module|defmodule)\s+([\w.]+)(?=[\s;{(]|$)/.exec(code);
        if (match?.[1] === declaration) scope = match[2];
        if (!scope) continue;
        const namedType = jvm.has(ext) || ext === '.cs';
        let name;
        if (kotlin) {
          if (!depth) name = kotlinName(code.replace(/^package\s+[\w.]+;\s*/, ''));
          for (const ch of code.match(/[{}]/g) || []) depth = Math.max(0,depth+(ch === '{' ? 1 : -1));
        } else if (namedType) {
          name = /\b(?:class|interface|record|struct|enum|trait|object)\s+(\w+)/.exec(code)?.[1];
        }
        if (namedType && !name) continue;
        if (++count > maxPerFile || types.size >= 32768) { truncated=true; break; }
        const ns = (declaration === 'module' ? ext : declaration)+':'+scope;
        const key = ns+(namedType ? '.'+name : '');
        types.set(key,types.has(key) && types.get(key) !== file ? null : file);
        if (namedType) {
          if (!namespaces.has(ns)) namespaces.set(ns,new Set());
          namespaces.get(ns).add(name);
        }
        if (!kotlin) break;
      }
    }
  }
  return {paths,modules,packages,types,namespaces,truncated};
}
function goModule(dir,modules) {
  while (!modules.has(dir) && dir !== '.') dir = path.dirname(dir);
  return {root:dir,name:modules.get(dir)};
}
// Assemble only import statements, reporting the line where each began.
// Drop unterminated groups. Bound characters and line span independently.
function* pythonStatements(source) {
  let group = '', first;
  for (const {code,line} of source) {
    if (!group && !/^(?:from|import)\s/.test(code)) continue;
    if (!group) first = line;
    if (line-first >= 64 || group.length+code.length > maxLine) {
      yield {truncated:true};
      group = '';
      continue;
    }
    group += code;
    if (group.endsWith('\\')) { group = group.slice(0,-1)+' '; continue; }
    if (group.includes('(') && !group.includes(')')) { group += ' '; continue; }
    yield {code:group,line:first};
    group = '';
  }
}
function* pythonTargets(code,dir,paths) {
  const statement = /^(?:from\s+([\w.]+)\s+)?import\s+(.+)$/.exec(code);
  if (!statement) return;
  const pkg = statement[1] || '', dots = /^\.+/.exec(pkg)?.[0].length || 0;
  let base = dir;
  for (let i=1;i<dots;i++) {
    if (base === '.') return;
    base = path.dirname(base);
  }
  const roots = dots ? [base] : ['.','src'];
  const candidates = name => roots.flatMap(r=>{
    const p = path.join(r,name.replaceAll('.','/'));
    return [p+'.py',p+'.pyi',p+'/__init__.py',p+'/__init__.pyi'];
  });
  const prefix = pkg.slice(dots);
  if (prefix && !/^\w+(?:\.\w+)*$/.test(prefix)) return;
  const parent = prefix && unique(paths,candidates(prefix));
  for (const item of statement[2].replace(/^\(|\)$/g,'').split(',')) {
    const name = /^([\w.]+|\*)(?:\s+as\s+\w+)?$/.exec(item.trim())?.[1];
    if (!name || name.includes('..') || name.startsWith('.')) continue;
    if (parent && !parent.includes('/__init__.')) yield parent;
    else yield unique(paths,candidates(prefix ? prefix+'.'+name : name)) || parent;
  }
}
// One use tree per statement, with an optional flat brace list. Never
// interpret an incomplete group as an import of its common prefix.
function* rustStatements(source) {
  let group = '', first;
  for (const {code,line} of source) {
    if (!group && !/^(?:pub(?:\(\w+\))?\s+)?use\s/.test(code)) {
      yield {code,line};
      continue;
    }
    if (!group) first = line;
    if (line-first >= 64 || group.length+code.length > maxLine) {
      yield {truncated:true};
      group = '';
      continue;
    }
    group += code;
    if (!group.includes(';')) { group += ' '; continue; }
    yield {code:group,line:first};
    group = '';
  }
}
function* rustTargets(code,file,dir,paths) {
  const mod = /^(?:pub(?:\(\w+\))?\s+)?mod\s+(\w+)\s*;/.exec(code);
  const use = /^(?:pub(?:\(\w+\))?\s+)?use\s+(crate|self|super)::([^;]+);/.exec(code);
  if (!mod && !use) return;
  let base = /^(?:lib|main|mod)\.rs$/.test(path.basename(file)) ? dir : file.slice(0,-3);
  if (use?.[1] === 'crate') {
    base = dir;
    while (!paths.has(path.join(base,'lib.rs')) && !paths.has(path.join(base,'main.rs'))) {
      if (base === '.') return;
      base = path.dirname(base);
    }
  } else if (use?.[1] === 'super') {
    if (base === '.' || /^(?:lib|main)\.rs$/.test(path.basename(file))) return;
    base = path.dirname(base);
  }
  const body = mod ? mod[1] : use[2].trim();
  const group = /^((?:\w+::)*)\{([^{}]*)\}$/.exec(body);
  const items = group ? group[2].split(',') : [body];
  for (const item of items) {
    const name = /^((?:\w+::)*\w+)(?:\s+as\s+\w+)?$/.exec(item.trim())?.[1];
    if (!name) continue;
    const parts = ((group?.[1] || '')+name).split('::');
    const ownModule = parts.at(-1) === 'self';
    if (ownModule) parts.pop();
    const attempts = mod || ownModule ? 1 : 2;
    let target;
    // A final identifier can be an item rather than a submodule. Do not
    // fall back to its parent after seeing two competing module layouts.
    for (let i=0;i<attempts && parts.length;i++,parts.pop()) {
      const p = path.join(base,...parts);
      const choices = [p+'.rs',p+'/mod.rs'].filter(x=>paths.has(x));
      if (choices.length) {
        if (choices.length === 1) target = choices[0];
        break;
      }
    }
    yield target;
  }
}
function styleTarget(code,dir,ext,paths) {
  const spec = /^@(?:import|use|forward)\s+(?:url\(\s*)?(['"])([^'"]+)\1(?=\s|\)|;|$)/.exec(code)?.[2];
  const p = local(dir,spec);
  if (!p) return;
  if (ext === '.css') return p;
  const choices = [p];
  if (!path.extname(p)) choices.push(p+ext);
  if (ext === '.scss') {
    const partial = path.join(path.dirname(p),'_'+path.basename(p));
    choices.push(partial,partial+ext,path.join(p,'_index.scss'),path.join(p,'index.scss'));
  }
  return unique(paths,choices);
}
function literalTarget(code,ext,dir,{paths,types}) {
  if (headers.has(ext)) {
    return local(dir,/^#\s*include\s*"([^"]+)"\s*$/.exec(code)?.[1]);
  }
  if (jvm.has(ext) || ext === '.cs') {
    if (ext === '.cs') {
      const ref = /^(?:global\s+)?using\s+(?:static\s+|\w+\s*=\s*)([\w.]+)\s*;/.exec(code)?.[1];
      return ref && types.get('namespace:'+ref);
    }
    const match = /^import\s+(static\s+)?([\w.]+)(?:\.\*)?(?:\s+as\s+\w+)?\s*;?$/.exec(code);
    if (!match) return;
    const ref = match[1] && !code.includes('*') ? match[2].split('.').slice(0,-1).join('.') : match[2];
    return types.get('package:'+ref);
  }
  if (ext === '.rb') {
    const spec = /^require_relative(?:\s*\(\s*|\s+)(['"])([^'"]+)\1\s*(?:\)\s*)?;?$/.exec(code)?.[2];
    const p = local(dir,spec);
    if (p) return unique(paths,[p,p+'.rb']);
  }
  if (ext === '.php') {
    const match = /^(?:<\?php\s+)?(?:require|include)(?:_once)?\s*(?:\(\s*)?(__DIR__\s*\.\s*)?(['"])([^'"]+)\2\s*(?:\)\s*)?;\s*(?:\?>)?$/.exec(code);
    if (match && (!match[1] || match[3].startsWith('/'))) return local(dir,match[1] ? match[3].slice(1) : match[3]);
  }
  if (ext === '.dart') return local(dir,/^(?:import|export|part)\s+(['"])([^'"]+)\1(?=\s|;)/.exec(code)?.[2]);
  if (ext === '.css' || ext === '.scss' || ext === '.less') return styleTarget(code,dir,ext,paths);
  if (ext === '.lua' || ext === '.luau') {
    const name = /^(?:(?:local\s+)?\w+\s*=\s*)?require\s*(?:\(\s*)?(['"])(\w+(?:\.\w+)*)\1\s*(?:\)\s*)?;?$/.exec(code)?.[2];
    if (name) {
      const module = name.replaceAll('.','/');
      return unique(paths,[module+ext,module+'/init'+ext]);
    }
  }
  if (ext === '.ex' || ext === '.exs') {
    const name = /^(?:alias|import|require)\s+([A-Z][\w.]*)(?=,|$)/.exec(code)?.[1];
    return name && types.get('defmodule:'+name);
  }
  if (ext === '.hs') {
    const name = /^import\s+(?:qualified\s+)?([A-Z][\w.]*)(?=\s|\(|$)/.exec(code)?.[1];
    return name && types.get('.hs:'+name);
  }
  if (ext === '.d') {
    const name = /^(?:(?:public|static|private)\s+)?import\s+([\w.]+)\s*[:;]/.exec(code)?.[1];
    return name && types.get('.d:'+name);
  }
  if (ext === '.fs' || ext === '.fsx') {
    return local(dir,/^#load\s+@?"([^"]+\.fsx?)"\s*(?:;;)?$/.exec(code)?.[1]);
  }
  if (ext === '.sol') {
    const spec = /^import\s+(?:(?:\{[^}]+\}|\*\s+as\s+\w+)\s+from\s+)?(['"])(\.\.?\/[^'"]+\.sol)\1\s*;$/.exec(code)?.[2];
    return local(dir,spec);
  }
  if (ext === '.bash' || ext === '.sh') {
    const spec = /^(?:source|\.)\s+"\$\(dirname\s+"(?:\$\{BASH_SOURCE\[0\]\}|\$0)"\)\/([^"`]+)"\s*;?$/.exec(code)?.[1];
    return local(dir,spec);
  }
  if (ext === '.jl') return local(dir,/^include\(\s*"([^"]+\.jl)"\s*\)\s*;?$/.exec(code)?.[1]);
  if (ext === '.zig') {
    const spec = /^(?:pub\s+)?const\s+\w+\s*=\s*@import\(\s*"([^"]+\.zig)"\s*\)\s*;$/.exec(code)?.[1];
    return local(dir,spec);
  }
  if (ext === '.proto') return local('.',/^import\s+(?:(?:public|weak)\s+)?"([^"]+\.proto)"\s*;$/.exec(code)?.[1]);
}

// Only paths inside the admitted inventory. PowerShell resolves bare module
// names and relative paths against runtime state, so do not search for them.
function powerPath(dir, value) {
  if (!value || /[`*\[\]]/.test(value) || !/\.ps[md]?1$/i.test(value)) return;
  return local(dir,value.replaceAll('\\','/'));
}
function powerExpression(dir, value) {
  const script=/^"\$(?:PSScriptRoot|\{PSScriptRoot\})[\\/]([^"]+)"$/i.exec(value);
  if (script) return powerPath(dir,script[1]);
  const join=/^Join-Path\s+(?:-Path\s+)?\$PSScriptRoot\s+(?:-ChildPath\s+)?(['"])([^'"]+)\1$/i.exec(value);
  return powerPath(dir,join?.[2]);
}

export function* powerImports(file,text) {
  const ext = path.extname(file).toLowerCase(), dir = path.dirname(file);
  const vars = new Map();
  let attempts = 0, partial = false;
  for (const {code,line} of lines(text,ext)) {
    if (code.length>maxLine) { partial=true; continue; }
    let target;
    if (ext === '.psd1') {
      const match = /^(?:@\{\s*)?(?:RootModule|ModuleToProcess)\s*=\s*(['"])([^'"]+)\1\s*(?:;.*|\})?$/i.exec(code);
      target = powerPath(dir,match?.[2]);
    } else {
      const assign = /^\$(\w+)\s*([+*%/-]?=)\s*(.+?);?$/i.exec(code);
      if (assign) {
        const name = assign[1].toLowerCase();
        if (vars.size>=maxPerFile) { partial=true; break; }
        vars.set(name,!vars.has(name) && assign[2] === '=' ? powerExpression(dir,assign[3]) : undefined);
        continue;
      }
      const match = /^(?:Import-Module\s+(?:-Name\s+)?|\.\s+)(.+?)(?:\s+-(?:Force|PassThru|DisableNameChecking|Verbose))*\s*;?$/i.exec(code);
      if (!match) continue;
      const variable = /^\$(\w+)$/.exec(match[1]);
      const arg = /^\((.*)\)$/.exec(match[1])?.[1].trim() ?? match[1];
      target = variable ? vars.get(variable[1].toLowerCase()) :
        arg.startsWith('"') || arg !== match[1] ? powerExpression(dir,arg) : undefined;
    }
    if (!target || target===file) continue;
    if (++attempts > maxPerFile) { partial=true; break; }
    yield {line,target};
  }
  if (partial) yield {truncated:true};
}

// Feed only complete, line-start script blocks to the JS lexer. Reset its
// state between blocks and retain physical line numbers for consumer traces.
function* componentRequests(text) {
  let block, first, enabled, comment = false;
  const rows = text.split('\n');
  for (let i=0;i<rows.length;i++) {
    let row = rows[i];
    if (!block) {
      if (comment) {
        const end = row.indexOf('-->');
        if (end < 0) continue;
        comment = false;
        row = row.slice(end+3);
      }
      const open = /^\s*<script(?=\s|>)([^>]*)>/i.exec(row);
      if (!open) {
        comment = row.lastIndexOf('<!--') > row.lastIndexOf('-->');
        continue;
      }
      const lang = /\slang\s*=\s*['"]?([^\s'"]+)/i.exec(open[1])?.[1];
      const type = /\stype\s*=\s*['"]?([^\s'"]+)/i.exec(open[1])?.[1];
      enabled = (!lang || /^(?:[jt]sx?|javascript|typescript)$/i.test(lang)) &&
        (!type || /^(?:module|(?:text|application)\/(?:java|type)script)$/i.test(type));
      first = i;
      block = [];
      row = row.slice(open[0].length);
    }
    const close = row.search(/<\/script\s*>/i);
    block.push(close < 0 ? row : row.slice(0,close));
    if (close < 0) continue;
    if (enabled) {
      for (const {spec,line} of requests(block.join('\n'))) yield {spec,line:first+line};
    }
    block = undefined;
  }
}

// The graph owns its total edge budget. This generator also bounds fanout
// and import requests for each source, including duplicate Go package imports.
export function* languageEdges(records,alias = createAliasResolver(records)) {
  const index = buildIndex(records);
  if (index.truncated) yield {truncated:true};
  const {paths,modules,packages} = index;
  for (const {path:from,text} of records) {
    const ext = path.extname(from).toLowerCase();
    if (!supported.has(ext)) continue;
    const dir = path.dirname(from);
    const module = ext === '.go' && goModule(dir,modules);
    const seen = new Set();
    if (components.has(ext)) {
      let count = 0;
      for (const {spec,line} of componentRequests(text)) {
        if (++count > maxPerFile) { yield {truncated:true}; break; }
        const to = resolveRequest(paths,from,spec,alias);
        if (!to || to === from || seen.has(to)) continue;
        seen.add(to);
        yield {from,to,line,kind:ext.slice(1)};
      }
      continue;
    }
    if (/^\.ps[md]?1$/.test(ext)) {
      for (const {target,line,truncated} of powerImports(from,text)) {
        if (truncated) yield {truncated:true};
        else if (paths.has(target) && !seen.has(target)) {
          seen.add(target);
          yield {from,to:target,line,kind:ext.slice(1)};
        }
      }
      continue;
    }
    const imported = new Map(), referenced = new Set(), shadowed = new Set();
    let group = false, attempts = 0, partial = false;
    const source = lines(text,ext);
    const python = ext === '.py' || ext === '.pyi';
    const statements = python ? pythonStatements(source) : ext === '.rs' ? rustStatements(source) : source;
    for (const {code,line,truncated} of statements) {
      if (truncated || code.length > maxLine) { partial=true; continue; }
      let targets;
      if (python) {
        targets = pythonTargets(code,dir,paths);
      } else if (ext === '.rs') {
        targets = rustTargets(code,from,dir,paths);
      } else if (ext === '.go') {
        if (!module.name) break;
        if (/^import\s*\($/.test(code)) { group=true; continue; }
        if (code === ')') { group=false; continue; }
        const spec = (group ? code : /^import\s+/.test(code) ? code.slice(7).trim() : '')
          .match(/^(?:[\w.]+\s+)?["`]([^"`]+)["`]\s*;?$/)?.[1];
        if (!spec || !spec.startsWith(module.name+'/') && spec !== module.name ||
            spec.split('/').some(s=>!s || s === '.' || s === '..')) continue;
        const target = spec === module.name ? module.root : local(module.root,spec.slice(module.name.length+1));
        if (!target || goModule(target,modules).root !== module.root) continue;
        targets = packages.get(target) || [];
      } else {
        // A C# using directive or JVM wildcard imports an entire namespace.
        // Link only names subsequently seen as tokens and unique across imports.
        if (ext === '.cs' || jvm.has(ext)) {
          const scope = ext === '.cs' ? /^(?:global\s+)?using\s+([\w.]+)\s*;/.exec(code)?.[1]
            : /^import\s+([\w.]+)\.\*\s*;?$/.exec(code)?.[1];
          if (scope) {
            const namespace = (ext === '.cs' ? 'namespace:' : 'package:') + scope;
            if (!index.namespaces.has(namespace)) continue;
            if (imported.has(namespace)) continue;
            if (imported.size >= maxPerFile) { partial=true; continue; }
            imported.set(namespace,line);
            continue;
          } else if (/^(?:import|using)\s/.test(code)) {
            const explicit = /^import\s+(?:static\s+)?[\w.]+\.(\w+)(?:\s+as\s+(\w+))?\s*;?$/.exec(code);
            if (explicit) shadowed.add(explicit[2] || explicit[1]);
          } else if (imported.size) {
            const body = code.replace(/^(?:namespace|package)\s+[\w.]+/, '');
            for (const word of body.match(/(?<![\w.])\w+/g) || []) {
              if (referenced.size >= 8192) { partial=true; break; }
              referenced.add(word);
            }
          }
        }
        const value = literalTarget(code,ext,dir,index);
        if (!value) continue;
        targets = [value];
      }
      for (const to of targets) {
        if (++attempts > maxPerFile) { partial=true; break; }
        if (!to || to === from || !paths.has(to) || seen.has(to)) continue;
        seen.add(to);
        yield {from,to,line,kind:ext.slice(1)};
      }
      if (attempts > maxPerFile) break;
    }
    if (imported.size) {
      const hints = new Map();
      for (const [ns,line] of imported) {
        for (const name of index.namespaces.get(ns)) {
          if (!referenced.has(name) || shadowed.has(name)) continue;
          const to = index.types.get(ns+'.'+name);
          hints.set(name,hints.has(name) ? null : {to,line});
        }
      }
      for (const hint of hints.values()) {
        if (!hint?.to || seen.has(hint.to) || hint.to === from) continue;
        if (++attempts > maxPerFile) { partial=true; break; }
        seen.add(hint.to);
        yield {from,...hint,kind:ext.slice(1)};
      }
    }
    if (partial) yield {truncated:true};
  }
}
