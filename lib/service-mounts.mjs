// Service wiring stays scoped to one admitted inventory. Paths never resolve on disk.
import { posix } from 'node:path';

const id=/^[A-Za-z_]\w*$/;
const server=/^(app|router|api|server)$/;
const key=(path,name)=>path+'\0'+name;
const MAX_NODES=8192, MAX_DEPTH=8, MAX_PREFIXES=16;

// Explicit imports only. Search absolute Python modules from this checkout's
// root and relative modules from the importing file. Ignore implicit PYTHONPATH.
export function pythonImports({words:w,lines,cols,complete},path,index) {
  const bindings=new Map(), reassigned=new Set();
  if (!complete) return bindings;
  for (let i=0;i<w.length;i++) {
    if (cols[i]!==0) continue;
    if (id.test(w[i]) && w[i+1]==='=' && w[i+2]!=='=') reassigned.add(w[i]);
    if (w[i]==='class' || w[i]==='def') reassigned.add(w[i+1]);
    if (w[i]==='async' && w[i+1]==='def') reassigned.add(w[i+2]);
    if (w[i]!=='from') continue;
    let j=i+1, folder='';
    if(w[j]==='.') {
      folder=posix.dirname(path);
      j++;
      while (w[j]==='.' && !folder.startsWith('../') && folder!=='..') { folder=posix.join(folder,'..'); j++; }
    }
    const names=[];
    while (j<w.length && lines[j]===lines[i] && id.test(w[j]) && w[j]!=='import') {
      names.push(w[j++]);
      if (w[j]!=='.') break;
      j++;
    }
    if (!names.length || names.length>64 || w[j++]!=='import' || folder==='..' || folder.startsWith('../')) continue;
    const module=posix.join(folder,...names);
    if (module.length>1024) continue;
    const files=[index.get(module+'.py'),index.get(module+'/__init__.py')].filter(Boolean);
    while (j<w.length && lines[j]===lines[i] && id.test(w[j])) {
      const imported=w[j++];
      let local=imported;
      if (w[j]==='as') { j++; local=w[j++]; }
      if (!local || !id.test(local)) break;
      const valid=files.length===1 && !bindings.has(local) && files[0].path!==path;
      bindings.set(local,valid ? {target:files[0],imported} : undefined);
      if (w[j]!==',') break;
      j++;
    }
  }
  for (const local of reassigned) if (bindings.has(local)) bindings.set(local,undefined);
  return bindings;
}

function prefix({words:w,end},open,close,segments) {
  let base;
  for (let i=open+1;i<close;i=(end[i]??i)+1) {
    if (w[i]==='*') return;
    if (w[i]==='prefix' && w[i+1]==='=') {
      if (base || ![',',')'].includes(w[i+3])) return;
      base=segments(w[i+2],true);
      if (!base) return;
    }
  }
  return base ?? [];
}

// Inspect each top-level argument and nested middleware array. Function
// expressions and calls are opaque, including their parameters and bodies.
function middleware({words:w,end},start,close) {
  const names=new Set();
  for(let i=start;i<close;i++) {
    if (w[i]==='[' && [',','[','('].includes(w[i-1])) continue;
    if (end[i]) { i=end[i]; continue; }
    if (id.test(w[i]) && [',','[','('].includes(w[i-1]) &&
        [',',']',')'].includes(w[i+1])) names.add(w[i]);
  }
  return names;
}

export function mountGraph(result,segments) {
  const vertices=new Map(), importedEdges=[], defaults=new Map();
  let edges=0, failed=false;
  function vertex(path,name) {
    const k=key(path,name);
    if (!vertices.has(k)) {
      if (vertices.size>=MAX_NODES) { result.truncated=failed=true; return; }
      vertices.set(k,{name,parents:[],exports:false});
    }
    return vertices.get(k);
  }
  function collect(path,source,py,imports) {
    const {words:w,end,lines,top,cols}=source;
    for (let i=0;i<w.length;i++) {
      if (!id.test(w[i]) || w[i-1]==='.' || (py ? cols[i]!==0 : !top[i])) continue;
      if (py && w[i+1]==='=' && w[i+2]==='APIRouter' && w[i+3]==='(' && end[i+3]) {
        const node=vertex(path,w[i]);
        if (!node) return;
        node.prefix='prefix' in node ? undefined : prefix(source,i+3,end[i+3],segments);
        i=end[i+3];
        continue;
      }
      if (!py && w[i]==='export' && w[i+1]==='default' && id.test(w[i+2]) &&
          (!w[i+3] || w[i+3]===';' || lines[i+3]>lines[i+2])) {
        defaults.set(path,defaults.has(path) ? undefined : vertex(path,w[i+2]));
      }
      if (!py && ['const','let','var'].includes(w[i]) && id.test(w[i+1]) && w[i+2]==='=') {
        const r=w[i+3]==='express' && w[i+4]==='.' ? i+5 : i+3;
        if (w[r]==='Router' && w[r+1]==='(') {
          const node=vertex(path,w[i+1]);
          if (!node) return;
          node.prefix='prefix' in node ? undefined : [];
          node.exports=w[i-1]==='export';
        }
      }
      if (w[i+1]!=='.' || w[i+2]!== (py?'include_router':'use') ||
          w[i+3]!=='(' || !end[i+3]) continue;
      const close=end[i+3], first=i+4;
      const single=(end[first]??first)+1;
      const bare=single===close || single+1===close && w[single]===',';
      const base=py ? prefix(source,i+3,close,segments)
        : bare ? [] : w[first+1]===',' ? segments(w[first],true) : undefined;
      const children=py
        ? (id.test(w[first]) && [',',')'].includes(w[first+1]) ? [w[first]] : [])
        : middleware(source,first,close);
      const outer=imports.get(w[i]);
      const parent=outer ? vertex(outer.target.path,outer.imported) : vertex(path,w[i]);
      for (const name of children) {
        const imported=imports.get(name);
        const child=imported ? vertex(imported.target.path,imported.imported) : vertex(path,name);
        if (!child || !parent) return;
        if (++edges>MAX_NODES) { result.truncated=failed=true; return; }
        const edge={parent,base,path,line:lines[i]};
        if (child.parents.length>=MAX_PREFIXES) result.truncated=true;
        else child.parents.push(edge);
        if (imported && !py) importedEdges.push({child,edge,path:imported.target.path});
        if ((imports.has(name) && !imported) || (imports.has(w[i]) && !outer)) edge.base=undefined;
      }
      i=close;
    }
  }
  function resolve(node,stack) {
    if (stack.has(node)) return [];
    if (stack.size>MAX_DEPTH) {result.truncated=true;return [];}
    if (node.resolved) return node.resolved;
    const suffix='prefix' in node ? node.prefix : [];
    if (!suffix) return [];
    if (!node.parents.length) {
      return server.test(node.name) || 'prefix' in node ? [{base:suffix,mounts:[]}] : [];
    }
    const paths=[];
    stack.add(node);
    for (const edge of node.parents) {
      if (!edge.base) continue;
      for (const prior of resolve(edge.parent,stack)) {
        const base=[...prior.base,...edge.base,...suffix];
        if (base.length>32 || prior.mounts.length>=MAX_DEPTH) {result.truncated=true;continue;}
        if (paths.length>=MAX_PREFIXES) { result.truncated=true; break; }
        paths.push({base,mounts:[...prior.mounts,{path:edge.path,line:edge.line}]});
      }
    }
    stack.delete(node);
    return node.resolved=paths;
  }
  function expand(pending,routes,limit) {
    if (failed) return;
    for (const {child,edge,path} of importedEdges) {
      if (child.name==='default') {
        const node=defaults.get(path);
        if (!node) continue;
        if (node.parents.length>=MAX_PREFIXES) result.truncated=true;
        else node.parents.push(edge);
      } else if (!child.exports) edge.base=undefined;
    }
    for (const {route,method,parts,receiver} of pending) {
      const node=vertices.get(key(route.path,receiver)) ?? {name:receiver,parents:[]};
      for (const {base,mounts} of resolve(node,new Set())) {
        if (routes.length>=limit) {result.truncated=true;return;}
        if (base.length+parts.length>32) continue;
        routes.push({method,parts:base.concat(parts),route:mounts.length ? {...route,mounts} : route});
      }
    }
  }
  return {collect,expand};
}
