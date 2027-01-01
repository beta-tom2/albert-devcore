  const trial={regular:selected.map(x=>x.path)};
  const words=new Set(fileWords(focus));
  const exact=new Map();
  for(const [age,c] of commits.entries())if(c.exactPair&&c.paths.has(focus))for(const p of c.paths)if(p!==focus)exact.set(p, (exact.get(p)||0)+Math.exp(-age/260));
  const mult=(k,f)=>{
    trial[k]=shortlist.map(x=>({...x,weight:x.weight*f(x.path,candidates.get(x.path)||{},fileWords(x.path).some(w=>words.has(w)),exact.get(x.path)||0)})).sort((a,b)=>b.weight-a.weight).map(x=>x.path);
    trial[k].push(...trial.regular.slice(shortlist.length));
  };
  for (const s of [0.5,1,2]) {
    mult('word'+s, (p,c,w)=>1+s*(w&&c.smallest<=5));
    mult('word8'+s, (p,c,w)=>1+s*(w&&c.smallest<=8));
    mult('word12'+s, (p,c,w)=>1+s*(w&&c.smallest<=12));
    mult('word24'+s, (p,c,w)=>1+s*(w&&c.smallest<=24));
    mult('wordjoint'+s, (p,c,w)=>1+s*(w&&c.count>=1));
    mult('wordrepeat'+s, (p,c,w)=>1+s*(w&&c.count>=2));
    mult('same'+s, (p,c,w)=>1+s*(w&&c.smallest<=8&&moduleName(p).scope===scope));
    mult('test'+s, (p,c,w)=>1+s*(test===p&&c.smallest<=8));
    mult('exact'+s, (p,c,w,e)=>1+s*e);
    mult('cap'+s, (p,c,w,e)=>1+s*Math.min(e,1));
    mult('combo'+s, (p,c,w,e)=>1+s*(w&&c.smallest<=8)+0.5*Math.min(e,1));
    mult('combo2'+s, (p,c,w,e)=>1+s*(w&&c.smallest<=12)+0.5*e);
    mult('focus'+s, (p,c,w,e)=>1+s*(w&&compactEdits>=2));
    mult('nosweep'+s, (p,c,w,e)=>1+s*(w&&!sweeps.size));
    mult('local'+s, (p,c,w,e)=>1+s*(w&&dir===folder(p)));
    mult('tight'+s, (p,c,w,e)=>1+s*(w&&c.smallest<=5&&c.count>=2));
  }
  const add=(k,list)=>trial[k]=[...new Set([...trial.regular,...list.filter(p=>p!==focus)])].slice(0,3);
  const active=selected.length===3?[]:[...input.totals].filter(([p,v])=>v>=1&&p!==focus&&sweeps.has(p)).sort((a,b)=>b[1]-a[1]||compare(a[0],b[0])).map(([p])=>p);
  add('sweepJoint',active.filter(p=>candidates.has(p)));
  add('sweepJointLocal',active.filter(p=>candidates.has(p)&&moduleName(p).scope===scope));
  add('sweepRepeat',active.filter(p=>sweeps.get(p).support>=2));
  add('sweepLocal',active.filter(p=>moduleName(p).scope===scope));
  add('sweep2',active.filter(p=>input.totals.get(p)>=2));
  add('sweep3',active.filter(p=>input.totals.get(p)>=3));
  diagnostics.trial=trial;
