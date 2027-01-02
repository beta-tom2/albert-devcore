"""Follow individual first-hit changes over four versions in the old AC and AD histories."""
import sys,json
from pathlib import Path
from collections import Counter
d=Path("bench/compare")
sys.path.insert(0,str(d))
import cohort
p=d/"cohort.mjs"
p.write_text(p.read_text().replace('scores:{regular:regularPaths,baseline}',"""scores:{regular:regularPaths,baseline,
        sweep:paths(run(regular.records,{forecast:'v114'}).suggestions),older:paths(run(regular.records,{forecast:'v113'}).suggestions)}"""))
s=(d/'cohort.py').read_text()
s=s.replace("        if confirm in TIMED:\n            if extra:", """        x={}
        assert [c for c,_ in events]==row['commits']
        assert per_commit(events,paths,ranks['older'])==row['scores']['baseline']
        assert per_commit(events,paths,ranks['sweep'])==row['scores']['regular']
        assert per_commit(events,paths,ranks['baseline'])==prev['scores']['regular']
        for cid,group in events:
            label='2' if len(group)==2 else '3–5' if len(group)<=5 else '97+' if len(group)>=97 else '6-96'
            for q in group:
                key=''.join('1' if any(p!=q and p in group for p in ranks[m][q][:1]) else '0' for m in ['older','sweep','baseline','regular'])
                x.setdefault(label,Counter())[key]+=1
        return dict(project=project,patterns=x)
        if confirm in TIMED:
            if extra:""")
cohort.Counter=Counter
exec(compile(s,'cohort.py','exec'),cohort.__dict__)
rows=[json.loads(l)for group in ('ac','ad')for l in (d/f'group-{group}-results.jsonl').read_text().splitlines()]
prior=[json.loads(l)for l in (d/'replay-acad115.jsonl').read_text().splitlines()]
for index in map(int,sys.argv[1:]):
    row=cohort.row=rows[index]
    cohort.prev=prior[index]
    assert cohort.prev["project"]==row["project"]
    print('ROW '+json.dumps(cohort.measure(**{k:row[k]for k in ('project','train','tip','group','window')},confirm='review116')),flush=True)
