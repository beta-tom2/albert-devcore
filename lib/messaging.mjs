// Look for explicit contracts in local files. Channel keys are kept inside
// this function's scan only. Project code and broker connections stay idle.
import { filesIn, fail } from './scan.mjs';
import { normalizePath } from './plan.mjs';
import { lex } from './services.mjs';

const limits={calls:256,targets:4096,matches:16};
const identifier=/^[A-Za-z_]\w*$/;
const resource=/^[A-Za-z0-9._-]{1,249}$/;
const rpcPath=/^\/(?:[A-Za-z_]\w*\.)*[A-Za-z_]\w*\/[A-Za-z_]\w*$/;
const stubCall=/^(?:unary_unary|unary_stream|stream_unary|stream_stream|makeUnaryRequest|makeServerStreamRequest|makeClientStreamRequest|makeBidiStreamRequest)$/;

function literal(token) {
  if (token?.length<=514 && /^['"]/.test(token) && !token.includes('\\')) return token.slice(1,-1);
}

function proto({words:w,lines,end,top},register) {
  let prefix='';
  for (let i=0;i<w.length;i++) {
    if (!top[i] || w[i]!=='package') continue;
    if (prefix) return;
    let j=i+1;
    while (identifier.test(w[j]) && j<w.length) {
      prefix+=w[j]+'.';
      if (prefix.length>480) return;
      if (w[++j]!=='.') break;
      j++;
    }
    if (!prefix || w[j]!==';') return;
  }
  for (let i=0;i<w.length;i++) {
    if (!top[i] || w[i]!=='service' || !identifier.test(w[i+1]) || w[i+2]!=='{') continue;
    for (let j=i+3;j<end[i+2];j=(end[j]??j)+1) {
      if (w[j]!=='rpc' || !identifier.test(w[j+1]) || w[j+2]!=='(') continue;
      const returns=end[j+2]+1;
      if (w[returns]!=='returns' || w[returns+1]!=='(') continue;
      const key='/'+prefix+w[i+1]+'/'+w[j+1];
      if (key.length<=512 && rpcPath.test(key)) register('grpc',key,lines[j]);
    }
    i=end[i+2];
  }
}

// Only static keys. Reject a spread, a duplicate, a computed name or a
// non-literal contract value even if another property appears trustworthy.
function options({words:w,end},open,sep) {
  const values=new Map();
  for (let i=open+1;i<end[open];) {
    const key=literal(w[i])??w[i];
    if (!identifier.test(key) || values.has(key) || w[i+1]!==sep) return;
    const value=i+2;
    i=value;
    while (i<end[open] && w[i]!==',') i=(end[i]??i)+1;
    if (i===value) return;
    values.set(key,i===value+1?literal(w[value]):undefined);
    i++;
  }
  return values;
}

function bindings(source,isFocus,register,publish) {
  const {words:w,lines,end}=source;
  for (let i=1;i<w.length;i++) {
    if (w[i-1]!=='.' || w[i+1]!=='(') continue;
    const method=w[i], open=i+1, close=end[open];
    const value=[',',')'].includes(w[open+2]) ? literal(w[open+1]) : undefined;
    if (isFocus && stubCall.test(method) && rpcPath.test(value)) publish('grpc',value,lines[i]);
    if (method==='sendToQueue' || method==='consume') {
      if (!value || !resource.test(value) || w[open+2]!==',') continue;
      if (method==='consume') register('amqp',value,lines[i]);
      else if (isFocus) publish('amqp',value,lines[i]);
    }
    if (method==='basic_publish' || method==='basic_consume') {
      const o=options(source,open,'=');
      if (!o) continue;
      const key=method==='basic_publish' ? o.get('routing_key') : o.get('queue');
      if (!key || !resource.test(key)) continue;
      if (method==='basic_consume') register('amqp',key,lines[i]);
      else if (isFocus && o.get('exchange')==='') publish('amqp',key,lines[i]);
    }
    if ((method==='send' || method==='subscribe') && w[open+1]==='{' && end[open+1]===close-1) {
      const o=options(source,open+1,':'), topic=o?.get('topic');
      if (!topic || !resource.test(topic)) continue;
      if (method==='subscribe') register('kafka',topic,lines[i]);
      else if (isFocus && o.has('messages')) publish('kafka',topic,lines[i]);
    }
  }
}

export function messageTrace({project,peers=[],focus,exclusions=[]}) {
  if (!Array.isArray(peers) || peers.length>4 || [project,...peers].some(p=>typeof p!=='string' || !p.trim())) {
    fail('Provide a project root and at most four local peers.');
  }
  const omit=exclusions.map(p=>normalizePath(p).toLowerCase());
  const wanted=normalizePath(focus);
  const seen=new Set(), targets=new Map(), queries=[];
  const result={schemaVersion:1,roots:1+peers.length,scannedCount:0,truncated:false,calls:[]};
  let count=0;
  for (const [root,dir] of [project,...peers].entries()) {
    const scan=filesIn(dir,omit);
    if (seen.has(scan.root)) fail('Choose distinct Git checkouts.');
    seen.add(scan.root);
    if (!root && !scan.records.some(f=>f.path.normalize('NFC')===wanted)) fail('Focus file unavailable or excluded.');
    result.truncated ||= scan.truncated;
    result.scannedCount+=scan.records.length;
    for (const {path,text} of scan.records) {
      if (!/\.(?:[cm]?[jt]sx?|py|proto)$/.test(path)) continue;
      const source=lex(text,path.endsWith('.py'),result);
      if (!source.complete) { result.truncated=true; continue; }
      function register(protocol,name,line) {
        if (count>=limits.targets) { result.truncated=true; return; }
        count++;
        const key=protocol+':'+name;
        if (!targets.has(key)) targets.set(key,[]);
        targets.get(key).push({root,path,line});
      }
      function publish(protocol,name,line) {
        if (queries.length>=limits.calls) { result.truncated=true; return; }
        queries.push({key:protocol+':'+name,kind:protocol==='grpc'?'grpc':'queue',path,line});
      }
      if (path.endsWith('.proto')) proto(source,register);
      else bindings(source,!root && path.normalize('NFC')===wanted,register,publish);
    }
  }
  for (const {key,...call} of queries) {
    const candidates=targets.get(key)??[];
    if (candidates.length>limits.matches) result.truncated=true;
    result.calls.push({...call,candidates:candidates.slice(0,limits.matches)});
  }
  for (const call of result.calls) {
    call.status=result.truncated?'partial':call.candidates.length>1?'ambiguous':call.candidates.length?'matched':'unresolved';
  }
  return result;
}
