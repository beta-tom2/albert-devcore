from pathlib import Path
import sys,json,base64,zlib
p=Path('lib/predict.mjs')
s=p.read_text()
p.write_text(s[:s.rindex('  return selected;')]+Path("probe120.mjs").read_text()+s[s.rindex('  return selected;'):])
d=Path("bench/compare")
m=d/'cohort.mjs'
s=m.read_text().replace('const elapsed=performance.now()-start;',"""if(challenge) return {state:normal.diagnostics.state, seedCommits:normal.diagnostics.seedCommits, elapsed:0,scores:{regular:paths(normal.suggestions),trial:normal.diagnostics.trial||null}};
    const elapsed=performance.now()-start;""")
m.write_text(s)
sys.path.insert(0,str(d))
import cohort
src=(d/'cohort.py').read_text()
src=src.replace('        ranks, states, rare, timing = isolated(devcore)', """        ranks, states, rare, timing = isolated(devcore)
        scores=per_commit(events,paths,ranks['regular'])
        rows=[]
        for q in queries:
            v=ranks['trial'][q]
            if not v: continue
            names=v['tracked']
            ever=set(v['ever'])
            direct=set(v['direct'])
            hits=[]
            for _,touched in events:
                if q not in touched:continue
                targets={p for p in touched if p!=q and states[p]!='ineligible'}
                if not targets:continue
                hits.append([len(touched),sum(1<<i for i,p in enumerate(names) if p in targets),int(bool(ever&targets))+2*int(bool(direct&targets))])
            if not hits:continue
            rows.append([hits,v['old'],v['n'],v['stats']])
        return scores, rows""")
exec(compile(src,'cohort.py','exec'),cohort.__dict__)
idx=int(sys.argv[1])
for group,lst in [('AMAN',['group-am-results','group-an-results'])]:
    rows=[json.loads(line) for name in lst for line in (d/(name+'.jsonl')).read_text().splitlines()]
    for row in rows[idx::int(sys.argv[2])]:
        try:
            scores,data=cohort.measure(**{k:row[k] for k in ('project','train','tip','group','window')},confirm='review119')
            assert scores==row['scores']['regular']
            enc=base64.b64encode(zlib.compress(json.dumps(data,separators=(',',':')).encode(),9)).decode()
            for i in range(0,len(enc),7300):
                with open("lab.jsonl","a") as out:
                    print(json.dumps(dict(group=group,project=row['project'],kind=row['group'],i=i,data=enc[i:i+7300]),separators=(',',':')),file=out)
            print("OK",row['project'],flush=True)
        except Exception as e:
            raise
