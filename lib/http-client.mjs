import {resolveTarget} from './relations.mjs';

const id=/^[a-zA-Z_$][\w$]*$/;
const verb=/^(get|post|put|patch|delete|options|head)$/;
const quoted=token=>token && token.length<=1026 && /^['"`]/.test(token) && !token.includes('\\') ? token.slice(1,-1) : undefined;
const prefix=value=>value!==undefined && /^\/(?:[A-Za-z0-9._~-]+\/)*[A-Za-z0-9._~-]*$/.test(value) && !value.startsWith('//');

// Accept an exact single expression. In particular fetch(path, options)
// and a path computed from multiple variables have no reliable method/URL.
function transport({words:w,end,lines}, i) {
  let k=i+2, param;
  if (w[i]==='function') {
    if (w[k]!=='(' || end[k]!==k+2 || w[k+3]!=='{' || w[k+4]!=='return') return;
    param=w[k+1]; k+=5;
  } else {
    if (w[k++]!=='=') return;
    if (w[k]==='axios' && w[k+1]==='.' && w[k+2]==='create') {
      const base=quoted(w[k+7]);
      if (w[k+3]!=='(' || w[k+4]!=='{' || w[k+5]!=='baseURL' || w[k+6]!==':' ||
          w[k+8]!=='}' || w[k+9]!==')' || !prefix(base)) return;
      if (w[k+10] && w[k+10]!==';' && lines[k+10]===lines[k+9]) return;
      return {instance:true,base:base.replace(/\/$/,'')};
    }
    if (w[k]==='async') k++;
    if (w[k]==='(' && end[k]===k+2) { param=w[k+1]; k+=3; }
    else param=w[k++];
    if (w[k++]!=='=' || w[k++]!=='>') return;
  }
  if (!id.test(param) || w[k]!=='fetch' || w[k+1]!=='(') return;
  let base='';
  k+=2;
  if (w[k]!==param) {
    base=quoted(w[k]);
    if (!prefix(base) || w[k+1]!=='+') return;
    k+=2;
  }
  if (w[k]!==param || w[k+1]!==')') return;
  const next=w[k+2];
  if (next && ![';','}'].includes(next) && lines[k+1]===lines[k+2]) return;
  return {instance:false,base};
}

// Allow calls from uncomplicated module-level functions. Fail closed for
// nested closures, parameter collisions and local declarations. Inspect
// each body once, including declarations after the call site.
function safeReceivers({words:w,top,end}, names) {
  const valid=top.slice();
  for(let i=0;i<w.length;i++) {
    if (!top[i]) continue;
    if (w[i]==='function' && w[i+2]==='(' && end[i+2]) {
      const open=end[i+2]+1, stop=end[open];
      if (w[open]!=='{' || !stop) continue;
      const hidden=new Set(w.slice(i+1,open).filter(name=>names.has(name)));
      let nested=false;
      for(let j=open+1;j<stop;j++) {
        if (w[j]==='function' || w[j]==='class' || w[j]==='catch' || (w[j]==='=' && w[j+1]==='>')) nested=true;
        if (['let','const','var'].includes(w[j])) {
          if (['{','['].includes(w[j+1])) nested=true;
          hidden.add(w[j+1]);
        }
      }
      if (!nested) for(let j=open+1;j<stop;j++) valid[j]=!hidden.has(w[j]);
      i=stop;
    } else if (w[i]==='=' && w[i+1]==='>' && w[i+2]!=='{') {
      // Only a parameterless concise arrow is unambiguously unshadowed.
      if (w[i-1]===')' && w[i-2]==='(') continue;
      for(let j=i+2;j<w.length && w[j]!==';' && !['export','const','let','function'].includes(w[j]);j++) {
        valid[j]=false;
        i=j;
      }
    }
  }
  return valid;
}

export function clientCalls(file,result,source,index,lex,segments) {
  const local=new Map(), imported=new Map(), clients=new Set();
  if (!source.complete) return clients;
  function put(map,key,def) { map.set(key,map.has(key)?undefined:def); }
  function collect(file,src,remote) {
    const {words:w,lines,end,top}=src;
    const bindings=remote ? new Map() : local;
    if (!src.complete) return bindings;
    for(let i=0;i<w.length;i++) {
      if (!top[i]) continue;
      if (['function','const','var','let','class'].includes(w[i])) {
        const name=w[i+1];
        const e=w[i-1]==='export'||(w[i-1]==='async' && w[i-2]==='export');
        if (remote && !e) continue;
        const def=['const','function'].includes(w[i]) ? transport(src,i) : null;
        if (id.test(name)) put(bindings,name,def ? {...def,client:{path:file.path,line:lines[i]}} : undefined);
      }
      if (remote || w[i]!=='import'||w[i+1]!=='{'||!end[i+1]) continue;
      const close=end[i+1],spec=quoted(w[close+2]);
      if (w[close+1]!=='from' || !spec || !/^['"]/.test(w[close+2])) continue;
      const target=resolveTarget(index,file.path,spec);
      if (target && target!==file && /\.[cm]?[jt]sx?$/.test(target.path) && !/\.d\.[cm]?ts$/.test(target.path) && !imported.has(target)) {
        if (imported.size>=32) {result.truncated=true;continue;}
        imported.set(target,collect(target,lex(target.text,false,result),true));
      }
      for (let j=i+2;j<close;) {
        const exported=w[j++];
        let alias=exported;
        if (w[j]==='as') { j++;alias=w[j++]; }
        if (!id.test(alias) || !id.test(exported) || (j<close && w[j]!==',')) break;
        put(bindings,alias,imported.get(target)?.get(exported));
        j++;
      }
      i=close;
    }
    return bindings;
  }
  collect(file,source,false);
  const {words:w,lines,end}=source;
  const valid=safeReceivers(source,local);
  for (const [key,def] of local) if (def?.instance) clients.add(key);
  for (let i=0;i<w.length;i++) {
    const def=local.get(w[i]);
    if (!def || !valid[i] || w[i-1]==='.' || w[i-1]==='function') continue;
    const open=def.instance ? i+3 : i+1;
    if (def.instance && (w[i+1]!=='.' || !verb.test(w[i+2]))) continue;
    if (w[open]!=='(' || !end[open] || ![')',','].includes(w[open+2])) continue;
    const token=w[open+1],path=quoted(token);
    if (!path?.startsWith('/') || path.startsWith('//')) continue;
    const parts=segments(token[0]+def.base+path+token[0]);
    if (!parts) continue;
    if (result.calls.length>=256) {result.truncated=true;break;}
    result.calls.push({path:file.path,line:lines[i],method:def.instance?w[i+2].toUpperCase():'GET',parts,client:def.client});
  }
  return clients;
}
