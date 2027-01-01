"""Reconcile supplementary counts with every project in the frozen 1.13 audit."""
from collections import Counter
import json
from pathlib import Path
import sys
sys.path.insert(0,"bench/compare")
import review113

groups,_=review113.datasets()
rows=groups["AA"]+groups["AB"]
data=[json.loads(line) for line in Path("diagnosis113.jsonl").read_text().splitlines()]
assert len(data)==len(rows)==len(set(row["i"] for row in data))==48
assert {row["i"] for row in data}==set(range(48))
def size(n):
    return '2' if n==2 else '3-5' if n<=5 else '6-96' if n<=96 else '97+'
for saved in data:
    row=rows[saved["i"]]
    assert saved["project"]==row["project"]
    assert saved["group"]==("AA" if saved["i"]<24 else "AB")
    query=Counter()
    for key,v in saved["data"].items():
        band,bucket=key.split()
        assert bucket in ("focus","targets","open")
        assert all(type(n) in (int,bool) and n>=0 for n in v.values())
        assert v["both"]<=min(v["dc"],v["ref"])
        assert v["dc"]+v["ref"]-v["both"]<=v["q"]
        assert v["reference_target_admitted"]<=v["ref"]
        if bucket!="open":
            assert not v["dc"] and not v["dc3"]
        query[bucket]+=v["q"]
    assert query["focus"]==row["diagnostics"]["regular"].get("filtered-focus",0)
    assert query["targets"]==row["diagnostics"]["regular"].get("filtered-targets",0)
    for band in ['2','3-5','6-96','97+']:
        counts=sum((Counter(v) for key,v in saved["data"].items() if key.split()[0]==band),Counter())
        for mode,tag in [('regular','dc'),('repowise','ref')]:
            scores=[s for s in row['scores'][mode] if size(s[0])==band]
            for i,k in [(0,'q'),(2,tag),(3,tag+'3')]:
                assert sum(r[i] for r in scores)==counts[k]
def partition(group,part):
    buckets=[]
    for b in ["focus","targets","open"]:
        buckets.append(sum((Counter(v) for r in data if group in ('AABB',r['group'])
                            for key,v in r['data'].items() if key.split()[1]==b and part in ('all',key.split()[0])),Counter()))
    return buckets
def delta(c):
    return c['dc']-c['ref']
if __name__=="__main__":
    print('| Группа | Изменение | Запросы | Закрыты для попадания | Попадания RepoWise в них | Остальные запросы | DevCore | RepoWise | Разница на остальных | Разница на всех |')
    print('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|')
    for group in ['AABB','AA','AB']:
        for part in ['all','2','3-5','6-96','97+']:
            focus,targets,other=partition(group,part)
            blocked=focus+targets
            total=other+blocked
            assert delta(total)==delta(other)-blocked["ref"]
            label=part.replace("all","Все").replace("-","–")
            print(f'| {group} | {label} | {total["q"]} | {blocked["q"]} | {blocked["ref"]} | {other["q"]} | {other["dc"]} | {other["ref"]} | {delta(other):+} | {delta(total):+} |')
