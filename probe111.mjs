  const trial = {regular:selected.map(x=>x.path)};
  const features=shortlist.map(x=>{
    const c=candidates.get(x.path);
    const recent=commits.findIndex(y=>y.paths.has(focus)&&y.paths.has(x.path));
    const a=commits.findIndex(y=>y.paths.has(x.path));
    const total=input.totals.get(x.path)||0;
    const compact=commits.filter(y=>y.touched<=5&&y.paths.has(x.path)&&y.paths.has(focus));
    const active=commits.slice(0,200).reduce((s,y,i)=>y.paths.has(x.path)&&y.touched<=8?s+Math.exp(-i/50)/Math.sqrt(y.touched):s,0);
    const similar=moduleName(x.path).stem.replace(/[-_.]/g,'')===moduleName(focus).stem.replace(/[-_.]/g,'');
    const exact=compact.filter(y=>y.touched===2).length;
    return {...x,similar,small:c?.smallest||0,exact,compact:compact.length,total,active,recent:recent<0?99999:recent,last:a<0?99999:a};
  });
  const testRule=(key,fn)=>{
    trial[key]=[...features].sort((a,b)=>b.weight*fn(b)-a.weight*fn(a)).map(v=>v.path).concat(trial.regular.slice(features.length));
  };
  testRule('exact',x=>1+Number(!!x.exact));
  testRule('repeat',x=>1+Number(x.compact>=2));
  testRule('small',x=>1+Number(!!x.compact));
  testRule('name',x=>1+Number(x.similar));
  testRule('local',x=>1+Number(!!dir&&folder(x.path)===dir));
  testRule('frequency',x=>(1+x.total)**0.4);
  testRule('anti',x=>(1+x.total)**(-0.3));
  testRule('activity',x=>1+Math.min(x.active,4));
  testRule('popular',x=>(1+x.active)**1.25);
  testRule('fresh',x=>1+2*Math.exp(-x.recent/50));
  testRule('fresh150',x=>1+4*Math.exp(-x.recent/150));
  testRule('last',x=>1+2*Math.exp(-x.last/40));
  testRule('old',x=>1+Math.exp(-x.recent/400));
  testRule('smallrecent',x=>1+(x.compact?2:0)*Math.exp(-x.recent/150));
  testRule('synergy',x=>1+Math.exp(-x.recent/100)+Math.min(x.active,3));
  testRule('activepair',x=>1+Math.min(x.active,3)*(x.compact?1:0));
  testRule('ext',x=>extension(focus)===extension(x.path)?0.625:1);
  testRule('smallfocus',x=>x.compact?1.6:1);
  testRule('actext',x=>(1+Math.min(x.active,4))*(x.compact&&extension(focus)!==extension(x.path)?1.6:1));
  testRule('activityweak',x=>1+Math.min(x.active*0.5,2));
  testRule('ratio',x=>1+Math.min(x.active,4)/(1+x.total)**0.4);
  testRule('compactact',x=>(1+Math.min(x.active,4))*(x.compact?1.6:1));
  const add= (key,choices)=>trial[key]=[...new Set([...trial.regular,...choices])].slice(0,3);
  const extraChoices=[...candidates.values()].filter(x=>x.count===1&&x.smallest<=24).sort(rank);
  const busy=extraChoices.length?recentActivity(commits,candidates):null;
  const independent=new Set();
  if (selected.length<3 && extraChoices.length) for(const {paths,touched} of commits) {
    if(touched<=12&&!paths.has(focus)) for(const p of paths) independent.add(p);
  }
  add('fill5',extraChoices.filter(x=>x.smallest<=5&&independent.has(x.path)).map(x=>x.path));
  add('fill24',extraChoices.filter(x=>independent.has(x.path)).map(x=>x.path));
  add('fillactive',extraChoices.filter(x=>independent.has(x.path)).map(x=>({...x,weight:x.weight*(1+(busy.get(x.path)||0))})).sort(rank).map(x=>x.path));
  add('fillall',extraChoices.map(x=>x.path));
  diagnostics.trial=trial;