  const records120=new Map();
  const focusWords=new Set(fileWords(focus)),source=moduleName(focus);
  const old=selected.map(x=>x.path);
  function stats(p){
    let a=records120.get(p);if(a)return a;
    const dest=moduleName(p), words=fileWords(p), ds=folder(p),stem=dest.stem,src=source.stem;
    const x=focus.split('/').slice(0,-1), y=p.split('/').slice(0,-1);
    let common=0;
    while(common<x.length&&common<y.length&&x[common]===y[common])common++;
    a=[+(dir===ds),+(!!scope&&scope===dest.scope),+(p===test),+(source.test!==dest.test),+(src===stem),words.filter(w=>focusWords.has(w)).length,
       +(src.length>=4&&stem.length>=4&&(src.includes(stem)||stem.includes(src))),x.length+y.length-2*common,+generic.test(stem),+(extension(p)===extension(focus)),
       candidates.get(p)?.count||0,sweeps.get(p)?.support||0,...Array(34).fill(0)];
    records120.set(p,a);return a;
  }
  for(const p of old)stats(p);
  for(const [age,c] of commits.entries()){
    if(!c.paths.size)continue;
    const n=c.touched, shared=c.paths.has(focus), recent=Math.exp(-age/90), medium=Math.exp(-age/400);
    const mask=old.reduce((x,p,i)=>x|(c.paths.has(p)?1<<i:0),0);
    const close=!!dir && n<=12 && [...c.paths].some(p=>folder(p)===dir);
    for(const p of c.paths)if(p!==focus){
      const a=stats(p);
      a[12]++;a[13]+=recent;a[14]+=medium;a[15] ||= age+1;
      if(n<=5)a[16]+=medium;
      if(n<=12){a[17]++;a[18]+=recent}
      if(shared){
        a[19]++;a[20]+=recent;a[21]+=medium;a[22] ||= age+1;
        if(n<=12){a[23]++;a[24]+=recent}
        if(n<=5){a[25]++;a[26]+=medium}
        a[27+mask]+=medium;
        if(c.paths.size>=2&&c.paths.size<=5)a[35]++;
      }else if(n<=12){
        if(mask)a[36]+=medium;
        if(close)a[37]+=medium;
        if(n===1)a[38]+=medium;
        if(n>=2&&n<=5)a[39]+=medium;
        if(!mask)a[40]+=medium;
        if(!mask)a[41]+=recent;
        if(n>=2)a[42]++;
      }
    }
  }
  const pool=new Set(old);
  for(const x of votes.slice(0,12))pool.add(x.path);
  const all=[...records120].filter(([,a])=>a[17]);
  for(const w of [a=>a[20]+a[21],a=>a[18],a=>a[39],a=>a[36]+a[37],a=>(a[4]+a[5]+a[6]+a[0])*Math.log1p(a[18])]){
    all.sort((a,b)=>w(b[1])-w(a[1])||compare(a[0],b[0]));
    for(const [p,a] of all.slice(0,7))if(w(a))pool.add(p);
  }
  const tracked=[...pool]; const rows=tracked.map(p=>stats(p).map(v=>Math.round(v*1000)/1000));
  diagnostics.trial={old:old.length,n:commits.length,tracked,stats:rows,ever:[...records120.keys()],direct:[...candidates.keys()]};
