  const orig=selected.map(x=>x.path);
  const trial=diagnostics.trial={regular:orig};
  const rerank=(k,a,f)=>{trial[k]=[...a].sort((x,y)=>f(y)-f(x)).map(x=>x.path).concat(orig.slice(a.length));};
  const small=x=>candidates.get(x.path)?.compact||0;
  const sw=x=>sweeps.get(x.path)?.support||0;
  const exact=new Map(),medium=new Map(),narrow=new Map(),last=new Map();
  let tight=0,large=0;
  if (prev.length>1) for (const [age,c] of commits.entries()){
    if((c.wide||c.batch||c.paths).has(focus) && c.touched>96)large++;
    if(!c.paths.has(focus)||c.paths.size<2)continue;
    if(c.touched<=5)tight++;
    for(const x of prev)if(c.paths.has(x.path)){
      const inc=m=>m.set(x.path,(m.get(x.path)||0)+1);
      if(c.exactPair)inc(exact);
      if(c.touched<=12)inc(narrow);
      if(c.touched>5)inc(medium);
      if(!last.has(x.path))last.set(x.path,age);
    }
  }
  const exactN=x=>exact.get(x.path)||0,other=x=>medium.get(x.path)||0,ordinary=x=>other(x)+small(x);
  const recent=x=>last.get(x.path)??Infinity,close=x=>narrow.get(x.path)||0;
  const a=prev[0],b=shortlist[0];
  const boost=x=>sw(x)>=2&&small(x)>=small(a)?sw(x):0;
  for(const [k,f] of Object.entries({
      ordinary:x=>ordinary(x)>=ordinary(a), half:x=>2*ordinary(x)>=ordinary(a), same:x=>x.count>=a.count,
      newer:x=>recent(x)<=recent(a), close:x=>close(x)>=close(a), strict:x=>exactN(x)>=exactN(a),
      tie:x=>x.count>=a.count&&exactN(x)>=exactN(a), tight:x=>!tight,
      zero:x=>!small(a), extra:x=>!small(a)||small(x)>small(a), noExact:x=>!exactN(a),
      more:x=>large>=tight, guard:x=>!tight||large>tight, parity:x=>!tight||sw(x)>tight,
      normal:x=>!tight||ordinary(x)>=ordinary(a), joint:x=>!tight||x.count>=a.count,
      either:x=>!tight||recent(x)<=recent(a), old:x=>false,
      cap:x=>true, cap2:x=>true, weak:x=>true, mild:x=>true, repeat:x=>true
    })){
      rerank(k,prev,x=>x.weight*(1+(f(x)?k==='cap'?Math.min(boost(x),2):k==='cap2'?Math.min(boost(x),4):k==='weak'?boost(x)/(1+tight):k==='mild'?boost(x)/(1+small(a)):k==='repeat'?Math.max(0,boost(x)-1):boost(x):0)));
  }
  for(const [k,f] of Object.entries({
    pair:x=>exactN(x)>exactN(b), also:x=>small(x)>small(b), match:x=>small(x)>=small(b)&&x.count>b.count,
    morePair:x=>exactN(x)>exactN(b)&&x.count>=b.count,strong:x=>exactN(x)&&ordinary(x)>ordinary(b),
    token:x=>close(x)>=close(b)&&fileWords(x.path).some(w=>fileWords(focus).includes(w)),
    freq:x=>x.count>b.count, short:x=>small(x)&&x.count>b.count,
    near:x=>ordinary(x)>ordinary(b)&&recent(x)<recent(b), newPair:x=>exactN(x)&&recent(x)<recent(b),
    narrow:x=>close(x)>close(b),contrast:x=>close(x)>close(b)&&x.count>=b.count,
    agree:x=>small(x)&&ordinary(x)>ordinary(b)
  })) for(const s of [1.5,2,4])rerank(k+s,shortlist,x=>x.weight*(f(x)?s:1));
  const otherPaths=[];
  if(orig.length<3)for(const x of candidates.values())if(!orig.includes(x.path)&&x.smallest<=96)otherPaths.push(x);
  const total=x=>input.totals.get(x.path)||0;
  for(const [k,f] of Object.entries({one:x=>true, short:x=>x.smallest<=5,limited:x=>x.smallest<=12,
      pair:x=>x.smallest===2, active:x=>total(x)>1, above:x=>total(x)>=.75,
      nearby:x=>folder(x.path)===dir, match:x=>extension(x.path)===extension(focus), context:x=>context.has(x.path),
      back:x=>x.smallest<=5||total(x)>1, crossed:x=>total(x)>1&&x.smallest<=24, joined:x=>x.smallest<=8&&total(x)>1
  })) for(const [id,g] of Object.entries({freq:total,weight:x=>x.weight})){
    trial['add'+k+id]=orig.concat(otherPaths.filter(f).sort((a,b)=>g(b)-g(a)||rank(a,b)).map(x=>x.path)).slice(0,3);
  }
