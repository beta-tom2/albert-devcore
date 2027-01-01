  const trial={regular:selected.map(x=>x.path)};
  diagnostics.trial=trial;
  const n=shortlist.length;
  const factors=shortlist.map(x=>({path:x.path,sw:sweeps.get(x.path)?.support||0, age:sweeps.get(x.path)?.age??Infinity,joint:x.count,local:folder(x.path)===dir,ext:extension(focus)===extension(x.path),scope:scope&&moduleName(x.path).scope===scope?1:0,same:moduleName(focus).test===moduleName(x.path).test,all:0,count:0,bulk:0,bulkOnly:0,total:0,mass:0,wide:0,last:0,recent:0,lastFocus:0}));
  let shared=0;
  if(n>1) for(const [age,c] of commits.entries()){
    if(!c.touched)continue;
    const g=c.batch||c.wide||c.paths;
    if(!g.size) continue;
    const present=g.has(focus);
    if(present)shared++;
    for(const x of factors)if(g.has(x.path)){
      const w=Math.exp(-age/260);
      x.all+=w;x.total++;
      if(c.touched>=97)x.mass++;
      if(c.touched>=24)x.bulk++;
      if(present){
        x.last ||= w;x.recent+=w;x.count++;
        if(c.touched>=24)x.wide++;
        if(shared===1)x.lastFocus=1;
      }
    }
  }
  function mult(k,f) {
    trial[k]=shortlist.map((x,i)=>({path:x.path,weight:x.weight*f(factors[i])})).sort((a,b)=>b.weight-a.weight).map(x=>x.path);
    trial[k].push(...trial.regular.slice(shortlist.length));
  }
  const a=factors[0]||{};
  for(const s of [.5,1,2]){
    for (const [k,f] of Object.entries({
      activity:x=>Math.log1p(x.all), count:x=>Math.log1p(x.total), shares:x=>Math.log1p(x.count), last:x=>x.lastFocus, recent:x=>x.recent,
      proportion:x=>x.count/(1+x.total), concentrated:x=>x.recent/(1+x.all), final:x=>x.last,
      bulk:x=>x.bulk,only:x=>x.bulk/(1+x.total),any:x=>!!x.bulk, repeat:x=>x.bulk>=2, mass:x=>x.mass, present:x=>x.mass>0,
      tie:x=>x.joint>=a.joint&&x.mass>0,full:x=>x.joint>=a.joint&&x.mass>=2,act:x=>x.joint>=a.joint&&x.all,
      spread:x=>x.joint>=a.joint&&x.bulk>0, tie24:x=>x.joint>=a.joint&&x.wide>0, lastmass:x=>x.mass&&x.lastFocus,
      freshness:x=>x.joint>=a.joint&&x.lastFocus,adj:x=>x.ext&&x.local,both:x=>x.ext&&x.same,
      freq:x=>x.joint>=a.joint?x.count:0
    }))mult(k+s,x=>1+s*Number(f(x)||0));
  }
  const peers=[];
  if(selected.length<3 && sweeps.size)for(const [path,{support}] of sweeps){
    if(trial.regular.includes(path))continue;
    peers.push({path,count:support,weight:input.totals.get(path)||0,dir:folder(path)===dir,
      pkg:moduleName(path).scope===scope, ext:extension(path)===extension(focus),
      same:moduleName(path).test===moduleName(focus).test,
      word:fileWords(path).some(w=>fileWords(focus).includes(w))});
  }
  peers.sort(rank);
  for(const [k,f] of Object.entries({
    corroborate:x=>x.weight>0&&x.count>=2, repeated:x=>x.count>=2,
    repeatPkg:x=>x.count>=2&&x.pkg&&scope, repeatedDir:x=>x.count>=2&&x.dir, named:x=>x.word,active:x=>x.weight>=2,local:x=>x.pkg&&x.weight>=2,
    tied:x=>x.pkg&&x.ext&&x.weight>=2, dual:x=>x.pkg&&x.ext&&x.same&&x.weight>0, repeatedExt:x=>x.ext&&x.count>=2&&x.weight>0,
    related:x=>x.pkg&&x.weight>0&&scope, mirrored:x=>x.word&&(x.count>=2||x.weight>0),
    role:x=>x.ext&&x.same&&x.weight>=2, dense:x=>x.weight>=3
  }))trial['extra'+k]=[...trial.regular,...peers.filter(f).map(x=>x.path)].slice(0,3);
