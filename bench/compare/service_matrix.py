"""Offline v1.4 synthetic HTTP and data-access probes. No fixture program is executed."""
import argparse
import importlib.metadata
import json
from pathlib import Path
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
from history import environment
from run import DEVCORE, REPOWISE, command
from service_cases import CASES, DIGEST, FILES


def prepare(base, env):
    heads = {}
    stamp = "2026-12-10T12:00:00Z"
    for alias, sources in FILES.items():
        repo = base / alias
        command(base, env, "git", "init", "--quiet", "--template=", "--initial-branch=main", repo)
        for name, code in sources.items():
            dest = repo / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(code, encoding="utf-8", newline="\n")
        command(repo, env, "git", "add", ".")
        command(repo, dict(env, GIT_AUTHOR_DATE=stamp, GIT_COMMITTER_DATE=stamp),
                "git", "-c", "user.name=Demo", "-c", "user.email=demo@example.invalid", "commit", "-qm", "contracts")
        heads[alias] = command(repo, env, "git", "rev-parse", "HEAD")
    return heads


def reference(base):
    if importlib.metadata.version("repowise") != REPOWISE:
        raise ValueError(f"Expected Repowise {REPOWISE}")
    from repowise.core.workspace.extractors.http import HttpExtractor
    from repowise.core.workspace.matching import annotate_consumer_targets, match_contracts

    contracts = [c for alias in FILES for c in HttpExtractor().extract(base / alias, alias)]
    annotate_consumer_targets(contracts)
    found = {p: set() for p in CASES}
    for link in match_contracts(contracts):
        if link.consumer_repo == "web" and link.consumer_file in found:
            found[link.consumer_file].add(link.provider_repo + "/" + link.provider_file)
    if not any(found.values()):
        raise RuntimeError(f"No reference links among {len(contracts)} contracts")
    return {p: sorted(links) for p, links in found.items()}


def devcore(base, env):
    # Every consumer gets the same root list. Explicit service identity is
    # tested separately on the duplicate-path controls only.
    script = """
import {readFileSync} from "node:fs";
const {serviceTrace} = await import(process.argv[1]);
const {files, roots, duplicates} = JSON.parse(readFileSync(0, "utf8"));
const [project,...peers] = roots;
function scan(focus,targetRoot) {
  const options = {project,peers,focus};
  if (targetRoot !== undefined) options.targetRoot = targetRoot;
  const r = serviceTrace(options);
  if (r.truncated) throw Error("Partial trace on "+focus);
  return r.calls;
}
const raw = files.map(f => scan(f));
const targeted = duplicates.map(f => [1,2].map(root => scan(f, root)));
console.log(JSON.stringify({raw, targeted}));
"""
    module = (DEVCORE.parent / "lib" / "services.mjs").as_uri()
    duplicates = [p for p, c in CASES.items() if c.group == "ambiguous"]
    data = json.dumps(dict(files=list(CASES), roots=list(FILES), duplicates=duplicates))
    result = subprocess.run(["node", "--input-type=module", "-e", script, "--", module], input=data,
                            capture_output=True, encoding="utf-8", env=env, cwd=base, check=True, timeout=360)
    details = json.loads(result.stdout)
    found, chains, evidence = {}, {}, {}
    roots = list(FILES)
    for (p, case), calls in zip(CASES.items(), details["raw"], strict=True):
        candidates = [r for call in calls for r in call["candidates"]]
        found[p] = [roots[r["root"]] + "/" + r["path"] for r in candidates]
        if len(candidates) != 1 or len(calls) != 1:
            continue
        if calls[0]["method"] != case.method:
            found[p] = ["wrong-method"]
            continue
        if not case.table or found[p] != [case.target]:
            continue
        route = candidates[0]
        if len(route["stores"]) != 1:
            continue
        store, = route["stores"]
        actual = (store["kind"], store["table"], store.get("access"),
                  store.get("path", route["path"]), store["line"])
        chains[p] = actual == (case.kind, case.table, case.access, case.store_path, case.store_line)
        # Additional provenance for handlers, helper calls and router mounts.
        linked = chains[p]
        if case.shape in ("helper", "remote"):
            linked &= bool(store.get("call") and store.get("via"))
        if case.group == "express" and case.shape in ("imported", "remote"):
            linked &= bool(route.get("handler"))
        if case.shape in ("nested", "cross"):
            linked &= bool(route.get("mounts"))
        evidence[p] = linked
    target_hits = 0
    for p, choices in zip(duplicates, details["targeted"], strict=True):
        for root, calls in zip((1, 2), choices, strict=True):
            if len(calls) == 1 and len(calls[0]["candidates"]) == 1:
                route = calls[0]["candidates"][0]
                target_hits += int(route["root"] == root and route["path"] == duplicate_files(p)[root-1].split("/")[1])
    return found, chains, evidence, target_hits


def duplicate_files(path):
    ident = CASES[path].request.split("/")[-1]
    return [f"node/shared{ident}.js", f"python/shared{ident}.py"]


def summarize(found):
    hits = positives = edges = rejected = negatives = ambiguous = computed = 0
    group_scores = {}
    missing = {}
    flags = {}
    for p, case in CASES.items():
        got = found[p]
        if case.group == "ambiguous":
            ok = sorted(got) == duplicate_files(p)
            ambiguous += int(ok)
        elif case.group == "computed":
            ok = not got
            computed += int(ok)
        else:
            edges += len(got)
            if case.target:
                positives += 1
                ok = got == [case.target]
                hits += int(ok)
            else:
                negatives += 1
                ok = not got
                rejected += int(ok)
            group = group_scores.setdefault(case.group, [0, 0])
            group[0] += int(ok)
            group[1] += 1
        flags[p] = "ok" if ok else "missing" if not got else "ambiguous" if len(got) > 1 else "unexpected"
        if got and not ok:
            missing[p] = got
    if not positives or not edges:
        raise ValueError("No scored links")
    return dict(correct=hits, positives=positives, proposed=edges,
                precision=round(hits / edges, 6), recall=round(hits / positives, 6),
                rejected=rejected, negatives=negatives, duplicate_sets=ambiguous, dynamic_abstentions=computed,
                groups=group_scores, status=flags, unexpected=missing)


def measure(engine):
    with tempfile.TemporaryDirectory(prefix="devcore-matrix-") as tmp:
        base = Path(tmp).resolve()
        env = environment(base / "home")
        heads = prepare(base, env)
        if engine == "repowise":
            raw = command(base, env, sys.executable, str(Path(__file__).resolve()), "--worker")
            report = summarize(json.loads(raw.splitlines()[-1]))
            report["version"] = REPOWISE
        else:
            found, chains, evidence, targets = devcore(base, env)
            report = summarize(found)
            report["version"] = command(base, env, "node", DEVCORE, "--version")
            labels = [p for p, case in CASES.items() if case.table]
            report["stores"] = dict(expected=len(labels), hits=sum(chains.values()), evidence=sum(evidence.values()),
                                    misses=[p for p in labels if not chains.get(p)],
                                    failed_provenance=[p for p in labels if chains.get(p) and not evidence.get(p)])
            report["targeted_hits"] = targets
        report["heads"] = heads
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", choices=["devcore", "repowise", "both"], default="both")
    parser.add_argument("--worker", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--labels", action="store_true", help="Print all consumer labels and dataset digest")
    args = parser.parse_args()
    if args.worker:
        payload = reference(Path.cwd())
    elif args.labels:
        payload = dict(fixture=DIGEST, labels={p: vars(c) for p, c in CASES.items()})
    else:
        engines = ("devcore", "repowise") if args.engine == "both" else (args.engine,)
        payload = {engine: measure(engine) for engine in engines}
        if len(engines) == 2 and payload["devcore"]["heads"] != payload["repowise"]["heads"]:
            raise ValueError("Different source revisions")
        payload["fixture"] = DIGEST
    print(json.dumps(payload, sort_keys=True, separators=(",", ":")))
