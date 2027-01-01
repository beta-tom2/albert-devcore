  const trial={regular:selected.map(x=>x.path)};
  diagnostics.trial=trial;
  const n=shortlist.length;
  const factors=shortlist.map(x=>({path:x.path,sw:sweeps.get(x.path)?.support||0, age:sweeps.get(x.path)?.age??Infinity,joint:x.count,local:folder(x.path)===dir,ext:extension(focus)===extension(x.path),scope:scope&&moduleName(x.path).scope===scope?1:0,same:moduleName(focus).test===moduleName(x.path).test, bulk:0,bulkAll:0,activity:0,mass:0,wide:0,weight:0}));
  let shared=0;
  if(n>1) for(const [age,c] of commits.entries()){
    if(!c.touched)continue;
    const g=c.batch||c.wide||c.paths;
    if(!g.size) continue;
    const present=g.has(focus);
    if(present&&c.touched>=97)shared++;
    for(const x of factors)if(g.has(x.path)){
      const w=Math.exp(-age/260);
      if(c.touched>=97){
        x.bulkAll++;if(present){x.bulk+=w;x.mass++;x.weight+=w/Math.sqrt(c.touched);}
      }else if(c.touched>=12&&present)x.wide+=w;
      else x.activity+=w;
    }
  }
  function mult(k,f) {
    trial[k]=shortlist.map((x,i)=>({path:x.path,weight:x.weight*f(factors[i])})).sort((a,b)=>b.weight-a.weight).map(x=>x.path);
    trial[k].push(...trial.regular.slice(shortlist.length));
  }
  const a=factors[0]||{};
  for(const s of [.5,1,2]){
    for (const [k,f] of Object.entries({
      repeated:x=>x.mass>=2, any:x=>!!x.sw, recent:x=>Math.exp(-x.age/320), support:x=>x.sw, bulk:x=>x.bulk,
      specific:x=>x.mass/(1+x.bulkAll), ratio:x=>x.sw/(1+x.joint), steady:x=>x.mass>=2&&x.joint>=a.joint,
      shared:x=>x.mass>0&&x.joint>=a.joint, tied:x=>x.joint>=a.joint?x.sw:0, group:x=>x.mass>0&&x.local,
      common:x=>x.sw>0&&x.ext, peer:x=>x.sw>0&&x.same,
      scope:x=>x.sw>0&&x.scope, split:x=>x.sw>0&&candidates.get(x.path)?.smallest<=96,
      concentrated:x=>x.sw>=2&&x.sw*2>=shared, sparse:x=>x.sw>0&&compactEdits<4,
      exclusive:x=>x.sw>0&&x.sw===shared, dominant:x=>x.mass/(1+x.activity),
      similarity:x=>x.sw/Math.sqrt(1+x.bulkAll), fresh:x=>Math.min(1,x.bulk), related:x=>x.wide+x.bulk,
      corroborated:x=>x.sw&&x.joint>=a.joint&&x.ext, wide:x=>x.wide, activity:x=>x.sw&&Math.log1p(x.activity),
      role:x=>x.sw&&x.ext&&x.same, family:x=>x.sw&&x.ext&&x.local, package:x=>x.scope,
      relative:x=>x.sw&&x.mass===x.bulkAll, older:x=>x.sw&&x.age>250, test:x=>x.same, near:x=>x.local
    }))mult(k+s,x=>1+s*Number(f(x)||0));
  }
