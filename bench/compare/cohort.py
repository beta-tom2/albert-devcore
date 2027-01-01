"""Evaluate frozen history cohorts in a disposable environment."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
import history as h

WINDOW = 200
HERE = Path(__file__).resolve().parent


def devcore(repo, env, queries, extra=False, forecast=False, confirm=False):
    process = subprocess.run(["node", HERE / "cohort.mjs"] + ([f"--{confirm}"] if confirm in ("review16", "review17", "review18") else ["--confirm"] if confirm else ["--profiles"] if extra and forecast else ["--extra"] if extra else ["--forecast"] if forecast else []), cwd=repo, env=env, encoding="utf-8",
                             input=json.dumps(queries), stdout=subprocess.PIPE, timeout=600, check=True)
    records = dict(zip(queries, json.loads(process.stdout), strict=True))
    modes = records[queries[0]]["scores"]
    timing = {}
    if confirm in ("review17", "review18"):
        times = [r["elapsed"] for r in records.values() if r["state"] != "ineligible"]
        if times:
            from math import ceil
            warm = sorted(times[1:])
            first = records[queries[0]]
            timing = dict(scan_ms=round(first["scanMs"],3), cold_ms=round(times[0],3), repeats=len(warm),
                          warm_p95_ms=round(warm[ceil(len(warm)*.95)-1],3) if warm else None,
                          node_all_modes_peak_kib=first["peakKiB"])
    return ({mode: {p: r["scores"][mode] for p, r in records.items()} for mode in modes},
            {p: r["state"] for p, r in records.items()},
            {p for p, r in records.items() if r["state"] != "ineligible" and r.get("seedCommits", 3) <= 2}, timing)


def diagnostics(events, ranks, states):
    """Classify every query once. Keep counts only, including filtered cases."""
    eligible = {p for p, state in states.items() if state != "ineligible"}
    summary = {}
    for mode in ("baseline", "regular"):
        counts = Counter()
        for _, touched in events:
            admitted = eligible.intersection(touched)
            for path in touched:
                choices = ranks[mode][path]
                expected = admitted - {path}
                if path not in admitted:
                    reason = "filtered-focus"
                elif not expected:
                    reason = "filtered-targets"
                elif expected.intersection(choices[:3]):
                    reason = "hit"
                elif not choices:
                    reason = "empty-" + states[path]
                elif expected.intersection(ranks["baseline"][path]):
                    reason = "recurring-outside-top3"
                else:
                    reason = "no-listed-match"
                counts[reason] += 1
        summary[mode] = dict(counts)
    return summary


def per_commit(events, paths, predictions):
    scores = []
    for event in events:
        counts = h.score([event], paths, predictions)
        scores.append([counts[k] for k in ("queries", "answered", "hit_at_1", "hit_at_3")])
    return scores


def git_only(repo, env, queries, profile=False):
    # For failures in code analysis unrelated to Git. Use the same installed
    # reference indexer and require nonempty, parseable metadata.
    code = """
import asyncio, json, importlib.metadata, sys, time, math
from pathlib import Path
from repowise.core.ingestion.git_indexer import GitIndexer
if importlib.metadata.version("repowise") != sys.argv[1]: raise ValueError("Reference version")
start=time.perf_counter()
_, records = asyncio.run(GitIndexer(Path.cwd()).index_repo("devcore-evaluation"))
if not records: raise ValueError("Missing Git index")
indexed=time.perf_counter()
partners={row["file_path"]: [p["file_path"] for p in json.loads(
    row.get("co_change_partners_json") or "[]")] for row in records}
if len(sys.argv)>2:
    import resource
    elapsed=[]
    for key in partners:
        start_ns=time.perf_counter_ns()
        partners.get(key, [])[:3]
        elapsed.append(time.perf_counter_ns()-start_ns)
    print(json.dumps(dict(index_ms=round(1000*(indexed-start),3),
          peak_kib=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
          map_p95_ns=sorted(elapsed)[math.ceil(.95*len(elapsed))-1])))
print(json.dumps(partners))
"""
    raw = h.command(repo, env, sys.executable, "-I", "-c", code, h.REPOWISE, *(["timed"] if profile else []), timeout=600)
    partners = json.loads(raw.splitlines()[-1])
    if not any(partners.values()):
        raise ValueError("No co-change records")
    scores = {q: partners.get(q, []) for q in queries}
    return (scores, json.loads(raw.splitlines()[-2])) if profile else scores


def measure(project, group, train, tip, window=WINDOW, extra=False, forecast=False, index_only=False, confirm=False, archive=None):
    if (not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9_][A-Za-z0-9_.-]*", project)
            or group not in ("mono", "single")
            or not all(re.fullmatch(r"[0-9a-f]{40}", revision) for revision in (train, tip))):
        raise ValueError("Invalid cohort entry")
    with tempfile.TemporaryDirectory(prefix="devcore-cohort-") as tmp:
        base = Path(tmp)
        source = base / "history.git"
        env = h.environment(base / "fetch")
        h.command(base, env, "git", "init", "--quiet", "--bare", "--template=", source)
        h.command(source, env, "git", "fetch", "--quiet", "--no-tags", "--no-recurse-submodules",
                  "https://github.com/" + project + ".git", tip)
        paths, events = h.split(source, env, train, tip, window=window)
        if not events:
            raise ValueError(f"{project} has no qualifying commits")
        queries = sorted({p for _, touched in events for p in touched})

        def isolated(engine):
            repo = base / engine.__name__
            local = h.environment(base / (engine.__name__ + "-home"))
            local["GIT_ALLOW_PROTOCOL"] = "file"
            h.checkout(repo, local, source, train, paths)
            local["GIT_ALLOW_PROTOCOL"] = ""
            if engine is devcore:
                return devcore(repo, local, queries, extra, forecast, confirm)
            if engine is git_only and confirm in ("review17", "review18"):
                return git_only(repo, local, queries, profile=True)
            return engine(repo, local, queries)

        ranks, states, rare, timing = isolated(devcore)
        data={k:per_commit(events,paths,v) for k,v in ranks.items()}
        return [data,[c for c,_ in events]]


if __name__=="__main__":
    old=[]
    for f in ('group-j-results','group-k-results','replay-fg18','replay-hi18','mass-results'):
        old.extend(map(json.loads,(HERE/(f+'.jsonl')).read_text().splitlines()))
    for index in sys.argv[1:]:
        item=old[int(index)]
        fields={k:item[k] for k in ('project','group','train','tip')}
        data,ids=measure(**fields,confirm="review18")
        assert ids==item['commits'] and data['baseline']==item['scores']['regular']
        stats={}
        for mode,log in data.items():
            assert [v[3] for v in log]==[v[3] for v in data['baseline']]
            stats[mode]=[sum(f for n,a,f,t in log),sum(f for n,a,f,t in log if n<=5),sum(f for n,a,f,t in log if n>=97)]
        print("ROW " + json.dumps(dict(i=int(index),project=item['project'],stats=stats),separators=(",",":")),flush=True)
