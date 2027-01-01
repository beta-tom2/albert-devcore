
  const trial = {regular:selected.map(x=>x.path)};
  appendActivePeers(selected,focus,candidates,input);
  trial.rc1=selected.map(x=>x.path);
  const add= (key,choices)=>trial[key]=[...new Set([...trial.rc1,...choices.filter(p=>p!==focus)])].slice(0,3);
  const active=selected.length===3?[]:[...input.totals].filter(([p,v])=>v>=1&&p!==focus).sort((a,b)=>b[1]-a[1]||compare(a[0],b[0])).map(([p])=>p);
  const peers=selected.length===3?[]:[...candidates.values()].filter(x=>x.count===1).sort(rank);
  const nearby=active.filter(p=>dir&&folder(p)===dir);
  const same=active.filter(p=>moduleName(p).scope===scope);
  const root=active.filter(p=>folder(p)==='');
  const sameExt=same.filter(p=>extension(p)===extension(focus));
  const others=selected.length===3?[]:[...context].filter(([p,v])=>p!==focus).map(([p,v])=>({path:p,...v})).sort(rank);
  const ids=new Map();
  if (selected.length<3) for (const [age,{paths,touched}] of commits.entries()) {
    if (paths.has(focus) || touched>12) continue;
    for(const p of paths){
      const o=ids.get(p)||{path:p,count:0,weight:0};
      o.count++;o.weight+=Math.exp(-age/260)/Math.sqrt(touched);ids.set(p,o);
    }
  }
  const freq=[...ids.values()].filter(x=>x.count>=3).sort(rank).map(x=>x.path);
  const freqNear=freq.filter(p=>dir&&folder(p)===dir);
  const actSet=new Set(freq);
  add('fill5',peers.filter(x=>x.smallest<=5).map(x=>x.path));
  add('fill96',peers.filter(x=>x.smallest<=96).map(x=>x.path));
  add('wide',peers.filter(x=>actSet.has(x.path)).map(x=>x.path));
  add('paired',peers.filter(x=>x.smallest===2&&input.totals.has(x.path)).map(x=>x.path));
  add('same',same);
  add('pkg',scope?same:[]);
  add('sameExt',sameExt);
  add('nearby',nearby);
  add('freqNear',freqNear);
  add('nearTest',nearby.filter(p=>moduleName(p).test!==moduleName(focus).test));
  add('root',root);
  add('common',active);
  add('recent',freq);
  add('recentScope',freq.filter(p=>moduleName(p).scope===scope));
  add('recentPkg',scope?freq.filter(p=>moduleName(p).scope===scope):[]);
  add('context',others.map(x=>x.path));
  add('context2',others.filter(x=>x.count>=2).map(x=>x.path));
  add('contextActive',others.filter(x=>actSet.has(x.path)).map(x=>x.path));
  add('contextDir',others.filter(x=>folder(x.path)===dir).map(x=>x.path));
  add('contextPkg',others.filter(x=>moduleName(x.path).scope===scope).map(x=>x.path));
  const prefix=scope||dir.split('/')[0]+'/';
  add('rootDomain',freq.filter(p=>p.startsWith(prefix)));
  add('nearSweep',active.filter(p=>sweeps.has(p)&&moduleName(p).scope===scope));
  add('nearSweepRecent',freq.filter(p=>sweeps.has(p)&&moduleName(p).scope===scope));
  const relatives=new Map();
  if (selected.length<3) for (const [age,{paths,touched}] of commits.entries()) {
    if (paths.has(focus)||touched>12||paths.size<2)continue;
    for(const via of trial.rc1){
      if(!paths.has(via))continue;
      for(const path of paths){
        if (path===via)continue;
        const item=relatives.get(path)||{path,count:0,weight:0};
        item.count++;item.weight+=(0.1+Math.exp(-age/260))/(touched-1);
        relatives.set(path,item);
      }
    }
  }
  const bridges=[...relatives.values()].sort(rank);
  add('bridge1',bridges.map(x=>x.path));
  add('bridge2',bridges.filter(x=>x.count>=2).map(x=>x.path));
  add('bridge3',bridges.filter(x=>x.count>=3).map(x=>x.path));
  const relative=path=>folder(path).split('/').filter(Boolean).at(-1)?.toLowerCase();
  const comp=p=>moduleName(p).stem.replace(/[-_.]/g,'');
  const folderMatches=p=>comp(p).length>=3&&!generic.test(comp(p))&&[relative(focus),relative(p)].some(Boolean)&&(relative(focus)===comp(p)||relative(p)===comp(focus));
  add('activeNameToFolder',active.filter(folderMatches));
  add('role',active.filter(p=>moduleName(p).stem===moduleName(focus).stem));
  add('roleTest',same.filter(p=>moduleName(p).test!==moduleName(focus).test));
  diagnostics.trial=trial;