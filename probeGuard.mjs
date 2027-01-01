  const trial={regular:selected.map(x=>x.path)};
  diagnostics.trial=trial;
  const n=shortlist.length;
  const factors=shortlist.map(x=>({path:x.path,sw:sweeps.get(x.path)?.support||0,joint:x.count,ext:extension(focus)===extension(x.path),same:moduleName(focus).test===moduleName(x.path).test,small:0,exact:0,medium:0}));
  let mass=0,compact=0;
  if(n>1&&sweeps.size) for(const [age,c] of commits.entries()){
    const g=c.batch||c.wide||c.paths;
    if(!g.has(focus))continue;
    if(c.touched>=97)mass++;
    if(c.touched<=5&&g.size>1)compact++;
    for(const x of factors)if(g.has(x.path)){
      if(c.touched<=5)x.small++;
      if(c.exactPair)x.exact++;
      if(c.touched>5&&c.touched<=96)x.medium++;
    }
  }
  function mult(k,f) {
    trial[k]=shortlist.map((x,i)=>({path:x.path,weight:x.weight*f(factors[i])})).sort((a,b)=>b.weight-a.weight).map(x=>x.path);
    trial[k].push(...trial.regular.slice(shortlist.length));
  }
  const a=factors[0]||{};
  for(const s of [.5,1,2]){
    for (const [k,f] of Object.entries({
      safe:x=>!a.small, safe2:x=>!a.exact, only:x=>!compact, one:x=>compact<=1, two:x=>compact<=2,
      more:x=>mass>=compact, tied:x=>x.small>=a.small, strict:x=>x.small>=a.small&&x.joint>=a.joint,
      pair:x=>x.exact>=a.exact, stable:x=>x.small>=a.small&&x.exact>=a.exact,
      close:x=>x.small>=a.small&&x.joint*2>=a.joint,
      steady:x=>x.joint>=a.joint&&!a.small, exact:x=>x.exact>=a.exact&&x.joint>=a.joint,
      distributed:x=>x.joint>=a.joint&&mass>=compact, many:x=>x.sw>=2,
      common:x=>x.sw>=2&&x.small>=a.small, change:x=>x.small>=a.small&&x.medium>=a.medium,
      matched:x=>x.small>=a.small&&x.same, shared:x=>x.small>=a.small&&x.ext, corroborated:x=>x.ext&&x.same&&!a.small,
      type:x=>x.ext&&x.same&&x.small>=a.small, size:x=>x.small>=a.small&&x.sw>=a.sw,
      guard:x=>!a.small&&x.sw>=2, nearby:x=>!a.small&&x.same,
      capped:x=>x.small>=a.small, both:x=>x.small>=a.small&&x.joint>=a.joint&&x.exact>=a.exact
    }))mult(k+s,x=>1+s*(f(x)?k==='capped'?Math.min(x.sw,3):x.sw:0));
  }
