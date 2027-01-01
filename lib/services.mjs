// Service hints stay inside explicitly selected, filtered inventories. No URL,
// SQL text, absolute checkout name or query parameter belongs in the report.
import { filesIn, fail } from './scan.mjs';
import { normalizePath } from './plan.mjs';
import { resolveTarget } from './relations.mjs';

const opening = new Map([[')', '('], [']', '['], ['}', '{']]);
const verbs = /^(?:get|head|post|put|patch|delete|options)$/i;
const name = /^[A-Za-z_][A-Za-z_0-9]*$/;
const pythonClient = /^(?:requests|httpx)$/;
const server = /^(?:app|router|api|server)$/;
const limits = { calls:256, routes:4096, stores:16, candidates:16, tokens:65536 };

// Track delimiters and indentation without evaluating source. Literals are
// opaque, including comments and method-like text inside docstrings.
function lex(text, py, result) {
  const words = [], lines = [], cols = [], end = [], stack = [], top = [];
  let complete=true;
  let line=1, start=0, i=0;
  const advance = () => { if (text[i++] === '\n') { line++; start=i; } };
  while (i < text.length) {
    if (words.length >= limits.tokens) { result.truncated=true; complete=false; break; }
    const ch=text[i], begin=i, row=line, col=i-start;
    if (/\s/.test(ch)) { advance(); continue; }
    if (py ? ch==='#' : text.startsWith('//',i)) {
      while (i<text.length && text[i]!=='\n') i++;
      continue;
    }
    if (!py && text.startsWith('/*',i)) {
      i+=2;
      while (i<text.length && !text.startsWith('*/',i)) advance();
      if (i===text.length) complete=false;
      i+=2;
      continue;
    }
    if (!py) top.push(stack.length===0);
    if (ch==='"' || ch==="'" || ch==='`') {
      const delim=py && text.startsWith(ch.repeat(3),i) ? ch.repeat(3) : ch;
      i+=delim.length;
      while (i<text.length && !text.startsWith(delim,i)) {
        if (text[i]==='\\' && i+1<text.length) advance();
        advance();
      }
      if (i===text.length) { complete=false; break; }
      i+=delim.length;
    } else if (/[\w$]/.test(ch)) {
      while (i<text.length && /[\w$]/.test(text[i])) i++;
    } else {
      if ('([{'.includes(ch)) stack.push(words.length);
      if (opening.has(ch)) {
        const open=stack.pop();
        if (words[open]===opening.get(ch)) end[open]=words.length;
        else complete=false;
      }
      i++;
    }
    words.push(text.slice(begin,i)); lines.push(row); cols.push(col);
  }
  return {words,lines,cols,end,top,complete:complete && !stack.length};
}

function literal(word) {
  if (word && word.length<=4098 && /^['"`]/.test(word) && !word.includes('\\')) {
    return word.slice(1,-1);
  }
}

function segments(token, route=false) {
  const value=literal(token);
  if (!value?.startsWith('/') || value.startsWith('//') || value.length>1024) return;
  const path=route ? value : value.split(/[?#]/,1)[0];
  const parts=path==='/' ? [] : path.slice(1).split('/');
  if (parts.length>32) return;
  const output=[];
  for (const part of parts) {
    if (route && /^(?::\w+|\{\w+\})$/.test(part)) output.push(null);
    else if (!route && token.startsWith('`') && /^\$\{[\w$.]+\}$/.test(part)) output.push(null);
    else if (/^[A-Za-z0-9_.~-]+$/.test(part) && part!=='.' && part!=='..') output.push(part);
    else return;
  }
  return output;
}

// Do not assume GET for fetch(url, opts) or an object with computed keys,
// spreads or an unknown method. Nested header names cannot change the verb.
function fetchMethod({words:w,end}, open) {
  let i=open+2;
  if (i===end[open]) return 'GET';
  if (w[i]!==',' || w[++i]!=='{' || end[i]!==end[open]-1) return;
  let method;
  const close=end[i++];
  while (i<close) {
    const key=literal(w[i]) ?? w[i];
    if (!name.test(key) || w[i+1]!==':') return;
    i+=2;
    if (key==='method') {
      const m=literal(w[i]);
      if (!verbs.test(m) || method || ![',','}'].includes(w[i+1])) return;
      method=m.toUpperCase();
    }
    while (i<close && w[i]!==',') i=(end[i] ?? i)+1;
    i++;
  }
  return method || 'GET';
}

function sqlTable(query) {
  if (!query || /(?:--|\/\*|['"`]|\$\{)/.test(query)) return;
  const prefix=/^\s*(?:SELECT\b[^;]*?\bFROM|INSERT\s+INTO|DELETE\s+FROM|UPDATE)\s+([\w.]+)(?=[\s;(]|$)/i;
  return prefix.exec(query)?.[1];
}

function storesIn({words:w,lines}, start, stop, result) {
  const stores=[];
  for (let i=start;i<stop;i++) {
    if (w[i+1]!=='.' || i+4>=stop) continue;
    let kind, table;
    if (w[i]==='supabase' && ['from','table'].includes(w[i+2]) && w[i+3]==='(' && w[i+5]===')') {
      kind='supabase'; table=literal(w[i+4]);
    } else if (w[i]==='prisma' && w[i+3]==='.' && w[i+5]==='(' &&
      /^(?:findMany|findFirst|findUnique|create|update|delete|createMany|deleteMany|updateMany|count|aggregate|upsert|groupBy)$/.test(w[i+4])) {
      kind='prisma'; table=w[i+2];
    } else if (/^(?:query|execute)$/.test(w[i+2]) && w[i+3]==='(') {
      // SQLAlchemy's execute(text("...")) and plain driver calls.
      const wrapped=w[i+4]==='text' && w[i+5]==='(' && w[i+7]===')';
      const last=wrapped ? i+8 : i+5;
      if (last>=stop || ![')',','].includes(w[last])) continue;
      kind='sql'; table=sqlTable(literal(w[wrapped ? i+6 : i+4]));
    }
    if (!table || !/^[a-zA-Z_]\w{0,62}(?:\.[a-zA-Z_]\w{0,62})?$/.test(table)) continue;
    if (stores.length>=limits.stores) { result.truncated=true; break; }
    stores.push({kind,table,line:lines[i]});
  }
  return stores;
}

function pythonBody({words:w,lines,cols,end}, decorator, close) {
  let i=close+1;
  if (w[i]==='async') i++;
  if (w[i]!=='def' || w[i+2]!=='(' || !end[i+2]) return;
  i=end[i+2]+1;
  while (i<w.length && w[i]!==':' && lines[i]===lines[i-1]) i++;
  if (w[i]!==':') return;
  const first=i+1;
  for (i=first;i<w.length;i++) {
    if (lines[i]>lines[i-1] && cols[i]<=cols[decorator]) break;
    i=end[i] ?? i;
  }
  return [first,i];
}

function jsBody({words:w,end}, open, close) {
  // Select only the last handler, not middleware or a neighbouring route.
  let arg=open+3;
  for (let i=arg;i<close;i=(end[i] ?? i)+1) {
    if (w[i]===',' && i+1<close) arg=i+1;
  }
  if (name.test(w[arg]) && arg+1===close) return w[arg];
  if (w[arg]==='async') arg++;
  if (w[arg]==='function') {
    arg++;
    if (name.test(w[arg])) arg++;
    if (!end[arg] || w[end[arg]+1]!=='{') return;
    arg=end[arg]+1;
  } else {
    if (w[arg]==='(' && end[arg]) arg=end[arg]+1;
    else if (name.test(w[arg])) arg++;
    if (w[arg]!=='=' || w[arg+1]!=='>') return;
    arg+=2;
  }
  return [arg,close];
}

// Only literal named imports from this checkout's filtered inventory.
// Keep ambiguous bindings as unresolved, even if one of the files is hidden.
function namedImports({words:w,lines,end,top,complete}, path, index) {
  const bindings=new Map(), locals=new Set();
  if (!complete) return bindings;
  for (let i=0;i<w.length;i++) {
    if (!top[i]) continue;
    if (/^(?:const|let|var|function|class)$/.test(w[i])) locals.add(w[i+1]);
    if (w[i]!=='import' || w[i+1]!=='{' || !end[i+1]) continue;
    const close=end[i+1], token=w[close+2], spec=literal(token);
    let target;
    if (w[close+1]==='from' && /^['"]/.test(token) && spec &&
        /^(?:\.\.?\/)+(?:[\w@-][\w@.-]*\/)*[\w@-][\w@.-]*$/.test(spec) &&
        (!w[close+3] || w[close+3]===';' || lines[close+3]>lines[close+2])) {
      target=resolveTarget(index,path,spec);
    }
    for (let j=i+2;j<close;) {
      const imported=w[j++];
      let local=imported;
      if (w[j]==='as') { j++; local=w[j++]; }
      if (!name.test(imported) || !name.test(local) || j>close || (j<close && w[j]!==',')) break;
      const valid=target && target.path!==path && !/\.d\.[cm]?ts$/i.test(target.path) &&
        /\.[cm]?[jt]sx?$/i.test(target.path) && !bindings.has(local);
      bindings.set(local,valid ? {target,imported} : undefined);
      j++;
    }
    i=close;
  }
  for (const local of locals) if (bindings.has(local)) bindings.set(local,undefined);
  return bindings;
}

// Resolve after route discovery. Each requested module is tokenized once
// more, and each unique exported handler body is inspected at most once.
function attachHandlers(requests,result) {
  for (const [file,byName] of requests) {
    const source=lex(file.text,false,result);
    if (!source.complete) continue;
    const {words:w,top,end,lines}=source;
    const definitions=new Map();
    for (let i=0;i<w.length;i++) {
      if (!top[i] || w[i]!=='function' || !byName.has(w[i+1])) continue;
      const id=w[i+1], exported=w[i-(w[i-1]==='async'?2:1)]==='export';
      let start=end[i+2]+1;
      // Only a simple TS return name or Promise<Name>. A structural type
      // with braces must never be treated as the implementation body.
      if (w[start]===':' && name.test(w[start+1])) {
        start+=2;
        if (w[start-1]==='Promise' && w[start]==='<' && name.test(w[start+1]) && w[start+2]==='>') start+=3;
      }
      const valid=exported && !definitions.has(id) && w[i+2]==='(' && w[start]==='{' && end[start];
      definitions.set(id,valid ? {line:lines[i],start} : undefined);
    }
    for (const [id,body] of definitions) {
      if (!body) continue;
      const path=file.path;
      const stores=storesIn(source,body.start,end[body.start],result).map(s=>({...s,path}));
      for (const route of byName.get(id)) {
        route.handler={path,line:body.line};
        route.stores=stores;
      }
    }
  }
}

// A mount often comes after its routes. Collect simple bindings first, scoped
// to this file. A dynamic prefix must not be interpreted as the empty path.
function mountPoints({words:w,end},py,result) {
  const local=new Map(), mounts=new Map();
  function prefix(open,close) {
    for(let i=open+1;i<close;i=(end[i]??i)+1) {
      if (w[i]==='prefix' && w[i+1]==='=') {
        return [',',')'].includes(w[i+3]) ? segments(w[i+2],true) : undefined;
      }
    }
    return [];
  }
  for(let i=0;i<w.length;i++) {
    if (!name.test(w[i])) continue;
    if (py && w[i+1]==='=' && w[i+2]==='APIRouter' && w[i+3]==='(' && end[i+3]) {
      local.set(w[i],local.has(w[i]) ? undefined : prefix(i+3,end[i+3]));
      i=end[i+3];
      continue;
    }
    if (!server.test(w[i]) || w[i-1]==='.' || w[i+1]!=='.' ||
        w[i+2]!== (py?'include_router':'use') || w[i+3]!=='(' || !end[i+3]) continue;
    const close=end[i+3];
    let id, base;
    if (py && [',',')'].includes(w[i+5])) {
      id=w[i+4];
      base=prefix(i+3,close);
    } else if (!py && w[i+5]===',' && i+7===close) {
      id=w[i+6];
      base=segments(w[i+4],true);
    }
    if (id && name.test(id) && id!==w[i]) {
      if (!mounts.has(id)) mounts.set(id,[]);
      const list=mounts.get(id);
      if (list.length>=16) result.truncated=true;
      else if (base) list.push(base);
    }
    i=close;
  }
  return id=>{
    if (!server.test(id) && !local.has(id) && !mounts.has(id)) return [];
    const suffix=local.has(id) ? local.get(id) : [];
    if (!suffix) return [];
    return (mounts.get(id)??[[]]).map(base=>[...base,...suffix]);
  };
}

function scan(file, root, isFocus, result, routes, index, requests) {
  const py=/\.py$/i.test(file.path);
  if (!py && !/\.[cm]?[jt]sx?$/i.test(file.path)) return;
  const source=lex(file.text,py,result);
  const {words:w,lines,end}=source;
  const prefixes=mountPoints(source,py,result);
  const handlers=new Map();
  let imports;
  if (!py) for (let i=0;i<w.length;i++) {
    if (w[i]!=='function' || !name.test(w[i+1]) || w[i+2]!=='(') continue;
    const brace=end[i+2]+1;
    if (w[brace]==='{' && end[brace]) {
      handlers.set(w[i+1],handlers.has(w[i+1]) ? undefined : [brace,end[brace]]);
    }
  }
  let remaining=limits.tokens;
  for (let i=0;i<w.length;i++) {
    const fetchCall=!py && w[i]==='fetch' && w[i-1]!=='.';
    const dotted=w[i+1]==='.' && verbs.test(w[i+2]) && w[i-1]!=='.';
    if (!fetchCall && !dotted) continue;
    const open=fetchCall ? i+1 : i+3, close=end[open];
    if (w[open]!=='(' || !close || ![',',')'].includes(w[open+2])) continue;
    if (isFocus && (fetchCall || (py ? pythonClient.test(w[i]) : w[i]==='axios'))) {
      if (result.calls.length>=limits.calls) { result.truncated=true; continue; }
      const parts=segments(w[open+1]);
      const method=fetchCall ? fetchMethod(source,open) : w[i+2].toUpperCase();
      if (!parts || !method) continue;
      result.calls.push({path:file.path,line:lines[i],method,parts});
    } else if (dotted && (py ? w[i-1]==='@' : w[open+2]===',')) {
      const bases=prefixes(w[i]);
      if (!bases.length) continue;
      const parts=segments(w[open+1],true);
      if (!parts || !bases.some(base=>base.length+parts.length<=32)) continue;
      if (routes.length>=limits.routes) { result.truncated=true; break; }
      let body=py ? pythonBody(source,i-1,close) : jsBody(source,open,close);
      const route={root,path:file.path,line:lines[i],stores:[]};
      if (typeof body==='string') {
        imports ??= namedImports(source,file.path,index);
        const binding=imports.get(body);
        if (binding && source.top[i]) {
          const {target,imported}=binding;
          if (!requests.has(target)) requests.set(target,new Map());
          const group=requests.get(target);
          if (!group.has(imported)) group.set(imported,[]);
          group.get(imported).push(route);
        }
        body=imports.has(body) ? undefined : handlers.get(body);
      }
      if (body && (remaining-=body[1]-body[0])<0) result.truncated=true;
      else if (body) route.stores=storesIn(source,...body,result);
      for(const base of bases) {
        if (routes.length>=limits.routes) { result.truncated=true; break; }
        if (base.length+parts.length<=32) routes.push({method:w[i+2].toUpperCase(),parts:base.concat(parts),route});
      }
    }
  }
}

export function serviceTrace({project,peers=[],focus,exclusions=[]}) {
  if (!Array.isArray(peers) || peers.length>4 || [project,...peers].some(p=>typeof p!=='string' || !p.trim())) {
    fail('Provide a project root and at most four local peers.');
  }
  const omit=exclusions.map(p=>normalizePath(p).toLowerCase());
  const wanted=normalizePath(focus);
  const seen=new Set(),routes=[];
  const result={schemaVersion:1,roots:1+peers.length,scannedCount:0,truncated:false,calls:[]};
  for (const [root,dir] of [project,...peers].entries()) {
    const scanData=filesIn(dir,omit);
    if (seen.has(scanData.root)) fail('Choose distinct Git checkouts.');
    seen.add(scanData.root);
    if (!root && !scanData.records.some(f=>f.path.normalize('NFC')===wanted)) fail('Focus file unavailable or excluded.');
    result.truncated ||= scanData.truncated;
    result.scannedCount+=scanData.records.length;
    const index=new Map(scanData.records.map(file=>[file.path,file])), requests=new Map();
    for (const file of scanData.records) scan(file,root,!root && file.path.normalize('NFC')===wanted,result,routes,index,requests);
    attachHandlers(requests,result);
  }
  for (const call of result.calls) {
    call.candidates=[];
    for (const {method,parts,route} of routes) {
      if (method!==call.method || parts.length!==call.parts.length ||
          !parts.every((p,i)=>p===null || p===call.parts[i])) continue;
      if (call.candidates.length>=limits.candidates) { result.truncated=true; break; }
      call.candidates.push(route);
    }
    delete call.parts;
  }
  for (const call of result.calls) {
    call.status=result.truncated ? 'partial' : call.candidates.length>1 ? 'ambiguous'
      : call.candidates.length ? 'matched' : 'unresolved';
  }
  return result;
}
