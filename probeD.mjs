  const trial={regular:selected.map(x=>x.path)};
  diagnostics.trial=trial;
  const add=(k,list)=>trial[k]=[...new Set([...trial.regular,...list.filter(p=>p!==focus)])].slice(0,3);
  const related=new Map();
  if(selected.length<3){
    for(const c of commits){
      if(c.touched>12||c.paths.has(focus))continue;
      for(const path of c.paths) {
        if(trial.regular.includes(path))continue;
        const x=related.get(path)||{path,count:0,weight:0,cross:0,link:0,bridge:0,small:0};
        x.count++;
        if(c.touched<=5)x.small++;
        if(c.touched<=5)for(const peer of c.paths)if(peer!==path&&candidates.has(peer)){
          if(candidates.get(peer).smallest<=5)x.cross++;
          if(candidates.get(peer).count>=2)x.bridge++;
          if(trial.regular.includes(peer))x.link++;
        }
        x.weight=candidates.get(path)?.weight||0;
        related.set(path,x);
      }
    }
  }
  const arr=[...related.values()].sort(rank);
  for(const n of [3,5,8,12,24,96]){
    const direct=arr.filter(x=>candidates.get(x.path)?.smallest<=n);
    for(const flag of ['small','cross','link','bridge','count'])add(flag+n,direct.filter(x=>x[flag]).map(x=>x.path));
    add('triple'+n,direct.filter(x=>x.small&&candidates.get(x.path).smallest>=3).map(x=>x.path));
    add('peer'+n,direct.filter(x=>x.small&&extension(x.path)===extension(focus)).map(x=>x.path));
  }
  for(const flag of ['cross','bridge','link'])for(const n of [1,2,3])
    add(flag+'activity'+n,arr.filter(x=>x[flag]&&x.count>=n).map(x=>x.path));
  for (const n of [3,4,5,8,12]) {
    const direct=selected.length===3?[]:[...candidates.values()].filter(x=>x.count===1&&x.smallest<=n&&x.smallest>=3).sort(rank);
    add('raw'+n,direct.map(x=>x.path));
    add('anchor'+n,direct.filter(x=>commits.some(c=>c.touched<=n&&c.paths.has(focus)&&c.paths.has(x.path)&&selected.some(a=>a.count>=2&&c.paths.has(a.path)))).map(x=>x.path));
    add('scope'+n,direct.filter(x=>scope&&moduleName(x.path).scope===scope).map(x=>x.path));
  }
