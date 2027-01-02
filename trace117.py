"""Check which 1.15 first hits lost in 1.16 return on the identical query. Disposable source tree only."""
import sys,json
from pathlib import Path
from collections import Counter
d=Path("bench/compare")
sys.path.insert(0,str(d))
import cohort
p=d/"cohort.mjs"
s=p.read_text()
needle='scores:{regular:regularPaths,baseline}'
assert s.count(needle)==1
p.write_text(s.replace(needle,"scores:{regular:regularPaths,baseline,older:paths(run(regular.records,{forecast:'v115'}).suggestions)}"))
s=(d/'cohort.py').read_text()
s=s.replace("        if confirm in TIMED:\n            if extra:", """        x={}
        assert [c for c,_ in events]==row['commits']
        assert per_commit(events,paths,ranks['older'])==row['scores']['baseline']
        assert per_commit(events,paths,ranks['baseline'])==row['scores']['regular']
        for cid,group in events:
            label='2' if len(group)==2 else '3–5' if len(group)<=5 else '97+' if len(group)>=97 else '6-96'
            for q in group:
                key=''.join('1' if any(p!=q and p in group for p in ranks[m][q][:1]) else '0' for m in ['older','baseline','regular'])
                x.setdefault(label,Counter())[key]+=1
        return dict(project=project,patterns=x)
        if confirm in TIMED:
            if extra:""")
cohort.Counter=Counter
exec(compile(s,'cohort.py','exec'),cohort.__dict__)
rows=[json.loads(l)for group in ('ag','ah')for l in (d/f'group-{group}-results.jsonl').read_text().splitlines()]
for index in map(int,sys.argv[1:]):
    row=cohort.row=rows[index]
    print('ROW '+json.dumps(cohort.measure(**{k:row[k]for k in ('project','train','tip','group','window')},confirm='review117')),flush=True)
