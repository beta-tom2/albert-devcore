import sys,json
from pathlib import Path
src=Path('lib/predict.mjs')
s=src.read_text().replace('  if (minor>=11) appendActivePeers(selected,focus,candidates,input);','').replace('  if (sweeps) appendSweepSiblings(selected,focus,dir,sweeps,input.totals,candidates);','  if (sweeps) appendSweepSiblings(selected,focus,dir,sweeps,input.totals,candidates);'+Path("probe111.mjs").read_text())
src.write_text(s)
d=Path("bench/compare")
m=d/'cohort.mjs'
s=m.read_text().replace('const elapsed=performance.now()-start;',"""if (release) return {state:normal.diagnostics.state, seedCommits:normal.diagnostics.seedCommits, elapsed:0,scores:normal.diagnostics.trial||{}};
    const elapsed=performance.now()-start;""")
s=s.replace('rows[0].scanMs=',"""const keys=Object.keys(rows.find(r=>r.scores.regular).scores);
  for (const r of rows) if (!r.scores.regular) for(const k of keys) r.scores[k]=[];
  rows[0].scanMs=""")
m.write_text(s)
p=d/'cohort.py'
p.write_text(p.read_text().replace('        if confirm in ("review17", "review18", "review19", "review110"):\n            if extra:', """        if confirm=='review110':
            def stats(rows):
                return [sum(r[1] for r in rows),sum(r[2] for r in rows),sum(r[3] for r in rows),round(sum(r[3]/r[0] for r in rows),6),sum(r[2] for r in rows if r[0]<=5),sum(r[3] for r in rows if r[0]<=5),sum(r[2] for r in rows if r[0]>=97)]
            scores = {k: per_commit(events, paths, v) for k,v in ranks.items()}
            return scores['regular'],{k:stats(v) for k,v in scores.items()}
        if confirm in ("review17", "review18", "review19", "review110"):
            if extra:"""))
sys.path.insert(0,str(d))
import cohort
idx=int(sys.argv[1])
for group,lst in [('PQ',['group-p-results','group-q-results']),('JK',['group-j-results','group-k-results']),('LM',['group-l-results','group-m-results']),('MASS',['replay-mass110']),('NO',['replay-no110'])]:
    rows=[json.loads(line) for name in lst for line in (d/(name+'.jsonl')).read_text().splitlines()]
    for row in rows[idx::12]:
        try:
            scores,data=cohort.measure(**{k:row[k] for k in ('project','train','tip','group','window')},confirm='review110')
            if group in ['PQ','MASS','NO']:assert scores==row['scores']['regular']
            print("LAB "+json.dumps(dict(group=group,project=row['project'],data=data),separators=(',',':')),flush=True)
        except Exception as e:
            print("FAIL",row['project'],str(e)[:130],flush=True)
