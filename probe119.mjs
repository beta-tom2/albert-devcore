  const pool = new Map(selected.map(x=>[x.path,x]));
  for(const x of votes.slice(0,16))if(!pool.has(x.path))pool.set(x.path,x);
  const old=selected.map(x=>x.path);
  const wordSet=new Set(fileWords(focus));
  const others=[...candidates.values()].filter(x=>!pool.has(x.path)&&x.smallest<=24);
  for(const x of others.sort(rank).slice(0,4))pool.set(x.path,x);
  for(const x of others.filter(x=>fileWords(x.path).some(w=>wordSet.has(w))||moduleName(x.path).stem===moduleName(focus).stem).slice(0,3))pool.set(x.path,x);
  const tracked=[...pool.keys()];
  const stats=new Map(tracked.map((p,i)=>{
    const direct=candidates.get(p),same=folder(p)===dir;
    return [p,[direct?.count||0,direct?.exactPairs||0,direct?.shortEdits||0,direct?.compact||0,
        sweeps.get(p)?.support||0,direct?.smallest||0,+(same),+(scope&&moduleName(p).scope===scope||false),
        +(extension(focus)===extension(p)),+(p===test),+(moduleName(focus).test!==moduleName(p).test),+fileWords(p).some(x=>wordSet.has(x)),
        0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
        Math.round((pool.get(p).weight||0)*100),+(p===before),+(p===early),+(p===last),
        +(moduleName(focus).test),+!!scope,+(moduleName(p).test),+(moduleName(p).stem===moduleName(focus).stem),
        0,0,0,0,0,0,0,0,0,0
    ]];
  }));
  for(const [p,row]of stats) {
    const stem=moduleName(p).stem, c=moduleName(focus).stem;
    const words=fileWords(p),v=votes.findIndex(x=>x.path===p);
    const dirs=p.split('/').slice(0,-1),seed=focus.split('/').slice(0,-1);
    let common=0;
    while(common<Math.min(seed.length,dirs.length)&&seed[common]===dirs[common])common++;
    row.push(v+1,words.filter(w=>wordSet.has(w)).length,
      +(stem.length>=4&&c.length>=4&&(stem.includes(c)||c.includes(stem))),
      seed.length+dirs.length-2*common, +generic.test(stem),+generic.test(c),
      ...Array(24).fill(0));
  }
  const h=[0,0,0,0,0,0,0];
  const samples=new Set();
  for(const [age,c] of commits.entries()){
    if(!c.paths.size)continue;
    const shared=c.paths.has(focus);
    const n=c.touched;
    if(shared){
      h[0]++; if(n<=5)h[1]++; if(n<=12)h[2]++; if(n===1)h[3]++; if(c.exactPair)h[4]++; if(c.paths.size>=2)h[5]++; if(age<100)h[6]++;
    }
    const a=age+1, r1=Math.exp(-age/70), r2=Math.exp(-age/330),r3=Math.exp(-age/1800);
    const mask=[0,1,2].reduce((m,j)=>m|((old[j]&&c.paths.has(old[j]))?1<<j:0),0);
    for(const p of c.paths) {
      const row=stats.get(p);
      if(!row) continue;
      row[40]++;
      if(age<80)row[41]++;
      if(age<300)row[42]++;
      if(shared){
        row[56+mask]++;
        row[64+mask]+=r2;
        if(n<=12)row[72+mask]++;

        if(age<80)row[43]++;
        if(age<300)row[44]++;
        if(c.exactPair)row[45]+=r2;
        if(c.paths.size===2)row[46]+=r2;
        if(c.paths.size<=5)row[47]+=r2;
        row[48]+=r2/Math.max(1,c.paths.size-1);
        row[49]+=1/Math.max(1,c.paths.size-1);
        row[12]++; row[13] ||= a;
        row[14]+=r1;row[15]+=r2;row[16]+=r3;
        row[17]+=1/(n-1);row[18]+=r1/Math.sqrt(n-1);row[19]+=r2/Math.sqrt(n-1);row[20]+=r3/Math.sqrt(n-1);
        if(n<=12)row[21] ||=a;
        if(n<=5)row[22] ||=a;
        if(c.paths.size===2)row[23]++;
        if(c.paths.size<=5)row[24]++;
      }else{
        row[25]++;row[26] ||=a;
        row[27]+=r1;row[28]+=r2;row[29]+=r3;
        if(n<=5)row[30]++;
        if(n===1)row[31]++;
      }
    }
  }
  for(const row of stats.values())for (const i of [14,15,16,17,18,19,20,27,28,29,45,46,47,48,49,64,65,66,67,68,69,70,71])row[i]=Math.round(row[i]*1000);
  diagnostics.trial={old:old.length,n:shortlist.length,h,tracked,stats:[...stats.values()]};
