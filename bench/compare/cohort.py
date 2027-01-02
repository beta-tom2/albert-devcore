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
TIMED = ("review17", "review18", "review19", "review110", "review111", "final111", "review112", "final112", "review113", "review114", "review115", "review116", "review117", "review118", "review119", "review120")
HERE = Path(__file__).resolve().parent


def devcore(repo, env, queries, extra=False, forecast=False, confirm=False, *, trace=False):
    process = subprocess.run(["node", HERE / "cohort.mjs"] + ([f"--{confirm}"] if confirm in ("review16", *TIMED) else ["--confirm"] if confirm else ["--profiles"] if extra and forecast else ["--extra"] if extra else ["--forecast"] if forecast else []) + (["--trace118" if confirm == "review120" else "--trace117" if confirm == "review119" else "--trace116"] if trace else []), cwd=repo, env=env, encoding="utf-8",
                             input=json.dumps(queries), stdout=subprocess.PIPE, timeout=600, check=True)
    records = dict(zip(queries, json.loads(process.stdout), strict=True))
    modes = records[queries[0]]["scores"]
    timing = {}
    if confirm in TIMED:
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


def eligibility(events, paths, states, reference):
    """Count inaccessible queries and reference first hits without saving any paths."""
    inventory = set(paths)
    allowed = {p for p, state in states.items() if state != "ineligible"}
    first = {p: next((v for v in ranking if v != p and v in inventory), None)
             for p, ranking in reference.items()}
    result = []
    for _, touched in events:
        changed = set(touched)
        admitted = changed.intersection(allowed)
        filtered = changed - admitted
        isolated = admitted if len(admitted) == 1 else set()
        result.append([len(filtered), len(isolated),
                       sum(first[p] in changed for p in filtered),
                       sum(first[p] in changed for p in isolated)])
    return result


def per_commit(events, paths, predictions):
    scores = []
    for event in events:
        counts = h.score([event], paths, predictions)
        scores.append([counts[k] for k in ("queries", "answered", "hit_at_1", "hit_at_3")])
    return scores


def first_switches(events, ranks):
    return hit_switches(events, ranks, 1)


def hit_switches(events, ranks, limit):
    """Count offsetting hit gains and losses before discarding paths."""
    result = []
    for _, touched in events:
        hits = {}
        for mode in ("regular", "baseline"):
            hits[mode] = {q for q in touched if any(p != q and p in touched for p in ranks[mode][q][:limit])}
        result.append([len(hits["regular"] - hits["baseline"]), len(hits["baseline"] - hits["regular"])])
    return result


def trace_first(events, ranks):
    return trace_hits(events, ranks, 1)


def trace_hits(events, ranks, limit):
    """Count hit transitions across three releases. No paths leave the collector."""
    counts = {}
    for _, touched in events:
        n = len(touched)
        size = "2" if n == 2 else "3–5" if n <= 5 else "6-96" if n <= 96 else "97+"
        bucket = counts.setdefault(size, Counter())
        changed = set(touched)
        for q in touched:
            bits = "".join("1" if any(p != q and p in changed for p in ranks[m][q][:limit]) else "0"
                           for m in ("older", "baseline", "regular"))
            bucket[bits] += 1
    return counts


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
                return devcore(repo, local, queries, extra, forecast, confirm, trace=trace)
            if engine is git_only and confirm in TIMED:
                return git_only(repo, local, queries, profile=True)
            return engine(repo, local, queries)

        trace = confirm == "review118" and extra and archive == ["group-ai-results.jsonl", "group-aj-results.jsonl"]
        if confirm == "review120":
            trace = extra and archive == ["group-am-results.jsonl", "group-an-results.jsonl"]
        if confirm == "review119":
            trace = extra and archive == ["group-ak-results.jsonl", "group-al-results.jsonl"]
        ranks, states, rare, timing = isolated(devcore)
        if confirm in TIMED:
            if extra:
                groups = ("f", "g") if confirm == "review18" else ("d", "e")
                files = archive or [f"group-{name}-results.jsonl" for name in groups]
                stored = {r["project"]: r for name in files
                          for r in map(json.loads,(HERE / name).read_text(encoding="utf-8").splitlines())}
                previous = stored[project]
                if (previous["train"], previous["tip"], previous["window"]) != (train, tip, window):
                    raise ValueError("Changed evaluation window")
                use_earlier = confirm == "final112" or (confirm == "review18" and archive) or (
                    confirm == "review19" and files[0] == "group-l-results.jsonl") or (
                    confirm == "final111" and files[0] == "group-r-results.jsonl")
                baseline = "baseline" if use_earlier else "regular"
                if (previous["commits"] != [c for c,_ in events] or
                        previous["scores"][baseline] != per_commit(events,paths,ranks["baseline"])):
                    raise ValueError("Changed baseline or held-out sequence")
            if not extra or confirm in ("review114", "review115", "review116", "review117", "review118", "review119", "review120"):
                ranks["repowise"], timing["reference"] = isolated(git_only)
            transitions = {}
            if trace:
                if per_commit(events, paths, ranks["older"]) != previous["scores"]["baseline"]:
                    raise ValueError("Changed preceding release scores on the trace")
                transitions = trace_hits(events, ranks, 3 if confirm in ("review119", "review120") else 1)
                del ranks["older"]
            scores = {k: per_commit(events, paths, v) for k,v in ranks.items()}
            if extra:
                if confirm in ("review114", "review115", "review116", "review117", "review118", "review119", "review120") and scores["repowise"] != previous["scores"]["repowise"]:
                    raise ValueError("Reference recheck changed")
                scores["repowise"] = previous["scores"]["repowise"]
            # Use the same focus subset and full target sets for all modes.
            limited = {}
            admitted = set(paths)
            for mode, predictions in ranks.items():
                counts = [0,0,0,0]
                for _, touched in events:
                    for q in rare.intersection(touched):
                        offered = [p for p in predictions[q] if p != q and p in admitted][:3]
                        counts[0] += 1
                        counts[1] += bool(offered)
                        counts[2] += bool(set(touched).intersection(offered[:1]))
                        counts[3] += bool(set(touched).intersection(offered))
                limited[mode] = counts
            if extra and confirm in TIMED and confirm != "review17":
                if limited["baseline"] != previous["rare"][baseline]:
                    raise ValueError("Changed rare subset")
                if confirm in ("review114", "review115", "review116", "review117", "review118", "review119", "review120") and limited["repowise"] != previous["rare"]["repowise"]:
                    raise ValueError("Reference rare subset changed")
                limited["repowise"] = previous["rare"]["repowise"]
            extra_counts = {"patterns": transitions} if trace else {}
            if confirm in ("review114", "review115", "review116", "review117", "review118", "review119", "review120"):
                parts = eligibility(events, paths, states, ranks["repowise"])
                if extra and confirm in ("review115", "review116", "review117", "review118", "review119", "review120") and parts != previous["eligibility"]:
                    raise ValueError("Eligibility partition changed")
                extra_counts["eligibility"] = parts
            if confirm in ("review115", "review116", "review117", "review118", "review119", "review120"):
                extra_counts["triple_switches"] = hit_switches(events, ranks, 3)
                if confirm not in ("review117", "review118", "review119", "review120") and any(lost for gained, lost in extra_counts["triple_switches"]):
                    raise ValueError("A previous top-three hit was lost")
            if confirm in ("review112", "final112", "review113", "review114", "review115", "review116", "review117", "review118", "review119", "review120"):
                extra_counts["switches"] = first_switches(events, ranks)
            return dict(project=project, group=group, train=train, tip=tip, window=window,
                        commits=[cid for cid, _ in events], diagnostics=diagnostics(events,ranks,states),
                        scores=scores, rare=limited, timing=timing,
                        **extra_counts)
        if extra:
            return dict(project=project, commits=[cid for cid, _ in events],
                        scores={k: per_commit(events, paths, v) for k, v in ranks.items()})
        ranks["repowise"] = isolated(git_only if index_only else h.repowise)
        return dict(project=project, group=group, train=train, tip=tip, window=window,
                    commits=[cid for cid, _ in events], diagnostics=diagnostics(events, ranks, states),
                    scores={k: per_commit(events, paths, v) for k, v in ranks.items()})


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--extra", action="store_true", help="Replay optional 1.3 module tests or 1.4 public settings")
    parser.add_argument("--forecast", action="store_true", help="Compare 1.4 predictions with 1.3 and Repowise")
    parser.add_argument("--index-only", action="store_true", help="Use the installed Repowise Git indexer directly")
    parser.add_argument("--review120", action="store_true", help="Compare new AO and AP histories")
    parser.add_argument("--replay120", choices=("AMAN", "AKAL", "AIAJ", "AGAH", "AEAF", "ACAD", "MEGA", "AABB", "XY", "VW", "TU", "RS", "PQ", "MASS"),
                        help="Recheck the 1.19 baseline and reference on an archived window")
    parser.add_argument("--review119", action="store_true", help="Compare new AM and AN histories")
    parser.add_argument("--replay119", choices=("AKAL", "AIAJ", "AGAH", "AEAF", "ACAD", "MEGA", "AABB", "XY", "VW", "TU", "RS", "PQ", "MASS"),
                        help="Recheck the 1.18 baseline and reference on an archived window")
    parser.add_argument("--review118", action="store_true", help="Compare new AK and AL histories")
    parser.add_argument("--replay118", choices=("AIAJ", "AGAH", "AEAF", "ACAD", "MEGA", "AABB", "XY", "VW", "TU", "RS", "PQ", "MASS"),
                        help="Recheck the 1.17 baseline and reference on an archived window")
    parser.add_argument("--review117", action="store_true", help="Compare new AI and AJ histories")
    parser.add_argument("--replay117", choices=("AGAH", "AEAF", "ACAD", "MEGA", "AABB", "XY", "VW", "TU", "RS", "PQ", "MASS"),
                        help="Recheck the 1.16 baseline on the original project window")
    parser.add_argument("--review116", action="store_true", help="Compare new AG and AH histories")
    parser.add_argument("--replay116", choices=("AEAF", "ACAD", "MEGA", "AABB", "XY", "VW", "TU", "RS", "PQ", "MASS"),
                        help="Recheck 1.15 and Repowise against archived results")
    parser.add_argument("--review115", action="store_true", help="Compare new AE and AF histories")
    parser.add_argument("--replay115", choices=("ACAD", "MEGA", "AABB", "XY", "VW", "TU", "RS", "PQ", "MASS"),
                        help="Recheck 1.14 against frozen reference scores and eligibility counts")
    parser.add_argument("--review114", action="store_true", help="Compare new AC and AD histories")
    parser.add_argument("--mega114", action="store_true", help="Measure the independent mass-change sample")
    parser.add_argument("--replay114", choices=("AABB", "XY", "VW", "TU", "RS", "PQ", "MASS"),
                        help="Recheck the 1.13 default and the reference")
    parser.add_argument("--review113", action="store_true", help="Compare new AA and AB histories")
    parser.add_argument("--replay113", choices=("XY", "VW", "TU", "RS", "PQ", "MASS"), help="Recheck against 1.12")
    parser.add_argument("--final112", action="store_true", help="Compare final default on fresh X and Y histories")
    parser.add_argument("--recheck112", choices=("VW", "TU", "RS", "PQ", "MASS"), help="Recheck the final ranking")
    parser.add_argument("--review112", action="store_true", help="Compare new V and W histories")
    parser.add_argument("--replay112", choices=("TU", "RS", "PQ", "MASS"), help="Recheck a 1.11 sample")
    parser.add_argument("--final111", action="store_true", help="Compare final default on independent T and U")
    parser.add_argument("--recheck111", action="store_true", help="Recheck R and S with final defaults")
    parser.add_argument("--prior111", action="store_true", help="Recheck P and Q with final defaults")
    parser.add_argument("--stress111", action="store_true", help="Recheck previous large changes with final defaults")
    parser.add_argument("--review111", action="store_true", help="Compare private defaults on R and S histories")
    parser.add_argument("--replay111", action="store_true", help="Replay P and Q against 1.10")
    parser.add_argument("--mass111", action="store_true", help="Replay the previous large-change sample")
    parser.add_argument("--review110", action="store_true", help="Compare new P and Q histories")
    parser.add_argument("--replay110", action="store_true", help="Replay 24 N/O projects including Puppeteer")
    parser.add_argument("--mass110", action="store_true", help="Replay the 12 large-change projects")
    parser.add_argument("--review19", action="store_true", help="Compare new N and O histories")
    parser.add_argument("--replay-lm19", action="store_true", help="Replay the first 1.9 candidate windows")
    parser.add_argument("--replay19", action="store_true", help="Verify J and K with archived reference scores")
    parser.add_argument("--mass19", action="store_true", help="Replay the 1.8 large-change sample")
    parser.add_argument("--review18", action="store_true", help="Compare new J and K histories")
    parser.add_argument("--replay18", action="store_true", help="Verify F and G with archived reference scores")
    parser.add_argument("--replay-hi18", action="store_true", help="Repeat the first candidate H and I windows")
    parser.add_argument("--mass18", action="store_true", help="Measure the separate large-change sample")
    parser.add_argument("--review17", action="store_true", help="Compare 1.7 with 1.6 and the pinned Git indexer")
    parser.add_argument("--replay17", action="store_true", help="Repeat the 1.6 evaluation with stored reference scores")
    parser.add_argument("--review16", action="store_true", help="Compare frozen 1.6 review ranking to 1.4 and Repowise")
    parser.add_argument("--confirm", action="store_true", help="Run the independent public-profile confirmation")
    parser.add_argument("--training", action="store_true", help="Run the two original diagnostic cases only")
    parser.add_argument("indices", type=int, nargs="*", help="Zero-based cohort indices, default all")
    args = parser.parse_args()
    last = args.final112 or args.recheck112
    compact = args.review113 or args.replay113
    mass = args.review114 or args.mega114 or args.replay114
    small = args.review115 or args.replay115
    structure = args.review116 or args.replay116
    shortlist = args.review117 or args.replay117
    companions = args.review118 or args.replay118
    coverage = args.review119 or args.replay119
    context = args.review120 or args.replay120
    if context or coverage or companions or shortlist or structure or small or mass or compact or last or args.review112 or args.replay112:
        if sum(bool(v) for k,v in vars(args).items() if k != "indices") != 1 or not args.indices:
            parser.error("Choose one benchmark mode with project indices")
        archive = None
        if args.replay120:
            archive = (["group-am-results.jsonl", "group-an-results.jsonl"] if args.replay120 == "AMAN"
                       else [f"replay-{args.replay120.lower()}119.jsonl"])
        elif args.replay119:
            archive = (["group-ak-results.jsonl", "group-al-results.jsonl"] if args.replay119 == "AKAL"
                       else [f"replay-{args.replay119.lower()}118.jsonl"])
        elif args.replay118:
            archive = (["group-ai-results.jsonl", "group-aj-results.jsonl"] if args.replay118 == "AIAJ"
                       else [f"replay-{args.replay118.lower()}117.jsonl"])
        elif args.replay117:
            archive = (["group-ag-results.jsonl", "group-ah-results.jsonl"] if args.replay117 == "AGAH"
                       else [f"replay-{args.replay117.lower()}116.jsonl"])
        elif args.replay116:
            archive = (["group-ae-results.jsonl", "group-af-results.jsonl"] if args.replay116 == "AEAF"
                       else [f"replay-{args.replay116.lower()}115.jsonl"])
        elif args.replay115:
            archive = {"ACAD": ["group-ac-results.jsonl", "group-ad-results.jsonl"],
                       "MEGA": ["mega114.jsonl"]}.get(args.replay115, [f"replay-{args.replay115.lower()}114.jsonl"])
        elif args.replay114:
            archive = (["group-aa-results.jsonl", "group-ab-results.jsonl"] if args.replay114 == "AABB"
                       else [f"replay-{args.replay114.lower()}113.jsonl"])
        elif args.replay113:
            archive = (["group-x-results.jsonl", "group-y-results.jsonl"] if args.replay113 == "XY"
                       else [f"recheck-{args.replay113.lower()}112.jsonl"])
        elif args.recheck112:
            archive = (["group-v-results.jsonl", "group-w-results.jsonl"] if args.recheck112 == "VW"
                       else [f"replay-{args.recheck112.lower()}112.jsonl"])
        elif args.replay112:
            archive = (["group-t-results.jsonl", "group-u-results.jsonl"] if args.replay112 == "TU"
                       else [f"recheck-{args.replay112.lower()}111.jsonl"])
        if archive:
            entries = [json.loads(line) for name in archive for line in
                       (HERE / name).read_text(encoding="utf-8").splitlines()]
        else:
            if context:
                manifest = "review-git120.json"
            elif coverage:
                manifest = "review-git119.json"
            elif companions:
                manifest = "review-git118.json"
            elif shortlist:
                manifest = "review-git117.json"
            elif structure:
                manifest = "review-git116.json"
            elif small:
                manifest = "review-git115.json"
            elif mass:
                manifest = "mass-git114.json" if args.mega114 else "review-git114.json"
            else:
                manifest = "review-git113.json" if compact else "confirm-git112.json" if last else "review-git112.json"
            entries = json.loads((HERE / manifest).read_text(encoding="utf-8"))
        if len(set(args.indices)) != len(args.indices) or any(i < 0 or i >= len(entries) for i in args.indices):
            parser.error("Expected unique, valid indices")
        for i in args.indices:
            entry = {k: entries[i][k] for k in ("project", "train", "tip", "group", "window")}
            profile = "review120" if context else "review119" if coverage else "review118" if companions else "review117" if shortlist else "review116" if structure else "review115" if small else "review114" if mass else "review113" if compact else "final112" if last else "review112"
            row = measure(**entry, extra=bool(archive), confirm=profile, archive=archive)
            print("ROW " + json.dumps(row,separators=(",",":")), flush=True)
        sys.exit(0)
    final = args.final111 or args.recheck111 or args.prior111 or args.stress111
    if final or args.review111 or args.replay111 or args.mass111:
        if sum(v is True for v in vars(args).values()) != 1 or not args.indices:
            parser.error("Choose one 1.11 mode with project indices")
        manifest, archive = "review-git111.json", None
        if args.final111:
            manifest = "confirm-git111.json"
        if args.recheck111:
            archive = ["group-r-results.jsonl", "group-s-results.jsonl"]
        if args.replay111 or args.prior111:
            manifest, archive = "review-git110.json", ["group-p-results.jsonl", "group-q-results.jsonl"]
        if args.mass111 or args.stress111:
            manifest, archive = "mass-git18.json", ["replay-mass110.jsonl"]
        entries = json.loads((HERE / manifest).read_text(encoding="utf-8"))
        if args.replay111 or args.prior111 or args.recheck111:
            entries = entries[:24]
        if len(set(args.indices)) != len(args.indices) or any(i < 0 or i >= len(entries) for i in args.indices):
            parser.error("Expected unique, valid indices")
        for i in args.indices:
            entry = {k: entries[i][k] for k in ("project", "train", "tip", "group", "window")}
            row = measure(**entry, extra=bool(archive),
                          confirm="final111" if final else "review111", archive=archive)
            print("ROW " + json.dumps(row,separators=(",",":")), flush=True)
        sys.exit(0)
    if args.review110 or args.replay110 or args.mass110:
        if sum(v is True for v in vars(args).values()) != 1 or not args.indices:
            parser.error("Choose one 1.10 mode with project indices")
        manifest, archive = "review-git110.json", None
        if args.replay110:
            manifest = "confirm-git19.json"
            archive = ["group-n-results.jsonl", "group-o-results.jsonl", "recovered-19.jsonl"]
        if args.mass110:
            manifest, archive = "mass-git18.json", ["replay-mass19.jsonl"]
        entries = json.loads((HERE / manifest).read_text(encoding="utf-8"))
        if args.replay110:
            entries = entries[:24]
        if len(set(args.indices)) != len(args.indices) or any(i < 0 or i >= len(entries) for i in args.indices):
            parser.error("Expected unique, valid indices")
        for i in args.indices:
            entry = {k: entries[i][k] for k in ("project", "train", "tip", "group", "window")}
            row = measure(**entry, extra=not args.review110, confirm="review110", archive=archive)
            print("ROW " + json.dumps(row,separators=(",",":")), flush=True)
        sys.exit(0)
    if args.review19 or args.replay19 or args.replay_lm19 or args.mass19:
        if sum(v is True for v in vars(args).values()) != 1 or not args.indices:
            parser.error("Choose one 1.9 mode with project indices")
        manifest, archive = "confirm-git19.json", None
        if args.replay_lm19:
            manifest, archive = "review-git19.json", ["group-l-results.jsonl", "group-m-results.jsonl"]
        if args.replay19:
            manifest, archive = "confirm-git18.json", ["group-j-results.jsonl", "group-k-results.jsonl"]
        if args.mass19:
            manifest, archive = "mass-git18.json", ["mass-results.jsonl"]
        entries = json.loads((HERE / manifest).read_text(encoding="utf-8"))
        if args.replay19 or args.replay_lm19:
            entries = entries[:24]
        if len(set(args.indices)) != len(args.indices) or any(i < 0 or i >= len(entries) for i in args.indices):
            parser.error("Expected unique, valid indices")
        for i in args.indices:
            entry = {k: entries[i][k] for k in ("project", "train", "tip", "group", "window")}
            row = measure(**entry, extra=not args.review19, confirm="review19", archive=archive)
            print("ROW " + json.dumps(row,separators=(",",":")), flush=True)
        sys.exit(0)
    if args.review18 or args.replay18 or args.mass18 or args.replay_hi18:
        if sum(v is True for v in vars(args).values()) != 1 or not args.indices:
            parser.error("Choose one 1.8 mode with project indices")
        manifest, archive = "confirm-git18.json", None
        if args.replay18:
            manifest = "review-git17.json"
        if args.replay_hi18:
            manifest, archive = "review-git18.json", ["group-h-results.jsonl", "group-i-results.jsonl"]
        if args.mass18:
            manifest, archive = "mass-git18.json", ["mass-rc-results.jsonl"]
        entries = json.loads((HERE / manifest).read_text(encoding="utf-8"))
        if args.replay18 or args.replay_hi18:
            entries = entries[:24]
        if len(set(args.indices)) != len(args.indices) or any(i < 0 or i >= len(entries) for i in args.indices):
            parser.error("Expected unique, valid indices")
        for i in args.indices:
            entry = {k: entries[i][k] for k in ("project", "train", "tip", "group")}
            row = measure(**entry, extra=not args.review18, confirm="review18", archive=archive)
            print("ROW " + json.dumps(row,separators=(",",":")), flush=True)
        sys.exit(0)
    if args.review17 or args.replay17:
        if (args.review17 and args.replay17 or args.confirm or args.forecast or args.training or
                args.extra or args.review16 or args.index_only or not args.indices):
            parser.error("Choose --review17 or --replay17 and project indices only")
        manifest = "review-git17.json" if args.review17 else "review-git16.json"
        entries = json.loads((HERE / manifest).read_text())
        if args.replay17:
            entries = entries[:24]
        if any(i < 0 or i >= len(entries) for i in args.indices) or len(set(args.indices)) != len(args.indices):
            parser.error("Expected unique, valid indices")
        for i in args.indices:
            row = measure(**entries[i], extra=args.replay17, confirm="review17")
            print("ROW " + json.dumps(row,separators=(",",":")), flush=True)
        sys.exit(0)
    if args.review16:
        if args.confirm or not args.index_only or not args.indices:
            parser.error("Use --review16 --index-only and explicit project indices")
        args.confirm = "review16"
    if args.confirm and (args.forecast or args.training or args.extra):
        parser.error("Choose one measurement")
    if args.forecast and args.training:
        parser.error("Choose one measurement")
    if args.training:
        if args.indices or args.extra:
            parser.error("Training and holdout runs must be separate")
        selected = [dict(project=name, group=group, train=h.SPLITS[name][0], tip=h.SPLITS[name][1],
                         window=h.HOLDOUT) for name, group in (("tj/commander.js", "single"), ("ai/size-limit", "mono"))]
    else:
        entries = json.loads((HERE / ("review-git16.json" if args.review16 else "confirm.json" if args.confirm else "forecast.json" if args.forecast else "cohort.json")).read_text(encoding="utf-8"))
        if any(i < 0 or i >= len(entries) for i in args.indices) or len(set(args.indices)) != len(args.indices):
            parser.error("Expected unique, valid indices")
        selected = [entries[i] for i in args.indices] if args.indices else entries
    for entry in selected:
        print("ROW " + json.dumps(measure(**entry, extra=args.extra, forecast=args.forecast, index_only=args.index_only, confirm=args.confirm), separators=(",", ":")), flush=True)
