  const trial={regular:selected.map(x=>x.path)};
  diagnostics.trial=trial;
  if (shortlist.length>1) {
    const factors=shortlist.map(x=>({path:x.path,group:0,small:0,only:0,old:0,cluster:0,bare:0,fresh:0,last:0,edits:0,third:0,count:x.count,tail:0,solo:0}));
    for (const [age,c] of commits.entries()) {
      if(c.touched>12 || !c.paths.has(focus))continue;
      const present=factors.filter(x=>c.paths.has(x.path));
      for(const x of present){
        const w=Math.exp(-age/260);
        if(c.touched<=5){x.small++;x.fresh+=w;x.last ||= w}
        if(c.exactPair)x.only++;
        if(c.touched<3)continue;
        x.edits+=w;
        if(c.touched>5) continue;
        x.old+=1;x.group+=w;
        if(c.touched===3)x.third+=w;
        if(present.length>=2)x.cluster+=w;
        else x.bare+=w;
        if(present.includes(factors[0]))x.tail+=w;
      }
    }
    function mult(k,f) {
      trial[k]=shortlist.map((x,i)=>({path:x.path,weight:x.weight*f(factors[i])})).sort((a,b)=>b.weight-a.weight).map(x=>x.path);
      trial[k].push(...trial.regular.slice(shortlist.length));
    }
    const a=factors[0];
    for(const s of [.3,1,2]) {
      for(const key of ['group','small','old','fresh','cluster','bare','last','edits','third']){
        mult(key+s,x=>1+s*x[key]);
        mult(key+'sat'+s,x=>1+s*Math.min(1,x[key]));
        mult(key+'tie'+s,x=>1+s*(x.count>=a.count?Math.min(1,x[key]):0));
      }
      mult('group2'+s,x=>1+s*(x.old>=2));
      mult('cluster2'+s,x=>1+s*(x.cluster>0&&x.old>=2));
      mult('tied2'+s,x=>1+s*(x.old>=2&&x.count>=a.count));
      mult('ratio'+s,x=>1+s*x.old/(1+x.count));
      mult('gfrac'+s,x=>1+s*x.group/(1+x.count));
      mult('notwo'+s,x=>1+s*(a.only===0&&x.old>0));
      mult('groupclose'+s,x=>1+s*(x.count*2>=a.count?Math.min(1,x.group):0));
      mult('steady'+s,x=>1+s*(x.old>0&&x.only>0));
      mult('diverse'+s,x=>1+s*(x.old>0&&x.count>x.old));
      mult('balanced'+s,x=>1+s*(x.old>0&&x.count>=a.count&&x.count>x.old));
    }
  }
