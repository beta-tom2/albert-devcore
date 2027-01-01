// One repository hop after a handler. The caller supplies only filtered
// records. No dynamic module loading, no character offsets in output.
const id=/^[A-Za-z_]\w*$/;
const maxRequests=8192;

function pythonFunction({words:w,lines,cols,end},def) {
  if (w[def]!=='def' || w[def+2]!=='(' || !end[def+2]) return;
  let i=end[def+2]+1;
  while (i<w.length && w[i]!==':' && lines[i]===lines[i-1]) i++;
  if (w[i]!==':') return;
  const first=i+1, indent=cols[w[def-1]==='async'?def-1:def];
  for (i=first;i<w.length;i++) {
    if (lines[i]>lines[i-1] && cols[i]<=indent) break;
    i=end[i] ?? i;
  }
  return {start:first,stop:i,param:def+2,line:lines[def],exported:true};
}

function jsFunction({words:w,lines,end},i) {
  if (w[i+2]!=='(' || !end[i+2]) return;
  let start=end[i+2]+1;
  // Do not mistake a structural TS return type for an implementation.
  if (w[start]===':' && id.test(w[start+1])) {
    start+=2;
    if (w[start-1]==='Promise' && w[start]==='<' && id.test(w[start+1]) && w[start+2]==='>') start+=3;
  }
  if (w[start]!=='{' || !end[start]) return;
  return {start,stop:end[start],param:i+2,line:lines[i],exported:w[i-(w[i-1]==='async'?2:1)]==='export'};
}

function functions(source,py) {
  const {words:w,cols,top}=source;
  const map=new Map();
  for(let i=0;i<w.length;i++) {
    if (w[i]!== (py?'def':'function') || !id.test(w[i+1])) continue;
    if (py ? cols[w[i-1]==='async'?i-1:i]!==0 : !top[i]) continue;
    const fn=py?pythonFunction(source,i):jsFunction(source,i);
    map.set(w[i+1],map.has(w[i+1]) ? undefined : fn);
  }
  return map;
}

export function pythonAction(source,close) {
  let i=close+1;
  if (source.words[i]==='async') i++;
  return pythonFunction(source,i);
}

// Declaration bodies belong to a different lexical scope. Avoid reporting
// their stores or following calls inside closures merely created by a handler.
export function nestedEnd(source,i,stop) {
  const {words:w,end,lines,py}=source;
  if (py) {
    if (w[i]==='def') return pythonFunction(source,i)?.stop ?? stop;
    if (w[i]==='lambda') {
      let j=i+1;
      while (j<stop && lines[i]===lines[j] && ![')',']','}'].includes(w[j])) j=(end[j]??j)+1;
      return j;
    }
    return;
  }
  if (w[i]==='function') {
    const named=w[i+1]!=='(';
    const def=jsFunction(source,named?i:i-1);
    return def ? def.stop+1 : stop;
  }
  if (w[i]!=='=' || w[i+1]!=='>') return;
  let j=i+2;
  if (w[j]==='{') return end[j] ? end[j]+1 : stop;
  while (j<stop && ![';',',',')',']','}'].includes(w[j])) {
    if (j>i+2 && lines[j]!==lines[j-1] && ['return','const','let','var'].includes(w[j])) break;
    j=(end[j]??j)+1;
  }
  return j;
}

export function serviceData(result,parser,storesIn,limits) {
  // Requests collected during route discovery are batched by file and
  // function. Never rescan a dependency once per incoming web request.
  const handlers=new Map(), queries=new Map();
  let requests=0;
  function enqueue(queue,file,fn,request) {
    if (++requests>maxRequests) { result.truncated=true; return; }
    if (!queue.has(file)) queue.set(file,new Map());
    const all=queue.get(file);
    if (!all.has(fn)) all.set(fn,[]);
    all.get(fn).push(request);
  }

  function context(file,source,py,imports,local=functions(source,py)) {
    const {words:w,end,lines}=source;
    let remaining=limits.tokens;
    return function inspect(route,body,topLevel) {
      if (typeof body==='string') {
        if (imports.has(body)) {
          const binding=imports.get(body);
          if (binding && topLevel) enqueue(handlers,binding.target,binding.imported,{route});
          return;
        }
        body=local.get(body);
      }
      if (!body) return;
      if (body.line) route.handler={path:file.path,line:body.line};
      const {start,stop,param}=body;
      if ((remaining-=stop-start)<0) { result.truncated=true; return; }
      const direct=storesIn(source,start,stop,result);
      route.stores=file.path===route.path?direct:direct.map(s=>({...s,path:file.path}));
      if (!source.complete || route.stores.length===limits.stores) return;
      // Refuse to follow a parameter or a local rebinding into an unrelated
      // top-level function. Ignore member calls, constructors and method names.
      const blocked=new Set(), calls=new Map();
      if (param!==undefined) {
        const last=end[param] ?? param;
        if ((remaining-=last-param)<0) {result.truncated=true;return;}
        for(let i=param;i<=last;i++) if (id.test(w[i])) blocked.add(w[i]);
      }
      for(let i=start;i<stop;i++) {
        const skip=nestedEnd(source,i,stop);
        if (skip!==undefined) {
          if (w[i]==='function' || w[i]==='def') blocked.add(w[i+1]);
          i=skip-1;
          continue;
        }
        const name=w[i];
        if (!py && ['let','const','var'].includes(name) && ['{','['].includes(w[i+1])) {
          const close=end[i+1] ?? stop;
          for(let j=i+2;j<close;j++) if (id.test(w[j])) blocked.add(w[j]);
          i=close;
          continue;
        }
        if (py && name==='for') {
          // A comprehension can use its target before the textual binding.
          // Defer all linking until this complete body has been checked.
          for(let j=i+1;j<stop && j<=i+64 && w[j]!=='in';j++) {
            if (id.test(w[j])) blocked.add(w[j]);
          }
        }
        if (!id.test(name) || !imports.has(name) && !local.has(name)) continue;
        if (['let','const','var','class','function','def'].includes(w[i-1]) ||
            w[i+1]==='=' && w[i+2]!=='=') blocked.add(name);
        if (w[i-1]!=='.' && w[i-1]!=='new' && w[i+1]==='(' && end[i+1]<stop &&
            !calls.has(name)) calls.set(name,lines[i]);
      }
      for (const [name,line] of calls) {
        if (blocked.has(name)) continue;
        const binding=imports.get(name);
        if (!binding && (imports.has(name) || !local.get(name))) continue;
        enqueue(queries,binding?.target ?? file,binding?.imported ?? name,
          {route,remote:!!binding,call:{path:file.path,line}});
      }
    };
  }

  function attach() {
    for (const [file,byName] of handlers) {
      const {source,py,imports}=parser(file);
      if (!source.complete) continue;
      const definitions=functions(source,py);
      const inspect=context(file,source,py,imports,definitions);
      for (const [name,targets] of byName) {
        const def=definitions.get(name);
        if (!def?.exported) continue;
        for (const {route} of targets) {
          inspect(route,def,true);
        }
      }
    }

    for (const [file,byName] of queries) {
      const {source,py}=parser(file);
      if (!source.complete) continue;
      const definitions=functions(source,py);
      for (const [name,targets] of byName) {
        const def=definitions.get(name);
        if (!def) continue;
        const stores=storesIn(source,def.start,def.stop,result);
        for (const {route,call,remote} of targets) {
          if (remote && !def.exported) continue;
          for (const store of stores) {
            if (route.stores.length>=limits.stores) {result.truncated=true;break;}
            route.stores.push({...store,path:file.path,via:{path:file.path,line:def.line},call});
          }
        }
      }
    }
  }
  return {context,attach};
}
