"""Predict co-edits in a later time window. Only Git metadata supplies rankings."""
import argparse
import importlib.metadata
import json
import os
from pathlib import Path
import re
import sqlite3
import sys
import tempfile

sys.dont_write_bytecode = True
from run import DEVCORE, REPOWISE, command

# (last training revision, last withheld revision). Never retrain on a test edit.
SPLITS = {
    "ai/nanoid": ("abe87963a7344fdaf6b90443e243904449707cfe", "194748e3074ecf4252bde95afabf28141b83aade"),
    "ai/size-limit": ("7b5ec5015c10a01f1e7c74c633176e86865b255a", "be95cd6a78fbb8ff51a121eb5692b306cfa58773"),
    "tj/commander.js": ("c3ffcfcdac9237cb446ae0acc5b228380e6ba52a", "6d7d1143f1a681dae2116f216cf255212a6208f8"),
    "postcss/postcss": ("ba705bcab2bbae04045b8ff568f3a06907830931", "2a4821a890dab2d40caf64ce0d400eb2dc286eb8"),
    "expressjs/express": ("b3004cb8c825321279efa48d6ad115d91a6c1b83", "2b40687138943154feb41dbf378b3c795db54c72"),
    "reduxjs/redux": ("5d65348e26635b6ec627b1030732ed38797e88e9", "96510da0fd16671815fa1d8d2890192fe224acd2"),
}
HOLDOUT = 50


def environment(home):
    home.mkdir()
    env = {k: os.environ[k] for k in ("PATH", "SystemRoot", "TEMP", "TMP", "LD_LIBRARY_PATH") if k in os.environ}
    env.update(HOME=str(home), USERPROFILE=str(home), GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull,
               GIT_TERMINAL_PROMPT="0", LC_ALL="C.UTF-8", REPOWISE_OFFLINE="1", REPOWISE_TELEMETRY_DISABLED="1",
               REPOWISE_SKIP_EDITOR_SETUP="1", REPOWISE_NO_SAVE_KEY="1", DO_NOT_TRACK="1")
    return env


def split(source, env, train, tip, window=HOLDOUT):
    def git(*args):
        return command(source, env, "git", *args)

    history = git("rev-list", "--first-parent", "--parents", "--max-count=" + str(window + 1), tip).splitlines()
    if len(history) != window + 1 or history[-1].split()[0] != train:
        raise ValueError("Unexpected history boundary")
    paths = []
    for row in git("ls-tree", "-r", "-z", train).split("\0"):
        if not row:
            continue
        meta, name = row.split("\t", 1)
        if meta.startswith("100644 blob ") and re.fullmatch(r"(?:[\w@-][\w@.-]*/)*[\w@-][\w@.-]*\.[cm]?[jt]sx?", name):
            paths.append(name)
    if not paths:
        raise ValueError("Empty training tree")
    events = []
    for row in reversed(history[:-1]):
        ids = row.split()
        if len(ids) != 2:
            continue
        commit, parent = ids
        changes = git("diff", "--no-ext-diff", "--no-textconv", "--no-renames", "--diff-filter=M",
                      "--name-only", "-z", parent, commit, "--")
        touched = sorted(set(paths).intersection(changes.split("\0")))
        if len(touched) > 1:
            events.append((commit, touched))
    return paths, events


def checkout(repo, env, source, train, paths):
    # Only the prefix is fetched into the measurement repository. Do not copy
    # configs, hooks, dotfiles, dependencies, links, or any held-out revision.
    repo.mkdir()
    command(repo, env, "git", "init", "--quiet", "--template=", "--initial-branch=main")
    command(repo, env, "git", "fetch", "--quiet", "--no-tags", "--no-recurse-submodules", str(source), train)
    command(repo, env, "git", "update-ref", "HEAD", train)
    command(repo, env, "git", "restore", "--source=" + train, "--staged", "--worktree", "--", *paths)
    if command(repo, env, "git", "rev-parse", "HEAD") != train:
        raise ValueError("Unexpected checkout")


def devcore(repo, env, queries, public=False, profiles=False):
    # Call the raw history ranker before filename, graph and byte-budget rules.
    program = """
const [scanner, history, queries, publicNames] = process.argv.slice(1);
const {filesIn, trackedNames} = await import(scanner);
const {historyHints} = await import(history);
const {git, records, truncated} = publicNames === 'yes' ? trackedNames(process.cwd(),[],true) : filesIn(process.cwd());
if (truncated) throw Error('Partial scan');
const rankings = new Map();
for (const path of JSON.parse(queries)) {
  const hints = historyHints(git, records, new Set([path]), undefined, {sparse:true});
  if (hints.unavailable || hints.shallow || hints.extensionFailed) throw Error('Incomplete Git checkout');
  rankings.set(path, [hints.matches.map(m => m.path), (hints.leads || []).map(m => m.path)]);
}
console.log(JSON.stringify(Object.fromEntries(rankings)));
"""
    lib = DEVCORE.parent / "lib"
    out = json.loads(command(repo, env, "node", "--input-type=module", "-e", program, "--",
                              (lib / "scan.mjs").as_uri(), (lib / "history.mjs").as_uri(), json.dumps(queries), 'yes' if public else 'no'))
    return out if profiles else {q: pair[0] for q, pair in out.items()}


def repowise(repo, env, queries):
    if importlib.metadata.version("repowise") != REPOWISE:
        raise ValueError(f"Expected Repowise {REPOWISE}")
    command(repo, env, "repowise", "init", "--yes", "--no-prose", "--no-editor-setup",
            "--no-save-key", "--no-hook", "--no-distill-hook")
    conn = sqlite3.connect((repo / ".repowise/wiki.db").as_uri() + "?mode=ro", uri=True)
    try:
        # The persisted list is already ordered by unrounded weight.
        rows = dict(conn.execute("SELECT file_path, co_change_partners_json FROM git_metadata"))
        if not rows:
            raise ValueError("Missing Git index")
        return {q: [p["file_path"] for p in json.loads(rows.get(q) or "[]")] for q in queries}
    finally:
        conn.close()


def score(events, paths, rankings):
    candidates = set(paths)
    counts = dict(queries=0, answered=0, hit_at_1=0, hit_at_3=0, targets=0, recovered_at_3=0)
    for _, touched in events:
        for query in touched:
            expected = set(touched) - {query}
            predictions = [p for p in rankings.get(query, []) if p != query and p in candidates][:3]
            counts["queries"] += 1
            counts["answered"] += int(bool(predictions))
            counts["targets"] += len(expected)
            counts["hit_at_1"] += int(bool(expected.intersection(predictions[:1])))
            counts["hit_at_3"] += int(bool(expected.intersection(predictions)))
            counts["recovered_at_3"] += len(expected.intersection(predictions))
    return counts


def measure(name, selection):
    train, tip = SPLITS[name]
    with tempfile.TemporaryDirectory(prefix="devcore-history-") as tmp:
        base = Path(tmp)
        source = base / "history.git"
        env = environment(base / "fetch-home")
        command(base, env, "git", "init", "--quiet", "--bare", "--template=", source)
        command(source, env, "git", "fetch", "--quiet", "--no-tags", "--no-recurse-submodules",
                "https://github.com/" + name + ".git", tip)
        paths, events = split(source, env, train, tip)
        queries = sorted({p for _, touched in events for p in touched})
        result = dict(training=train, tip=tip, window=HOLDOUT, candidates=len(paths),
                      qualifying_commits=len(events), distinct_queries=len(queries), events=dict(events))
        for engine in (devcore, repowise):
            if selection not in ("both", engine.__name__):
                continue
            repo = base / engine.__name__
            local = environment(base / (engine.__name__ + "-home"))
            local["GIT_ALLOW_PROTOCOL"] = "file"
            checkout(repo, local, source, train, paths)
            local["GIT_ALLOW_PROTOCOL"] = ""
            ranks = engine(repo, local, queries) if queries else {}
            if engine is devcore:
                public = devcore(repo, local, queries, public=True) if queries else {}
                result["devcore_public_names"] = score(events, paths, public)
                result["devcore_public_names"]["predictions"] = {
                    q: [p for p in public[q] if p in paths and p != q][:3] for q in queries}
            result[engine.__name__] = score(events, paths, ranks)
            result[engine.__name__]["predictions"] = {q: [p for p in ranks[q] if p in paths and p != q][:3]
                                                       for q in queries}
        return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", choices=["devcore", "repowise", "both"], default="devcore")
    args = parser.parse_args()
    print(json.dumps({name: measure(name, args.engine) for name in SPLITS}, indent=2, sort_keys=True))
