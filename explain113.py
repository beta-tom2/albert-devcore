"""Descriptive decomposition after 1.13 was frozen. Export counts only."""
import json
from pathlib import Path
import sys
from collections import Counter, defaultdict
sys.path.insert(0,"bench/compare")
import cohort
import review113

groups,_ = review113.datasets()
rows=groups['AA']+groups['AB']
original=cohort.diagnostics
def collect(events,ranks,states):
    admitted={p for p,v in states.items() if v!='ineligible'}
    # Use the same inventory and ranking as history.score().
    for (_,paths),single in zip(events, cached_scores, strict=True):
        size='2' if len(paths)==2 else '3-5' if len(paths)<=5 else '6-96' if len(paths)<=96 else '97+'
        counts=Counter()
        for focus in paths:
            targets=set(paths)-{focus}
            bucket='focus' if focus not in admitted else 'targets' if not admitted.intersection(targets) else 'open'
            a=[p for p in ranks['regular'][focus] if p!=focus and p in inventory][:3]
            b=[p for p in ranks['repowise'][focus] if p!=focus and p in inventory][:3]
            dc=bool(targets.intersection(a[:1]))
            ref=bool(targets.intersection(b[:1]))
            accessible=ref and b[0] in admitted
            counts.update(dc=dc,ref=ref)
            out[size+' '+bucket].update(q=1,dc=dc,ref=ref,both=dc and ref,reference_target_admitted=accessible,dc3=bool(targets.intersection(a)),ref3=bool(targets.intersection(b)))
        assert (counts['dc'],counts['ref'])==single
    return original(events,ranks,states)
oldsplit=cohort.h.split
def split(*args,**kwargs):
    global inventory
    paths,events=oldsplit(*args,**kwargs)
    inventory=set(paths)
    return paths,events
cohort.h.split=split
cohort.diagnostics=collect
for n in map(int,sys.argv[1:]):
    row=rows[n]
    cached_scores=[(v[2],w[2]) for v,w in zip(row['scores']['regular'],row['scores']['repowise'],strict=True)]
    out=defaultdict(Counter)
    result=cohort.measure(**{k:row[k] for k in ('project','group','window','train','tip')},confirm='review113')
    assert all(result[k]==row[k] for k in ['scores','commits','diagnostics','rare','switches'])
    print("DIAG "+json.dumps(dict(i=n,group="AA" if n<24 else "AB",project=row['project'],data=out),separators=(',',':')),flush=True)
