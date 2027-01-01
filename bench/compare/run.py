"""Small file reachability probes. Uses only synthetic code in disposable repositories."""
import argparse
import collections
import importlib.metadata
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import tempfile

DEVCORE = Path(__file__).resolve().parents[2] / "devcore.mjs"
REPOWISE = "0.66.0"
DEPTH = 4
# Language label, dependency and direct importer. Each expectation is fixed here.
PAIRS = [
    ("JavaScript", "js/price.js", "export const price = 3;",
     "js/basket.js", 'import {price} from "./price.js";\nexport const total = price * 2;'),
    ("TypeScript", "ts/cost.ts", "export const cost: number = 3;",
     "ts/sale.ts", 'import {cost} from "./cost";\nexport const result = cost + 1;'),
    ("Python", "orders/discount.py", "def discount():\n    return 2",
     "orders/invoice.py", "from .discount import discount\nvalue = discount()"),
    ("Go", "money/amount.go", "package money\n\nconst Cents = 12",
     "cmd/pay/main.go", 'package main\n\nimport "example.org/shop/money"\n\nfunc main() { println(money.Cents) }'),
    ("Rust", "rs/src/fees.rs", "pub fn fee() -> i32 { 4 }",
     "rs/src/lib.rs", "mod fees;\npub fn charge() -> i32 { fees::fee() }"),
    ("C", "c/amount.h", "#define AMOUNT 8",
     "c/charge.c", '#include "amount.h"\nint charge(void) { return AMOUNT; }'),
    ("C++", "cpp/cents.hpp", "constexpr int cents = 99;",
     "cpp/pay.cpp", '#include "cents.hpp"\nint pay() { return cents; }'),
    ("Java", "java/acct/Tax.java", "package acct;\npublic class Tax { public int value = 5; }",
     "java/bill/Due.java", "package bill;\nimport acct.Tax;\npublic class Due { int n = new Tax().value; }"),
    ("Kotlin", "kotlin/rates/Rate.kt", "package rates\nclass Rate(val pct: Int)",
     "kotlin/sales/Quote.kt", "package sales\nimport rates.Rate\nval quote = Rate(7)"),
    ("Ruby", "rb/fee.rb", "def fee\n  2\nend",
     "rb/purchase.rb", 'require_relative "fee"\nputs fee'),
    ("PHP", "php/vat.php", "<?php\nfunction vat() { return 7; }",
     "php/sale.php", "<?php\nrequire_once __DIR__ . '/vat.php';\necho vat();"),
    ("Dart", "dart/lib/unit.dart", "const int unit = 8;",
     "dart/lib/cart.dart", "import 'unit.dart';\nint cart() => unit * 2;"),
    ("C#", "cs/Products/Unit.cs", "namespace Products { public class Unit { } }",
     "cs/Cart/Line.cs", "using Products;\nnamespace Cart { public class Line { public Unit item = new Unit(); } }"),
    ("Scala", "scala/items/Tag.scala", "package items\nclass Tag",
     "scala/cart/Line.scala", "package cart\nimport items.Tag\nclass Line { val tag = new Tag }"),
    ("CSS", "styles/palette.css", ":root { --ink: blue; }",
     "styles/theme.css", '@import "./palette.css";\nbody { color: var(--ink); }'),
]
EXTRA = {
    "go.mod": "module example.org/shop\n\ngo 1.21",
    "rs/Cargo.toml": '[package]\nname = "shop"\nversion = "0.1.0"\nedition = "2021"',
    "orders/__init__.py": '"""Shop orders."""',
    "js/presenter.js": 'import {total} from "./basket.js";\nexport const label = String(total);',
    "js/receipt.js": 'import {label} from "./presenter.js";\nconsole.log(label);',
    "js/decoy.js": '// import {price} from "./price.js";\nexport const fixed = 9;',
}
BASE = "ledger.js"
PARTNER = "display.js"
SINGLE = "printer.js"


def command(repo, env, *args, timeout=180):
    run = subprocess.run(args, cwd=repo, env=env, encoding="utf-8", errors="replace",
                         capture_output=True, stdin=subprocess.DEVNULL, timeout=timeout)
    if run.returncode:
        raise RuntimeError(f"{args[0]} exited {run.returncode}\n{run.stdout[-1600:]}\n{run.stderr[-1600:]}")
    return run.stdout.strip()


def fixture(root):
    repo = root / "shop"
    repo.mkdir()
    home = root / "home"
    home.mkdir()
    env = {k: os.environ[k] for k in ("PATH", "SystemRoot", "TEMP", "TMP", "LD_LIBRARY_PATH") if k in os.environ}
    env.update(HOME=str(home), USERPROFILE=str(home), GIT_CONFIG_NOSYSTEM="1",
               GIT_CONFIG_GLOBAL=os.devnull, GIT_TERMINAL_PROMPT="0", LC_ALL="C.UTF-8",
               REPOWISE_OFFLINE="1", REPOWISE_TELEMETRY_DISABLED="1",
               REPOWISE_SKIP_EDITOR_SETUP="1", REPOWISE_NO_SAVE_KEY="1", DO_NOT_TRACK="1")
    command(repo, env, "git", "init", "--quiet", "--initial-branch=main")
    patches = [dict(EXTRA)]
    for _, source, code, consumer, use in PAIRS:
        patches[0].update({source: code, consumer: use})
    # Never seed all the history candidates in the same commit.
    for i in range(4):
        patches.append({BASE: f"export const balance = {i};",
                        PARTNER: f"export const digits = {i + 1};"})
    patches.append({BASE: "export const balance = 4;", SINGLE: "export const copies = 1;"})
    for i, patch in enumerate(patches):
        for name, code in patch.items():
            dest = repo / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(code + "\n", encoding="utf-8", newline="\n")
        stamp = f"2026-12-{12+i:02d}T12:00:00Z"
        command(repo, env, "git", "add", ".")
        command(repo, dict(env, GIT_AUTHOR_DATE=stamp, GIT_COMMITTER_DATE=stamp),
                "git", "-c", "user.name=Example", "-c", "user.email=demo@example.org",
                "commit", "-qm", f"Sample change {i}")
    return repo, env, command(repo, env, "git", "rev-parse", "HEAD")


def devcore(repo, env):
    version = command(repo, env, "node", DEVCORE, "--version")
    selected = {}
    for focus in [row[1] for row in PAIRS] + [BASE]:
        raw = command(repo, env, "node", DEVCORE, "plan", "--project", repo, "--focus", focus,
                      "--depth", str(DEPTH), "--history", "--json")
        plan = json.loads(raw)
        if plan["truncated"]:
            raise ValueError(f"Incomplete plan for {focus}")
        selected[focus] = {f["path"]: f for f in plan["files"]}
    partners = {path: f["cochange"]["count"] for path, f in selected[BASE].items() if f.get("cochange")}
    return version, selected, partners


def repowise(repo, env):
    version = importlib.metadata.version("repowise")
    if version != REPOWISE:
        raise ValueError(f"Expected Repowise {REPOWISE}, got {version}")
    command(repo, env, "repowise", "init", "--yes", "--no-prose", "--no-editor-setup",
            "--no-save-key", "--no-hook", "--no-distill-hook")
    # Inspect the recorded graph, not generated descriptions or search matches.
    db = (repo / ".repowise/wiki.db").as_uri() + "?mode=ro"
    conn = sqlite3.connect(db, uri=True)
    try:
        nodes = {x[0] for x in conn.execute("SELECT node_id FROM graph_nodes WHERE node_type='file'")}
        reverse = collections.defaultdict(set)
        for src, dst in conn.execute("SELECT source_node_id,target_node_id FROM graph_edges WHERE edge_type='imports'"):
            if src in nodes and dst in nodes:
                reverse[dst].add(src)
        row = conn.execute("SELECT co_change_partners_json FROM git_metadata WHERE file_path=?", (BASE,)).fetchone()
        if not row or not reverse:
            raise ValueError("Missing import graph or Git metadata. Check the index schema and indexing tier.")
        partners = {p["file_path"]: p["frequency"] for p in json.loads(row[0])}
    finally:
        conn.close()
    selected = {}
    for _, focus, *_ in PAIRS:
        visited = frontier = {focus}
        for _ in range(DEPTH):
            frontier = {src for path in frontier for src in reverse[path]} - visited
            visited = visited | frontier
        selected[focus] = visited
    return version, selected, partners


def measure(engine):
    with tempfile.TemporaryDirectory(prefix="devcore-compare-") as tmp:
        repo, env, revision = fixture(Path(tmp))
        version, selected, partners = engine(repo, env)
        hits = {label: use in selected[focus] for label, focus, _, use, _ in PAIRS}
        return {
            "fixture": revision, "version": version, "direct_hits": sum(hits.values()),
            "direct_cases": hits, "js_three_hops": "js/receipt.js" in selected["js/price.js"],
            "comment_ignored": "js/decoy.js" not in selected["js/price.js"],
            "shared_commit_count": partners.get(PARTNER, 0), "single_commit_ignored": SINGLE not in partners,
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", choices=["devcore", "repowise", "both"], default="devcore")
    args = parser.parse_args()
    outputs = {fn.__name__: measure(fn) for fn in (devcore, repowise)
               if args.engine in ("both", fn.__name__)}
    if len({result["fixture"] for result in outputs.values()}) != 1:
        raise ValueError("Git fixtures differ")
    print(json.dumps(outputs, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
