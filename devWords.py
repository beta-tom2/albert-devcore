from pathlib import Path
import json,sys
p=Path('lib/predict.mjs')
s=p.read_text().replace('  if (minor>=14) prioritizeSweeps','  const prev=shortlist.map(x=>({...x}));\n  if (minor>=14) prioritizeSweeps')
p.write_text(s[:s.rindex('  return selected;')]+Path("probeWords.mjs").read_text()+s[s.rindex('  return selected;'):])
d=Path("bench/compare")
m=d/'cohort.mjs'
s=m.read_text().replace('const elapsed=performance.now()-start;',"""if (compact) return {state:normal.diagnostics.state, seedCommits:normal.diagnostics.seedCommits, elapsed:0,scores:normal.diagnostics.trial||{}};
    const elapsed=performance.now()-start;""")
s=s.replace('rows[0].scanMs=',"""const keys=Object.keys(rows.find(r=>r.scores.regular)?.scores||{regular:[]});
  for (const r of rows) if (!r.scores.regular) for(const k of keys) r.scores[k]=[];
  rows[0].scanMs=""")
m.write_text(s)
p=d/'cohort.py'
p.write_text(p.read_text().replace('        ranks, states, rare, timing = isolated(devcore)', """        ranks, states, rare, timing = isolated(devcore)
        def stats(rows):
            return [sum(r[2] for r in rows),sum(r[2] for r in rows if r[0]==2),sum(r[2] for r in rows if 3<=r[0]<=5),sum(r[2] for r in rows if r[0]>=97),sum(r[3] for r in rows), round(sum(r[3]/r[0] for r in rows),5),sum(r[1] for r in rows),sum(r[3] for r in rows if r[0]==2)]
        scores = {k: per_commit(events, paths, v) for k,v in ranks.items() if k=='regular' or v!=ranks['regular']}
        old=stats(scores['regular'])
        return scores['regular'],{k:[round(a-b,4) for a,b in zip(stats(v),old)] for k,v in scores.items() if stats(v)!=old}"""))
sys.path.insert(0,str(d))
import cohort
idx=int(sys.argv[1])
for group,lst in [('ACAD',['group-ac-results','group-ad-results']),('MEGA',['mega114']), *[(s,['replay-'+s.lower()+'114']) for s in ('AABB','XY','VW','TU','RS','PQ','MASS')]]:
    rows=[json.loads(line) for name in lst for line in (d/(name+'.jsonl')).read_text().splitlines()]
    for row in rows[idx::12]:
        try:
            scores,data=cohort.measure(**{k:row[k] for k in ('project','train','tip','group','window')},confirm='review114')
            assert scores==row['scores']['regular']
            print("LAB "+json.dumps(dict(group=group,project=row['project'],data=data),separators=(',',':')),flush=True)
        except Exception as e:
            print("FAIL",row['project'],str(e)[:130],flush=True)
