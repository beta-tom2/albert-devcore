"""One-hop calls between files. Each target has one real caller and one named decoy."""
import argparse
import importlib.metadata
import json
import os
from pathlib import Path
import sqlite3
import sys
import tempfile

sys.dont_write_bytecode = True
from history import environment
from run import DEVCORE, REPOWISE, command

# Directory, extension, targeted function, declaration, caller, decoy, optional other module.
# Each caller is a function. Never infer a call from an import alone.
CASES = [
    ("named", "js", "subtotal",
     "export function subtotal() { return 11; }",
     'import {subtotal} from "./source.js";\nexport function basket() { return subtotal(); }',
     'import {subtotal} from "./source.js";\nexport function memo() { return subtotal; }', None),
    ("alias", "js", "usd",
     "export function usd() { return 12; }",
     'import {usd as convert} from "./source.js";\nexport function gross() { return convert(); }',
     'import {usd} from "./other.js";\nexport function net() { return usd(); }',
     "export function usd() { return 10; }"),
    ("common", "js", "margin",
     "function margin() { return 13; }\nmodule.exports = {margin};",
     'const fees = require("./source.js");\nfunction due() { return fees.margin(); }\nmodule.exports = {due};',
     "function draft(account) { return account.margin(); }\nmodule.exports = {draft};", None),
    ("namespace", "ts", "resolvePort",
     "export function resolvePort(): number { return 14; }",
     'import * as host from "./source";\nexport function openPort() { return host.resolvePort(); }',
     'import * as alt from "./other";\nexport function closePort() { return alt.resolvePort(); }',
     "export function resolvePort(): number { return 90; }"),
    ("callback", "ts", "getOffset",
     "export function getOffset(): number { return 15; }",
     'import {getOffset} from "./source";\nexport function scroll() { return getOffset(); }',
     "export function manual(getOffset: () => number) { return getOffset(); }", None),
    ("relative", "py", "round_up",
     "def round_up():\n    return 16",
     "from .source import round_up as ceil\n\ndef default_view():\n    return ceil()",
     "from .other import round_up\n\ndef archived_view():\n    return round_up()",
     "def round_up():\n    return 17"),
    ("module", "py", "quota",
     "def quota():\n    return 18",
     "import module.source as limits\n\ndef monthly():\n    return limits.quota()",
     "def annual(limits):\n    return limits.quota()", None),
    ("bare", "py", "opening",
     "def opening():\n    return 19",
     "from bare.source import opening\n\ndef branch():\n    return opening()",
     'def note():\n    return "opening()"', None),
    ("finance", "java", "apr",
     "package finance;\nclass Interest { static int apr() { return 20; } }",
     "package finance;\nclass Report { int interest() { return Interest.apr(); } }",
     "package finance;\nclass Forecast { int estimate() { return Reserve.apr(); } }",
     "package finance;\nclass Reserve { static int apr() { return 21; } }"),
    ("warehouse", "cs", "Stock",
     "namespace Inventory { public class Depot { public static int Stock() { return 22; } } }",
     "namespace Inventory { public class Pickup { public int Units() { return Depot.Stock(); } } }",
     "namespace Inventory { public class Backlog { public int Pending() { return Remote.Stock(); } } }",
     "namespace Inventory { public class Remote { public static int Stock() { return 23; } } }"),
]


def paths(case):
    folder, ext = case[:2]
    stems = {"java": ("Interest", "Report", "Forecast", "Reserve"),
             "cs": ("Depot", "Pickup", "Backlog", "Remote")}
    return [f"{folder}/{s}.{ext}" for s in stems.get(ext, ("source", "consumer", "decoy", "other"))]


def fixture(repo, env):
    repo.mkdir()
    command(repo, env, "git", "init", "--quiet", "--template=", "--initial-branch=main")
    for case in CASES:
        (repo / case[0]).mkdir()
        if case[1] == "py":
            (repo / case[0] / "__init__.py").write_text('"""Example package."""\n', encoding="utf-8")
        for path, code in zip(paths(case), case[3:], strict=True):
            if code:
                (repo / path).write_text(code + "\n", encoding="utf-8", newline="\n")
    stamp = "2026-12-01T10:00:00Z"
    command(repo, env, "git", "add", ".")
    command(repo, dict(env, GIT_AUTHOR_DATE=stamp, GIT_COMMITTER_DATE=stamp),
            "git", "-c", "user.name=Demo", "-c", "user.email=demo@example.invalid", "commit", "-qm", "Call probes")
    return command(repo, env, "git", "rev-parse", "HEAD")


def devcore(repo, env):
    python = os.environ.get("DEVCORE_TEST_PYTHON", sys.executable)
    if not Path(python).is_absolute() or Path(python).resolve().is_relative_to(repo):
        raise ValueError("Supply DEVCORE_TEST_PYTHON outside the checkout")
    edges = set()
    for case in CASES:
        focus = paths(case)[0]
        plan = json.loads(command(repo, env, "node", DEVCORE, "plan", "--project", repo, "--focus", focus,
                                  "--depth", "1", "--symbol", case[2], "--ast-python", python, "--json"))
        if plan["truncated"] or plan["syntax"]["errors"]:
            raise ValueError(f"Incomplete syntax scan for {focus}: {plan['syntax']}")
        edges.update((f["path"], focus) for f in plan["files"] if f.get("direction") == "consumers")
    return command(repo, env, "node", DEVCORE, "--version"), edges


def repowise(repo, env):
    if importlib.metadata.version("repowise") != REPOWISE:
        raise ValueError(f"Expected Repowise {REPOWISE}")
    command(repo, env, "repowise", "init", "--yes", "--no-prose", "--no-editor-setup",
            "--no-save-key", "--no-hook", "--no-distill-hook")
    db = sqlite3.connect((repo / ".repowise/wiki.db").as_uri() + "?mode=ro", uri=True)
    try:
        # The pinned release stores symbol paths in graph_nodes.file_path.
        rows = db.execute("""
            SELECT s.file_path, t.file_path FROM graph_edges e
            JOIN graph_nodes s ON s.repository_id=e.repository_id AND s.node_id=e.source_node_id
            JOIN graph_nodes t ON t.repository_id=e.repository_id AND t.node_id=e.target_node_id
            WHERE e.edge_type='calls' AND s.node_type='symbol' AND t.node_type='symbol'
        """)
        edges = {(a, b) for a, b in rows if a and b and a != b}
        if not edges:
            raise ValueError("No cross-file symbol calls in index")
        return REPOWISE, edges
    except (sqlite3.Error, ValueError):
        print({table: [r[1] for r in db.execute(f"PRAGMA table_info({table})")][:35]
               for table in ("graph_nodes", "graph_edges")}, file=sys.stderr)
        print(db.execute("SELECT edge_type, count(*) FROM graph_edges GROUP BY edge_type LIMIT 12").fetchall(),
              file=sys.stderr)
        raise
    finally:
        db.close()


def measure(engine):
    with tempfile.TemporaryDirectory(prefix="devcore-symbols-") as tmp:
        base = Path(tmp)
        env = environment(base / "home")
        repo = base / "fixture"
        revision = fixture(repo, env)
        version, edges = engine(repo, env)
    cases = {}
    for case in CASES:
        target, caller, decoy, _ = paths(case)
        found = {source for source, dest in edges if dest == target}
        cases[case[0]] = dict(hit=caller in found, decoy=decoy in found, callers=sorted(found))
    return dict(version=version, fixture=revision, queries=len(cases), hits=sum(c["hit"] for c in cases.values()),
                decoys=sum(c["decoy"] for c in cases.values()), cases=cases)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", choices=["devcore", "repowise", "both"], default="devcore")
    parser.add_argument("--both", action="store_true")
    args = parser.parse_args()
    outputs = {fn.__name__: measure(fn) for fn in (devcore, repowise)
               if args.both or args.engine in ("both", fn.__name__)}
    if len({item["fixture"] for item in outputs.values()}) != 1:
        raise ValueError("Fixture revisions differ")
    print(json.dumps(outputs, sort_keys=True))
