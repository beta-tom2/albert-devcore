"""Post-hoc audit of default filter categories. Emit counts, no names or rankings."""
from pathlib import Path
import json
import sys
d=Path('bench/compare')
sys.path.insert(0,str(d))
import cohort
p=Path('lib/scan.mjs')
s='export const reason=new Map();\n'+p.read_text()
for k in ('policy','configuration','ignored','excluded'):
    s=s.replace('filtered.'+k+'++;', f'reason.set(path,"{k}"); filtered.{k}++;')
s=s.replace('filtered.outputs =', 'reason.set(path,"outputs"); filtered.outputs =')
p.write_text(s)
p=d/'cohort.mjs'
s=p.read_text().replace('import { trackedNames }','import { trackedNames,reason }')
p.write_text(s.replace('return {state,seedCommits,elapsed,scores:', """return {state:state==='ineligible'?(reason.get(path)||'other'):state,seedCommits,elapsed,scores:"""))
s=(d/'cohort.py').read_text()
s=s.replace("        if confirm in TIMED:\n            if extra:", """        assert [c for c,_ in events]==row['commits']
        assert per_commit(events,paths,ranks['regular'])==row['scores']['regular']
        assert per_commit(events,paths,ranks['baseline'])==row['scores']['baseline']
        assert first_switches(events,ranks)==row['switches'] and hit_switches(events,ranks,3)==row['triple_switches']
        x=Counter()
        for (_,group),part in zip(events,row['eligibility'],strict=True):
            blocked=[states[q] for q in group if states[q] in ('policy','configuration','ignored','excluded','outputs','other')]
            assert len(blocked)==part[0]
            x.update(blocked)
            if len(group)<=5: x.update('small_'+k for k in blocked)
        return dict(project=project,counts=x)
        if confirm in TIMED:
            if extra:""")
exec(compile(s,'cohort.py','exec'),cohort.__dict__)
rows=[json.loads(l)for group in ('ae','af')for l in (d/f'group-{group}-results.jsonl').read_text().splitlines()]
for index in map(int,sys.argv[1:]):
    row=cohort.row=rows[index]
    print('ROW '+json.dumps(cohort.measure(**{k:row[k]for k in ('project','train','tip','group','window')},confirm='review115')),flush=True)
