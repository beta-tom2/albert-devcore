  const orig=selected.map(x=>x.path);
  const trial=diagnostics.trial={regular:orig};
  const b=shortlist[0];
  const words=new Set(fileWords(focus));
  const fs=shortlist.map(x=>({path:x.path,word:fileWords(x.path).some(w=>words.has(w)),small:candidates.get(x.path)?.compact||0,close:0,exact:0,group:candidates.get(x.path)?.groupEdits||0,sweep:sweeps.get(x.path)?.support||0,weight:x.weight,n:x.count}));
  if(fs.length>1)for(const c of commits)if(c.touched<=12&&c.paths.has(focus)){
    for(const x of fs)if(c.paths.has(x.path)){
      x.close++;if(c.exactPair)x.exact++;
    }
  }
  const a=fs[0];
  for(const [k,f] of Object.entries({
     one:x=>x.close,small:x=>x.small,compact:x=>x.small>=a.small&&x.small,
     exact:x=>x.exact>=a.exact&&x.close,pair:x=>x.exact,repeat:x=>x.close>=2,
     smallPair:x=>x.small&&x.exact>=a.exact, plain:x=>x.close&&x.n>=a.n,
     safe:x=>x.close&&x.sweep>=a.sweep, mass:x=>x.close&&(!a.sweep||x.sweep>=2),
     improve:x=>x.close&&(!a.sweep||x.small>=a.small), focused:x=>x.small&&x.sweep>=a.sweep,
     old:x=>x.n>=a.n,any:x=>true,seen:x=>x.n&&a.n, test:x=>x.close&&a.path!==test,
     tied:x=>x.close&&x.close===a.close,local:x=>x.close&&folder(x.path)===dir,
     strict:x=>x.close&&x.small>=a.small, both:x=>x.close&&x.exact>=a.exact&&x.sweep>=a.sweep,
     group:x=>x.close&&x.group>=a.group, common:x=>x.close&&a.close,
     tight:x=>x.small&&a.small, short:x=>x.small&&x.n>=a.n
  }))for(const mult of [1.25,1.5,2]){
    trial[k+mult]=fs.map(x=>({path:x.path,weight:x.weight*(x.word&&x.close>=a.close&&f(x)?mult:1)})).sort((x,y)=>y.weight-x.weight).map(x=>x.path).concat(orig.slice(fs.length));
  }
