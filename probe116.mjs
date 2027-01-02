  // Counters for controlled reranking experiments on historical cohorts.
  const paths=selected.map(t=>t.path);
  const info=shortlist.map(x=>[x.weight,prior.find(v=>v.path===x.path)?.weight||0,x.count,
    sweeps.get(x.path)?.support||0,0,0,0,0,0,0,0,0,0,0,0,0,
    fileWords(x.path).some(w=>fileWords(focus).includes(w))?1:0,folder(x.path)===dir?1:0,
    x.path===test?1:0,moduleName(x.path).test!==moduleName(focus).test?1:0,
    extension(x.path)===extension(focus)?1:0,0,0,0,0,0,0,0,0,0,0,0]);
  const history=[0,0,0,0,0,0,0,0,0];
  const wordSet=new Set(fileWords(focus));
  const options=new Map();
  if (info.length>1 || paths.length<3)for(const [age,c] of commits.entries()){
    const ps=c.batch||c.wide||c.paths;
    if(!ps.size)continue;
    const shared=ps.has(focus);
    const n=c.touched;
    if(shared){
      history[0]++;
      if(n===1)history[1]++;
      if(c.exactPair)history[2]++;
      if(n<=5)history[3]++;
      if(n<=12)history[4]++;
      if(n<=96)history[5]++;
      else history[6]++;
      if(ps.size>=2 && n<=96)history[7]++;
      if(c.exactPair&&ps.size===2)history[8]++;
    }
    for(const [i,x] of info.entries())if(ps.has(paths[i])){
      if(shared){
        if(c.exactPair)x[4]++;
        if(n<=5)x[5]++;
        if(n<=12)x[6]++;
        if(n<=96)x[7]++;
        if(!x[8])x[8]=age+1;
        if(!x[9]&&n<=96)x[9]=age+1;
        if(n<=96)x[10]+=Math.exp(-age/260);
        if(c.exactPair)x[11]+=Math.exp(-age/260);
        if(n<=12)x[12]+=Math.exp(-age/260)/Math.sqrt(n);
        if(n>96 && !x[21])x[21]=age+1;
        if(n<=5 && !x[22])x[22]=age+1;
        if(n<=96)x[23]+=1/(n-1);
        if(n>96)x[24]+=Math.exp(-age/260);
        if(n<=96)x[25]+=Math.exp(-age/1000)/Math.sqrt(n-1);
        if(n<=96)x[26]=Math.min(x[26]||n,n);
      }else{
        if(n<=96)x[13]++;
        if(n<=5)x[14]++;
        if(n<=12)x[15]+=Math.exp(-age/260)/Math.sqrt(n);
        if(n>96)x[27]++;
        if(n===1)x[28]++;
        if(!x[29])x[29]=age+1;
        if(n<=96)x[30]+=Math.exp(-age/260)/Math.sqrt(n);
        if(n<=12)x[31]++;
      }
    }
    if(paths.length<3 && !shared&&n<=96)for(const path of ps){
      if(paths.includes(path))continue;
      let v=options.get(path);
      if(!v){v={path,count:0,weight:0,tiny:0,short:0,wide:0,solo:0};options.set(path,v)}
      v.count++;
      if(n<=5)v.tiny++;
      if(n<=12)v.short++;
      if(n===1)v.solo++;
      v.weight+=Math.exp(-age/260)/Math.sqrt(n);
    }
  }
  const extras={};
  if(paths.length<3){
    const peers=Array.from(options.values(),x=>({...x,dir:folder(x.path)===dir,scope:moduleName(x.path).scope===scope,
      word:fileWords(x.path).some(w=>wordSet.has(w)),test:moduleName(x.path).test!==moduleName(focus).test,
      sweep:sweeps.get(x.path)?.support||0,direct:candidates.get(x.path)?.smallest||Infinity,
      ext:extension(x.path)===extension(focus)})).sort(rank);
    for(const [k,f] of Object.entries({
      solo:x=>x.direct<=96&&x.solo, short:x=>x.direct<=12, two:x=>x.direct<=96&&x.count>=2,
      any:x=>x.direct<=96, pair:x=>x.direct===2, exact:x=>x.direct===2&&x.tiny,
      narrow:x=>x.direct<=5&&x.tiny, own:x=>x.direct<=96&&x.tiny, nearby:x=>x.direct<=96&&x.short,
      sweep:x=>x.sweep&&x.short>=2, local:x=>x.sweep&&x.scope&&x.tiny,
      sibling:x=>x.dir&&x.count>=2, near:x=>x.dir&&x.ext&&x.count>=2,
      word:x=>x.word&&x.scope&&x.short, test:x=>x.word&&x.scope&&x.test&&x.tiny,
      indirect:x=>x.dir&&x.ext&&x.short>=2, one:x=>x.dir&&x.ext&&x.solo, name:x=>x.word&&x.scope&&x.tiny,
      module:x=>x.scope&&x.ext&&x.short>=3&&scope, common:x=>x.dir&&x.ext&&x.tiny>=2,
      both:x=>x.direct<=12&&x.count>=2||x.sweep&&x.tiny>=2||x.word&&x.scope&&x.tiny
    })) extras[k]=peers.filter(f).slice(0,3-paths.length).map(x=>x.path);
  }
  diagnostics.trial={paths,history,info,extras};
