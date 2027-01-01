// Additional HTTP providers. Use filtered files and the service tokenizer only.
// Never compile a route supplied by a project into a regular expression.
import { posix } from 'node:path';

const identifier = /^[a-zA-Z_]\w*$/;
const verb = /^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/;
const integer = /^\d+$/, slug = /^[A-Za-z0-9_-]+$/;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function quoted(word) {
  if (word && word.length<=1026 && /^['"]/.test(word) && !word.includes('\\')) return word.slice(1,-1);
}

function parts(path,framework) {
  if (path===undefined || path.length>1024 || path.includes('//')) return;
  if (path==='' || path==='/') return [];
  const input=path.replace(/^\//,'').split('/'), output=[];
  if (input.length>32) return;
  for (const [i,part] of input.entries()) {
    if (part==='' && i===input.length-1) output.push('');
    else if (/^[A-Za-z0-9_.~-]+$/.test(part) && !['.','..'].includes(part)) output.push(part);
    else if (framework==='next' && /^\[\w+\]$/.test(part)) output.push(null);
    else if (framework==='django' && /^<(?:str:)?\w+>$/.test(part)) output.push(null);
    else if (framework==='django' && /^<int:\w+>$/.test(part)) output.push(integer);
    else if (framework==='django' && /^<slug:\w+>$/.test(part)) output.push(slug);
    else if (framework==='django' && /^<uuid:\w+>$/.test(part)) output.push(uuid);
    else if (framework==='aspnet' && /^\{\w+:(int|long)\}$/.test(part)) output.push(/^-?\d+$/);
    else if (framework==='aspnet' && /^\{\w+:guid\}$/.test(part)) output.push(uuid);
    else if ((framework==='spring'||framework==='aspnet') && /^\{\w+\}$/.test(part)) output.push(null);
    else return;
  }
  return output;
}

function nextRoutes(file,s,emit) {
  const match=/(?:^|\/)app\/((?:[^/]+\/)*)route\.[jt]sx?$/.exec(file.path);
  if (!match) return;
  const folders=match[1].split('/').filter(Boolean);
  if (folders.some(p=>/^[_@]/.test(p))) return;
  const path=folders.filter(p=>!/^\([\w-]+\)$/.test(p)).join('/');
  const {words:w,lines,end,top}=s;
  for (let i=0;i<w.length;i++) {
    if (!top[i] || w[i]!=='export') continue;
    if (w[i+1]==='const' && verb.test(w[i+2]) && w[i+3]==='=') {
      const arg=w[i+4]==='async'?i+5:i+4;
      const arrow=w[arg]==='('?end[arg]+1:identifier.test(w[arg])?arg+1:-1;
      if (w[arrow]!=='=' || w[arrow+1]!=='>') continue;
      const body=arrow+2;
      if (w[body]==='{') emit('next',w[i+2],path,lines[i],body,end[body]);
      else if (w[body] && w[body]!==';') emit('next',w[i+2],path,lines[i]);
      continue;
    }
    const fn=w[i+1]==='async'?i+2:i+1;
    const method=w[fn+1];
    if (w[fn]!=='function' || !verb.test(method) || w[fn+2]!=='(') continue;
    const body=end[fn+2]+1;
    if (w[body]==='{') emit('next',method,path,lines[i],body,end[body]);
  }
}

// Spring and ASP.NET place class-level prefixes before endpoint attributes.
// Track them only within the declaring class. Reject dynamic or multi-path
// declarations instead of treating an unknown prefix as the root.
function attribute(s,i,cs) {
  const {words:w,end}=s;
  if (w[i]!== (cs?'[':'@')) return;
  const name=w[i+1];
  if (!identifier.test(name)) return;
  const open=i+2, hasArgs=w[open]==='(', last=hasArgs?end[open]:i+1;
  let path='';
  if (hasArgs && last>open+1) {
    const first=!cs && ['path','value'].includes(w[open+1]) && w[open+2]==='=' ? open+3 : open+1;
    path=last===first+1 ? quoted(w[first]) : undefined;
  }
  if (cs && end[i]!==last+1) path=undefined;
  return {name,path,last:cs?end[i]:last};
}

function controllers(s,cs,emit) {
  const {words:w,lines,end}=s, framework=cs?'aspnet':'spring';
  const prefix=cs?'Route':'RequestMapping';
  let annotations=[];
  for (let i=0;i<w.length;i++) {
    if (cs && w[i]==='app' && w[i-1]!=='.' && w[i+1]==='.' && /^Map(Get|Head|Post|Put|Patch|Delete|Options)$/.test(w[i+2])) {
      const open=i+3, close=end[open];
      if (w[open]!=='(' || !close || w[open+2]!==',') continue;
      const path=quoted(w[open+1]);
      if (path?.startsWith('/')) emit(framework,w[i+2].slice(3).toUpperCase(),path,lines[i],open+3,close);
      i=close;
      continue;
    }
    const a=attribute(s,i,cs);
    if (a) { annotations.push(a); i=a.last; continue; }
    if (w[i]===';' || w[i]==='{' || w[i]==='}') {
      annotations=[];
      continue;
    }
    if (w[i]!=='class') continue;
    const attrs=annotations;
    annotations=[];
    const controller=w[i+1];
    if (!attrs.some(a=>cs ? a.name==='ApiController' : ['RestController','Controller'].includes(a.name)) &&
        !(cs && /Controller$/.test(controller))) continue;
    const bases=attrs.filter(a=>a.name===prefix);
    let base=bases.length?bases[0].path:'';
    if (bases.length>1 || base===undefined || !identifier.test(controller)) continue;
    if (cs) base=base.replaceAll('[controller]',controller.replace(/Controller$/,'').toLowerCase());
    let open=i+2;
    while (open<i+80 && open<w.length && !['{',';'].includes(w[open])) open++;
    if (w[open]!=='{' || !end[open]) continue;
    let pending;
    for (let j=open+1;j<end[open];j++) {
      const attr=attribute(s,j,cs);
      if (attr) {
        const method=(cs ? /^Http(Get|Head|Post|Put|Patch|Delete|Options)$/ :
          /^(Get|Post|Put|Patch|Delete)Mapping$/).exec(attr.name)?.[1];
        if (attr.name===prefix || method && pending) pending={};
        else if (method) pending={method:method.toUpperCase(),path:attr.path,line:lines[j]};
        j=attr.last;
      } else if (w[j]==='{') {
        if (pending?.path!==undefined && !(cs && pending.path.startsWith('/'))) {
          const path=[base.replace(/\/$/,''),pending.path.replace(/^\//,'')].filter(Boolean).join('/');
          emit(framework,pending.method,path,pending.line,j,end[j]);
        }
        pending=undefined;
        j=end[j];
      } else if (w[j]===';') {
        if (cs && pending?.path!==undefined && !pending.path.startsWith('/')) {
          const path=[base.replace(/\/$/,''),pending.path].filter(Boolean).join('/');
          emit(framework,pending.method,path,pending.line);
        }
        pending=undefined;
      } else j=end[j]??j;
    }
    i=end[open];
  }
}

function decoratorMethods(s,i) {
  const {words:w,end}=s;
  if (['require_GET','require_POST'].includes(w[i+1])) return [w[i+1].slice(8)];
  if (w[i+1]==='require_safe') return ['GET','HEAD'];
  if (!['require_http_methods','api_view'].includes(w[i+1]) || w[i+2]!=='(' ||
      w[i+3]!=='[' || end[i+2]!==end[i+3]+1) return [];
  const methods=new Set();
  for (let j=i+4;j<end[i+3];j+=2) {
    const method=quoted(w[j]);
    if (!verb.test(method) || ![',',']'].includes(w[j+1])) return [];
    methods.add(method);
  }
  return [...methods];
}

function pythonViews(file,s,storesIn,result) {
  const {words:w,cols,lines,end}=s, views=new Map();
  let verbs;
  for (let i=0;i<w.length;i++) {
    if (cols[i]!==0) continue;
    if (w[i]==='@') {
      const methods=decoratorMethods(s,i);
      if (methods.length) verbs=verbs?[]:methods;
      continue;
    }
    if (w[i]==='async') i++;
    if (w[i]==='def' && w[i+2]==='(') {
      const key=w[i+1];
      let colon=end[i+2]+1;
      while (colon<w.length && lines[colon]===lines[colon-1] && w[colon]!==':') colon++;
      let stop=colon+1;
      while (stop<w.length && cols[stop]!==0) stop++;
      if (!verbs?.length || views.has(key) || w[colon]!==':') views.set(key,undefined);
      else {
        const stores=storesIn(s,colon+1,stop,result).map(store=>({...store,path:file.path}));
        views.set(key,{verbs,stores,handler:{path:file.path,line:lines[i]}});
      }
    }
    verbs=undefined;
  }
  return views;
}

function django(file,s,emit,lookup) {
  const {words:w,lines,cols,end}=s;
  const local=lookup(file.path);
  const names=new Map(local), dir=posix.dirname(file.path);
  let patterns, qualified;
  for (let i=0;i<w.length;i++) {
    if (cols[i]!==0) continue;
    if (w[i]==='from' && w[i+1]==='.' && w[i+2]==='import' && w[i+3]==='views' &&
        (i+4===w.length || lines[i+4]>lines[i+3])) {
      qualified=lookup(posix.join(dir,'views.py'));
    }
    if (w[i]==='from' && w[i+1]==='.' && w[i+2]==='views' && w[i+3]==='import') {
      const imported=lookup(posix.join(dir,'views.py'));
      for (let j=i+4;j<w.length && lines[j]===lines[i] && identifier.test(w[j]);j++) {
        const original=w[j];
        if (w[j+1]==='as') j+=2;
        names.set(w[j],names.has(w[j])?undefined:imported?.get(original));
        if (w[++j]!==',') break;
      }
    }
    if (w[i]==='urlpatterns' && w[i+1]==='=' && w[i+2]==='[') {
      if (patterns) return;
      patterns=i+2;
    }
  }
  if (!patterns) return;
  for (let i=patterns+1;i<end[patterns];i=(end[i]??i)+1) {
    if (w[i]!=='path' || w[i+1]!=='(' || w[i+3]!==',') continue;
    const member=w[i+4]==='views' && w[i+5]==='.';
    if (![',',')'].includes(w[member?i+7:i+5])) continue;
    const path=quoted(w[i+2]), view=member?qualified?.get(w[i+6]):names.get(w[i+4]);
    if (!view || path===undefined || path.startsWith('/')) continue;
    for (const method of view.verbs) emit('django',method,path,lines[i],undefined,undefined,view);
  }
}

export function frameworkRoutes(records,root,result,routes,lex,storesIn,maxRoutes=4096) {
  const index=new Map(records.map(f=>[f.path,f])), cache=new Map();
  const lookup=(path,s)=>{
    if (!cache.has(path) && index.has(path)) {
      const file=index.get(path), source=s??lex(file.text,true,result);
      cache.set(path,source.complete ? pythonViews(file,source,storesIn,result) : new Map());
    }
    return cache.get(path);
  };
  for (const file of records) {
    const urls=/(?:^|\/)urls\.py$/.test(file.path);
    const next=/(?:^|\/)app\/(?:[^/]+\/)*route\.[jt]sx?$/.test(file.path);
    if (!urls && !next && !/\.(?:cs|java)$/.test(file.path)) continue;
    const s=lex(file.text,urls,result);
    if (!s.complete) continue;
    let budget=65536;
    const emit=(framework,method,path,line,begin,stop,view)=>{
      if (routes.length>=maxRoutes) { result.truncated=true; return; }
      const pattern=parts(path,framework);
      if (!pattern) return;
      const route={root,path:file.path,line,framework,stores:[]};
      if (view) Object.assign(route,{handler:view.handler,stores:view.stores});
      else if (begin!==undefined) {
        if ((budget-=stop-begin)<0) result.truncated=true;
        else route.stores=storesIn(s,begin,stop,result);
      }
      routes.push({method,parts:pattern,route});
    };
    if (urls) { lookup(file.path,s); django(file,s,emit,lookup); }
    else if (next) nextRoutes(file,s,emit);
    else controllers(s,file.path.endsWith('.cs'),emit);
  }
}
