// Service hints stay inside explicitly selected, filtered inventories. No URL,
// SQL text, absolute checkout name or query parameter belongs in the report.
import { filesIn, fail } from './scan.mjs';
import { normalizePath } from './plan.mjs';
import { resolveTarget } from './relations.mjs';
import { frameworkRoutes } from './frameworks.mjs';
import { clientCalls } from './http-client.mjs';
import { mountGraph, pythonImports } from './service-mounts.mjs';
import { nestedEnd, pythonAction, serviceData } from './service-data.mjs';

const opening = new Map([[')', '('], [']', '['], ['}', '{']]);
const verbs = /^(?:get|head|post|put|patch|delete|options)$/i;
const name = /^[A-Za-z_][A-Za-z_0-9]*$/;
const pythonClient = /^(?:requests|httpx)$/;
const limits = { calls:256, routes:4096, stores:16, candidates:16, tokens:65536 };

// Track delimiters and indentation without evaluating source. Literals are
// opaque, including comments and method-like text inside docstrings.
export function lex(text, py, result) {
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
  return {words,lines,cols,end,top,py,complete:complete && !stack.length};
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
    else if (!part && output.length===parts.length-1) output.push('');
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

function storesIn(source, start, stop, result) {
  const {words:w,lines}=source;
  const stores=[];
  for (let i=start;i<stop;i++) {
    const skip=nestedEnd(source,i,stop);
    if (skip!==undefined) {i=skip-1;continue;}
    if (w[i+1]!=='.' || i+4>=stop) continue;
    let kind, table, access='unknown';
    if (w[i]==='supabase' && ['from','table'].includes(w[i+2]) && w[i+3]==='(' && w[i+5]===')') {
      kind='supabase'; table=literal(w[i+4]);
      if (w[i+6]==='.' && w[i+8]==='(') {
        if (w[i+7]==='select') access='read';
        else if (/^(insert|update|delete|upsert)$/.test(w[i+7])) access='write';
      }
    } else if (w[i]==='prisma' && w[i+3]==='.' && w[i+5]==='(' &&
      /^(?:findMany|findFirst|findUnique|findFirstOrThrow|findUniqueOrThrow|create|update|delete|createMany|deleteMany|updateMany|createManyAndReturn|updateManyAndReturn|count|aggregate|upsert|groupBy)$/.test(w[i+4])) {
      kind='prisma'; table=w[i+2];
      access=/^(find|count|aggregate|groupBy)/.test(w[i+4]) ? 'read' : 'write';
    } else if (/^(?:query|execute)$/.test(w[i+2]) && w[i+3]==='(') {
      // SQLAlchemy's execute(text("...")) and plain driver calls.
      const wrapped=w[i+4]==='text' && w[i+5]==='(' && w[i+7]===')';
      const last=wrapped ? i+8 : i+5;
      if (last>=stop || ![')',','].includes(w[last])) continue;
      const statement=literal(w[wrapped ? i+6 : i+4]);
      kind='sql'; table=sqlTable(statement);
      if (table) access=/^\s*SELECT\b/i.test(statement) ? 'read' : 'write';
    }
    if (!table || !/^[a-zA-Z_]\w{0,62}(?:\.[a-zA-Z_]\w{0,62})?$/.test(table)) continue;
    if (stores.length>=limits.stores) { result.truncated=true; break; }
    stores.push({kind,table,line:lines[i],access});
  }
  return stores;
}

function jsBody({words:w,end}, open, close) {
  // Select only the last handler, not middleware or a neighbouring route.
  let arg=open+3;
  for (let i=arg;i<close;i=(end[i] ?? i)+1) {
    if (w[i]===',' && i+1<close) arg=i+1;
  }
  if (name.test(w[arg]) && arg+1===close) return w[arg];
  if (w[arg]==='async') arg++;
  let param=arg;
  if (w[arg]==='function') {
    arg++;
    if (name.test(w[arg])) arg++;
    param=arg;
    if (!end[arg] || w[end[arg]+1]!=='{') return;
    arg=end[arg]+1;
  } else {
    if (w[arg]==='(' && end[arg]) arg=end[arg]+1;
    else if (name.test(w[arg])) arg++;
    if (w[arg]!=='=' || w[arg+1]!=='>') return;
    arg+=2;
  }
  return {start:arg,stop:close,param};
}

// Only literal named imports from this checkout's filtered inventory.
// Keep ambiguous bindings as unresolved, even if one of the files is hidden.
function namedImports({words:w,lines,end,top,complete}, path, index) {
  const bindings=new Map(), locals=new Set();
  if (!complete) return bindings;
  for (let i=0;i<w.length;i++) {
    if (!top[i]) continue;
    if (/^(?:const|let|var|function|class)$/.test(w[i])) locals.add(w[i+1]);
    if (w[i]!=='import') continue;
    const named=w[i+1]==='{' && end[i+1];
    if (!named && (!name.test(w[i+1]) || w[i+2]!=='from')) continue;
    const close=named || i+1, token=w[close+2], spec=literal(token);
    let target;
    if (w[close+1]==='from' && /^['"]/.test(token) && spec &&
        /^(?:\.\.?\/)+(?:[\w@-][\w@.-]*\/)*[\w@-][\w@.-]*$/.test(spec) &&
        (!w[close+3] || w[close+3]===';' || lines[close+3]>lines[close+2])) {
      target=resolveTarget(index,path,spec);
    }
    if (!named) {
      // Only the router graph consumes a default import. Handler
      // resolution still requires a named declaration.
      const local=w[i+1];
      bindings.set(local,target && target.path!==path && !bindings.has(local)
        ? {target,imported:'default'} : undefined);
      continue;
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

function scan(file, root, isFocus, result, pending, index, parse, graph, data) {
  if (!/\.(?:py|[cm]?[jt]sx?)$/i.test(file.path)) return;
  const {source,py,imports}=parse(file);
  const {words:w,lines,end}=source;
  const clients=isFocus && !py ? clientCalls(file,result,source,index,lex,segments) ?? new Set() : new Set();
  graph.collect(file.path,source,py,imports);
  let inspect;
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
    } else if (dotted && !clients.has(w[i]) && (py ? w[i-1]==='@' : w[open+2]===',')) {
      const parts=segments(w[open+1],true);
      if (!parts) continue;
      if (pending.length>=limits.routes) { result.truncated=true; break; }
      const body=py ? pythonAction(source,close) : jsBody(source,open,close);
      const route={root,path:file.path,line:lines[i],stores:[]};
      inspect ??= data.context(file,source,py,imports);
      inspect(route,body,source.top[i]);
      pending.push({receiver:w[i],method:w[i+2].toUpperCase(),parts,route});
    }
  }
}

export function serviceTrace({project,peers=[],focus,exclusions=[],targetRoot}) {
  if (!Array.isArray(peers) || peers.length>4 || [project,...peers].some(p=>typeof p!=='string' || !p.trim())) {
    fail('Provide a project root and at most four local peers.');
  }
  if (targetRoot!==undefined && (!Number.isInteger(targetRoot) || targetRoot<0 || targetRoot>peers.length)) {
    fail('Choose an integer target root from 0 through the number of peers.');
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
    const index=new Map(scanData.records.map(file=>[file.path,file]));
    const parse=file=>{
      const py=/\.py$/i.test(file.path);
      const source=lex(file.text,py,result);
      const imports=py?pythonImports(source,file.path,index):namedImports(source,file.path,index);
      return {py,source,imports};
    };
    const selected=targetRoot===undefined || targetRoot===root;
    if (selected) frameworkRoutes(scanData.records,root,result,routes,lex,storesIn,limits.routes);
    const graph=mountGraph(result,segments), data=serviceData(result,parse,storesIn,limits), pending=[];
    for (const file of scanData.records) {
      const isFocus=!root && file.path.normalize('NFC')===wanted;
      if (selected || isFocus) scan(file,root,isFocus,result,pending,index,parse,graph,data);
    }
    if (selected) {
      data.attach();
      graph.expand(pending,routes,limits.routes);
    }
  }
  result.calls.sort((a,b)=>a.line-b.line);
  for (const call of result.calls) {
    call.candidates=[];
    for (const {method,parts,route} of routes) {
      if (method!==call.method || parts.length!==call.parts.length ||
          !parts.every((p,i)=>(p===null && call.parts[i]!=='') || p===call.parts[i] ||
            (p instanceof RegExp && (call.parts[i]===null || p.test(call.parts[i]))))) continue;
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
