  const exact=new Map(), compact=new Map();
  for (const [age,c] of commits.entries()) {
    if(!c.paths.has(focus)||c.paths.size<2||c.touched>12)continue;
    for(const p of c.paths)if(p!==focus){
      const o=compact.get(p)||{exact:0,recency:0,n:0,close:0};
      o.n++;
      if(c.exactPair){ o.exact++; o.recency+=Math.exp(-age/260);exact.set(p,o); }
      if(c.paths.size===2)o.close++;
      compact.set(p,o);
    }
  }
  const trial={regular:selected.map(x=>x.path)};
  const weight=p=>shortlist.find(x=>x.path===p)?.weight||0;
  const alt=(k,f,min=0)=>{
    const score=p=>f(compact.get(p)||{exact:0,recency:0,n:0,close:0},p,candidates.get(p)||{count:0,weight:0},(input.totals.get(p)||1),weight(p));
    trial[k]=trial.regular.slice().sort((a,b)=>score(b)-score(a));
  };
  for (const s of [0.25,0.5,1,2,5]) {
    alt('ex'+s,(o,p,c,n,w)=>w*(1+s*o.exact));
    alt('two'+s,(o,p,c,n,w)=>w*(1+s*(o.exact>=2)));
    alt('frac'+s,(o,p,c,n,w)=>w*(1+s*o.exact/(c.count||1)));
    alt('close'+s,(o,p,c,n,w)=>w*(1+s*o.close));
    alt('small'+s,(o,p,c,n,w)=>w*(1+s*o.n));
    alt('mass'+s,(o,p,c,n,w)=>w+s*o.exact);
    alt('recent'+s,(o,p,c,n,w)=>w+s*o.recency);
    alt('direct'+s,(o,p,c,n,w)=>w+s*c.count);
    alt('confidence'+s,(o,p,c,n,w)=>w*(1+s*c.count/Math.max(c.count,n)));
    alt('common'+s,(o,p,c,n,w)=>w*(n**Math.min(s,1)));
    alt('rare'+s,(o,p,c,n,w)=>w/(n**Math.min(s,1)));
    alt('recentPair'+s,(o,p,c,n,w)=>w*(1+s*o.recency));
    alt('test'+s,(o,p,c,n,w)=>w*(1+s*(test===p)));
    alt('name'+s,(o,p,c,n,w)=>w*(1+s*fileWords(p).some(x=>fileWords(focus).includes(x))));
    alt('dir'+s,(o,p,c,n,w)=>w*(1+s*(dir===folder(p))));
    alt('ext'+s,(o,p,c,n,w)=>w*(1+s*(extension(p)===extension(focus))));
    alt('cross'+s,(o,p,c,n,w)=>w*(1+s*(extension(p)!==extension(focus))));
  }
  alt('counts',(o,p,c)=>c.count);
  alt('exact',(o)=>o.exact);
  alt('small',(o)=>o.n);
  alt('close',(o)=>o.close);
  const add=(k,list)=>trial[k]=[...new Set([...trial.regular,...list.filter(p=>p!==focus)])].slice(0,3);
  const peers=selected.length===3?[]:[...candidates.values()].sort(rank);
  add('fill2',peers.filter(x=>exact.has(x.path)).map(x=>x.path));
  add('fill5',peers.filter(x=>x.smallest<=5).map(x=>x.path));
  add('fill96',peers.filter(x=>x.smallest<=96).map(x=>x.path));
  const others=selected.length===3?[]:[...context].filter(([p,v])=>p!==focus).map(([p,v])=>({path:p,...v})).sort(rank);
  add('context',others.map(x=>x.path));
  add('ctxLocal',others.filter(x=>folder(x.path)===dir).map(x=>x.path));
  const active=selected.length===3?[]:[...input.totals].filter(([p,v])=>v>=1&&p!==focus).sort((a,b)=>b[1]-a[1]||compare(a[0],b[0])).map(([p])=>p);
  add('nearby',active.filter(p=>folder(p)===dir));
  add('sweep',active.filter(p=>sweeps.has(p)));
  diagnostics.trial=trial;
