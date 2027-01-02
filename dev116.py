from pathlib import Path
import sys,json,base64,zlib
p=Path('lib/predict.mjs')
s=p.read_text().replace('  if (minor>=14) prioritizeSweeps','  const prior=shortlist.map(x=>({...x}));\n  if (minor>=14) prioritizeSweeps')
p.write_text(s[:s.rindex('  return selected;')]+Path("probe116.mjs").read_text()+s[s.rindex('  return selected;'):])
d=Path("bench/compare")
m=d/'cohort.mjs'
s=m.read_text().replace('const elapsed=performance.now()-start;',"""if(small) return {state:normal.diagnostics.state, seedCommits:normal.diagnostics.seedCommits, elapsed:0,scores:{regular:paths(normal.suggestions),trial:normal.diagnostics.trial||null}};
    const elapsed=performance.now()-start;""")
m.write_text(s)
sys.path.insert(0,str(d))
import cohort
src=(d/'cohort.py').read_text()
src=src.replace('        ranks, states, rare, timing = isolated(devcore)', """        ranks, states, rare, timing = isolated(devcore)
        scores=per_commit(events,paths,ranks['regular'])
        rows=[]
        extra={}
        for _,qset in events:
            n=len(qset)
            for q in qset:
                v=ranks['trial'][q]
                if not v: continue
                names=v['paths']
                if len(names)<3 and not set(qset).intersection(names):
                    for key,more in v['extras'].items():
                        if not more:continue
                        hit=int(bool(set(qset).intersection(more)))
                        lead=int(not names and more[0] in qset)
                        a=extra.setdefault(key,[0]*8)
                        a[0]+=lead
                        a[1]+=lead*int(n<=5)
                        a[2]+=lead*int(n>=97)
                        a[3]+=hit
                        a[4]+=hit*int(n<=5)
                        a[5]+=hit*int(n>=97)
                        a[6]+=int(not names)
                        a[7]+=len(more)
                hits=[int(p in qset) for p in names[:len(v['info'])]]
                if len(set(hits))!=2:continue
                rows.append([n,hits,v['history'],[[round(t,5) for t in values]for values in v['info']]])
        return scores, rows,extra""")
exec(compile(src,'cohort.py','exec'),cohort.__dict__)
idx=int(sys.argv[1])
for group,lst in [('AEAF',['group-ae-results','group-af-results']),*[(s,['replay-'+s.lower()+'115']) for s in ('ACAD','MEGA','AABB','XY','VW','TU','RS','PQ','MASS')]]:
    rows=[json.loads(line) for name in lst for line in (d/(name+'.jsonl')).read_text().splitlines()]
    for row in rows[idx::12]:
        try:
            scores,data,extra=cohort.measure(**{k:row[k] for k in ('project','train','tip','group','window')},confirm='review115')
            assert scores==row['scores']['regular']
            enc=base64.b64encode(zlib.compress(json.dumps(data,separators=(',',':')).encode(),9)).decode()
            for i in range(0,len(enc),7000):
                print("LAB "+json.dumps(dict(group=group,project=row['project'],kind=row['group'],i=i,data=enc[i:i+7000],extra=extra if i==0 else {}),separators=(',',':')),flush=True)
        except Exception as e:
            print("FAIL",row['project'],str(e)[:130],flush=True)
