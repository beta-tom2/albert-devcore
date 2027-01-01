// Optional parser is configured at launch. Never look for Python in a checkout,
// search PATH, or accept an executable path from an MCP client.
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, posix, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { powerImports } from './languages.mjs';
import { fail } from './scan.mjs';
import { createAliasResolver } from './aliases.mjs';
import { requests, resolveTarget } from './relations.mjs';

// Lookup tables use source spellings as keys. Values are slots from the
// filtered inventory. Nothing here opens a module, reads a build file outside
// that inventory or asks a package manager to resolve a name.
function ancestor(dir, test) {
  while (!test(dir)) {
    if (dir==='.') return;
    dir=posix.dirname(dir);
  }
  return dir;
}

function goIndex(records) {
  const modules=new Map(), directories=new Map(), imports=new Map();
  for (const [i,{path,text}] of records.entries()) {
    const dir=posix.dirname(path);
    if (posix.basename(path)==='go.mod') {
      const match=text.match(/^[ \t]*module[ \t]+"?([\w./~-]+)"?[ \t]*(?:\/\/[^\n]*)?$/m);
      modules.set(dir,match?.[1]);
    } else if (path.endsWith('.go') && !directories.has(dir)) directories.set(dir,i);
  }
  for (const [dir,id] of directories) {
    const root=ancestor(dir,d=>modules.has(d));
    const prefix=modules.get(root);
    if (!prefix) continue;
    const key=posix.join(prefix,posix.relative(root,dir));
    imports.set(key,imports.has(key)?null:id);
  }
  return {directories,imports};
}

function pythonModules(path,text,ids,table,allowed) {
  function add(spec) {
    if (!allowed()) return false;
    const up = spec.match(/^\.+/)?.[0].length || 0;
    const folder = up ? path.split('/').slice(0,-up) : [];
    const name=spec.slice(up);
    if (spec.length>1024 || (up && !folder.length) || !/^\w+(?:\.\w+)*$/.test(name)) return true;
    const hits=[];
    for (const dir of up ? [folder.join('/')] : ['', 'src']) {
      const base=posix.join(dir,...name.split('.'));
      for (const ext of ['.py','.pyi','/__init__.py','/__init__.pyi']) {
        if (ids.has(base+ext)) hits.push(ids.get(base+ext));
      }
    }
    if (hits.length===1) table[spec]=hits[0];
    return true;
  }
  const statements=/\b(?:from[ \t]+([\w.]+)[ \t]+)?import[ \t]+(\([^)]{0,4096}\)|[^\n;#]{1,4096})/g;
  for (const [,parent,list] of text.replace(/\\\r?\n/g,' ').matchAll(statements)) {
    if (parent && !add(parent)) return;
    for (const part of list.replace(/^\(|\)$/g,'').split(',')) {
      const item=part.trim().split(/\s+/)[0];
      if (!item) continue;
      const prefix=parent ? parent+(parent.endsWith('.')?'':'.') : '';
      if (!add(prefix+item)) return;
    }
  }
}

function rustModules(file,text,ids,table,allowed) {
  const dir=posix.dirname(file);
  const crate=ancestor(dir,d=>ids.has(posix.join(d,'lib.rs'))||ids.has(posix.join(d,'main.rs')));
  const local=!crate || /^(main|lib|mod)\.rs$/.test(posix.basename(file)) ? dir : file.slice(0,-3);
  const refs=/\bmod\s+(\w+)\s*;|\b(\w+(?:::\w+)+)/g;
  for (const [,mod,qualified] of text.matchAll(refs)) {
    if (!allowed()) return;
    if ((mod||qualified).length>1024) continue;
    const steps=(mod||qualified).split('::');
    const parts=steps.slice();
    let base=local;
    if(parts[0]==='crate') {base=crate;parts.shift();}
    if(parts[0]==='self') parts.shift();
    while(parts[0]==='super') {
      if(base===crate || !base || base==='.') {base=undefined;break}
      base=posix.dirname(base);parts.shift();
    }
    if (!base) continue;
    for(let n=0;n<2 && parts.length;n++,parts.pop(),steps.pop()) {
      const dest=posix.join(base,...parts);
      const hits=[dest+'.rs',dest+'/mod.rs'].filter(p=>ids.has(p));
      if(hits.length===1) table[steps.join('::')]=ids.get(hits[0]);
    }
  }
}

// Resolve only module literals already in the source against admitted files.
// The worker gets integer destinations, never checkout paths or an import path
// to open. Only actual import nodes can consume these hints.
export function syntaxModules(records) {
  const index = new Map(records.map(f=>[f.path,f]));
  const ids = new Map(records.map((f,i)=>[f.path,i]));
  const alias = createAliasResolver(records);
  const go = goIndex(records);
  let total = 0, partial = false;
  const modules = records.map(({path,text})=>{
    const table = Object.create(null);
    let attempts = 0;
    function allowed() {
      if (++attempts <= 512 && ++total <= 32768) return true;
      partial = true;
      return false;
    }
    if (/\.[cm]?[jt]sx?$/i.test(path)) {
      for (const {spec} of requests(text)) {
        if (!allowed()) break;
        const target = spec.startsWith('.') ? resolveTarget(index,path,spec)?.path : alias(path,spec);
        if (target && ids.has(target)) table[spec] = ids.get(target);
      }
    } else if (/\.pyi?$/i.test(path)) {
      pythonModules(path,text,ids,table,allowed);
    } else if (/\.ps[md]?1$/i.test(path)) {
      for (const {target,line,truncated} of powerImports(path,text)) {
        if (truncated || !allowed()) { partial=true; break; }
        // Preserve unresolved imports as a barrier to fallback.
        table[line] = ids.get(target) ?? null;
      }
    } else if (path.endsWith('.go')) {
      table['.']=go.directories.get(posix.dirname(path));
      for (const [,spec] of text.matchAll(/["\x60]([\w./~-]{1,1024})["\x60]/g)) {
        if (!allowed()) break;
        const id=go.imports.get(spec);
        if (id!=null) table[spec]=id;
      }
    } else if (path.endsWith('.rs')) {
      rustModules(path,text,ids,table,allowed);
    }
    return table;
  });
  return {modules, partial:partial || alias.truncated};
}

export function syntaxHints(python, records, focus, symbol, depth, root) {
  if (!isAbsolute(python) || (process.platform === 'win32' && !/^[a-z]:[\\/]/i.test(python)) || /^[\\/]{2}/.test(python) || !/^python(?:3(?:\.\d+)?)?(?:\.exe)?$/i.test(basename(python))) {
    fail('Provide an absolute path to a trusted local Python executable.');
  }
  if (root) {
    // Check both the configured venv location and the final symlink target.
    const outside = path => {
      const rel = relative(root,path);
      return isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep);
    };
    if (!outside(python) || !outside(realpathSync(python)) || !outside(realpathSync(dirname(python)))) {
      fail('Use a trusted Python outside the scanned checkout.');
    }
  }
  const worker = fileURLToPath(new URL('./syntax.py',import.meta.url));
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([name])=>/^(?:SystemRoot|TEMP|TMP|LANG|LC_ALL)$/i.test(name)));
  const input = JSON.stringify({...syntaxModules(records),
    files: records.map(f=>[posix.extname(f.path).slice(1).toLowerCase(),f.text]),
    focus:records.findIndex(f=>f.path.normalize('NFC')===focus),symbol,depth});
  const proc = spawnSync(python,['-I','-B','-X','utf8',worker],{
    cwd:dirname(worker), input, env, timeout:30000, maxBuffer:8*1024*1024, windowsHide:true });
  if (proc.status !== 0) fail('Syntax analysis failed. Check your trusted Python, parser packages and the 30 s limit.');
  const result = JSON.parse(proc.stdout);
  if (result.missing) fail('Symbol absent, ambiguous, or unsupported. Check its declaration and parser.');
  if (symbol) {
    // Symbol traversal stays at declaration granularity, including calls inside
    // a file. File import edges must not bridge two disconnected functions.
    records.find(f=>f.path.normalize('NFC')===focus).line=result.line;
    for (const [chain,direction,line,hops] of result.routes) {
      const file = records[chain.at(-1)];
      const trace = chain.map(i=>records[i].path);
      const incoming = direction === 'consumers';
      file.reasons.push((incoming ? 'possible call to ' : 'possible caller ') + trace.at(-2));
      Object.assign(file,{trace,direction,line,linked:true,score:(file.test ? 1.8 : 1.4) - 0.045*(hops-1)});
    }
  }
  const edges = result.edges.map(([a,b,line,definition])=>({
    from:records[a].path,to:records[b].path,line,definition,call:true
  }));
  return {stats:result.stats,edges};
}
