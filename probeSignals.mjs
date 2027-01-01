  const orig=selected.map(x=>x.path);
  const trial=diagnostics.trial={regular:orig};
  const all=shortlist.map(x=>({path:x.path,weight:x.weight,n:x.count,sw:sweeps.get(x.path)?.support||0,two:0,tiny:0,compact:0,small:0,single:0,other:0,first:0,last:0,solo:0,distinct:0}));
  let first=true;
  const active=new Map();
  for(const [age,c] of commits.entries()){
    if(!c.paths.size)continue;
    const shared=c.paths.has(focus);
    for(const a of all)if(c.paths.has(a.path)){
      const w=Math.exp(-age/260);
      if(!shared){
        a.solo+=c.touched===1?1:0;
        a.single+=c.touched<=2?1:0;
        a.tiny+=c.touched<=5?1:0;
        a.other+=1;
        a.distinct+=w/Math.sqrt(c.touched);
      }else{
        a.two+=c.exactPair?1:0;
        a.compact+=c.touched<=5?1:0;
        a.small+=c.touched<=12?1:0;
        if(first)a.first++;
        a.last ||= w;
      }
    }
    if(shared)first=false;
    if(!shared&&orig.length<3)for(const path of c.paths)if(!orig.includes(path)){
      const x=active.get(path)||{path,count:0,closed:0,limited:0,n:0,weight:0,via:0};
      x.count++;
      if(c.touched<=5)x.closed++;
      if(c.touched<=24)x.limited++;
      if(c.touched<=12&&selected.some(s=>s.kind==='recurring'&&c.paths.has(s.path)))x.via++;
      x.weight+=Math.exp(-age/260)/Math.sqrt(c.touched);
      active.set(path,x);
    }
  }
  const a=all[0];
  const rerank=(k,f,s)=>{trial[k]=all.map(x=>({path:x.path,weight:x.weight*(1+s*f(x))})).sort((x,y)=>y.weight-x.weight).map(x=>x.path).concat(orig.slice(all.length));};
  for(const [k,f] of Object.entries({
      single:x=>Math.log1p(x.single),tiny:x=>Math.log1p(x.tiny),solo:x=>Math.log1p(x.solo),same:x=>x.n>=a.n?Math.log1p(x.tiny):0,
      odds:x=>x.tiny/(x.other+1),act:x=>Math.log1p(x.distinct),first:x=>x.first,last:x=>x.last,
      together:x=>x.n/(x.n+x.other+1), recent:x=>x.last>a.last&&x.n>=a.n,
      concentrated:x=>x.two/(1+x.n),ratio:x=>x.compact/(1+x.n),both:x=>x.compact&&x.n>=a.n?x.tiny/(1+x.other):0,
      discount:x=>x.sw?0:1, independent:x=>x.sw>0&&x.tiny===0?0:1,
      noBig:x=>x.sw>=2?x.tiny/(1+x.other):1,
      typical:x=>x.small>=a.small&&x.tiny>a.tiny, exact:x=>x.two>=a.two&&x.tiny>a.tiny,
      freq:x=>x.n>a.n&&x.tiny>=a.tiny, word:x=>x.n>=a.n&&fileWords(x.path).some(w=>fileWords(focus).includes(w))
  }))for(const s of [.5,1,2])rerank(k+s,f,s)
  const bucket=[...active.values()].map(x=>({...x,direct:candidates.get(x.path)?.smallest<=96,same:folder(x.path)===dir,scope:moduleName(x.path).scope===scope,word:fileWords(x.path).some(w=>fileWords(focus).includes(w)),sweep:sweeps.has(x.path)}));
  for(const [k,f] of Object.entries({
    direct:x=>x.direct&&x.count>=2, limit:x=>x.direct&&x.limited>=2, direct3:x=>x.direct&&x.count>=3,
    ordinary:x=>x.direct&&x.n===0&&x.closed, cluster:x=>x.via&&x.closed>=2, bridge:x=>x.via>=2, via:x=>x.via&&x.count>=2,
    close:x=>x.same&&x.count>=2,sibling:x=>x.same&&x.limited>=2, word:x=>x.word&&x.count>=2,
    module:x=>x.scope&&x.word&&x.count>=2,related:x=>x.word&&x.limited>=2, family:x=>x.scope&&x.sweep&&x.count>=2,
    compound:x=>x.count>=2&&(x.direct||x.same||x.word&&x.scope)
  }))trial['extra'+k]=orig.concat(bucket.filter(f).sort(rank).map(x=>x.path)).slice(0,3);
