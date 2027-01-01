"""Cross-check client-file → HTTP registration-file pairs in three Git checkouts.

This checks static route matching, including mount prefixes. No application,
server, database or simulated request runs. A possible file edge counts on
either side. Database hints and symbol precision are outside the comparison.
"""
import argparse
import importlib.metadata
import json
from pathlib import Path
import sys
import tempfile

sys.dont_write_bytecode = True
from history import environment
from run import DEVCORE, REPOWISE, command

# One request per consumer file. None means the request should have no provider.
CASES = {
    "list.js": ('fetch("/catalog/items")', "node/list.js"),
    "read.ts": ('fetch(`/billing/orders/${id}`)', "python/read.py"),
    "create.js": ('axios.post("/cart/items", {})', "node/create.js"),
    "edit.ts": ('axios.patch("/accounts/profile", {})', "python/edit.py"),
    "remove.js": ('fetch("/cart/lines/42", {method: "DELETE"})', "node/remove.js"),
    "query.ts": ('fetch("/library/search?q=demo")', "python/query.py"),
    "mounted.ts": ('fetch("/store/reviews")', "node/reviews.js"),
    "prefix.js": ('axios.get("/v2/receipts")', "python/receipts.py"),
    "wrong.js": ('fetch("/catalog/archive")', None),
    "missing.ts": ('fetch("/cart/unlisted")', None),
}
EXPRESS = 'const express = require("express");\nconst app = express();\n'
FASTAPI = 'from fastapi import FastAPI\napp = FastAPI()\n'
FILES = {
    "web": {
        path: ('import axios from "axios";\n' if call.startswith("axios.") else "")
        + ('export const send = (id: string) => ' if path == "read.ts" else 'export const send = () => ')
        + call + ';' for path, (call, _) in CASES.items()
    },
    "node": {
        "list.js": EXPRESS + 'app.get("/catalog/items", (req, res) => res.json([]));',
        "create.js": EXPRESS + 'app.post("/cart/items", (req, res) => res.sendStatus(201));',
        "remove.js": EXPRESS + 'app.delete("/cart/lines/:id", (req, res) => res.sendStatus(204));',
        "reviews.js": EXPRESS + 'const router = express.Router();\n'
                      'router.get("/reviews", (req, res) => res.json([]));\napp.use("/store", router);',
        "other.js": EXPRESS + 'app.post("/catalog/archive", (req, res) => res.sendStatus(202));\n'
                    '// app.get("/cart/unlisted", (req, res) => res.sendStatus(404));\n'
                    'app.get("/cart/items", (req, res) => res.json([]));',
    },
    "python": {
        "read.py": FASTAPI + '@app.get("/billing/orders/{id}")\ndef read(id: int):\n    return id',
        "edit.py": FASTAPI + '@app.patch("/accounts/profile")\ndef edit():\n    return True',
        "query.py": FASTAPI + '@app.get("/library/search")\ndef search(q: str):\n    return q',
        "receipts.py": FASTAPI + 'from fastapi import APIRouter\nrouter = APIRouter()\n'
                       '@router.get("/receipts")\ndef receipts():\n    return []\n'
                       'app.include_router(router, prefix="/v2")',
        "other.py": FASTAPI + '@app.post("/catalog/items")\ndef other():\n    return False',
    },
}


def prepare(base, env):
    heads = {}
    for alias, sources in FILES.items():
        repo = base / alias
        repo.mkdir()
        command(repo, env, "git", "init", "-q", "--template=", "--initial-branch=main")
        for path, code in sources.items():
            (repo / path).write_text(code + "\n", encoding="utf-8", newline="\n")
        command(repo, env, "git", "add", ".")
        stamp = "2026-12-10T12:00:00Z"
        command(repo, dict(env, GIT_AUTHOR_DATE=stamp, GIT_COMMITTER_DATE=stamp), "git",
                "-c", "user.name=Demo", "-c", "user.email=demo@example.invalid", "commit", "-qm", "routes")
        heads[alias] = command(repo, env, "git", "rev-parse", "HEAD")
    return heads


def devcore(base, env):
    found, calls = {}, {}
    for path in CASES:
        report = json.loads(command(base, env, "node", str(DEVCORE), "services", "--project", "web",
                                    "--peer", "node", "--peer", "python", "--focus", path, "--json"))
        if report["truncated"]:
            raise ValueError("Incomplete service scan")
        calls[path] = [c["status"] for c in report["calls"]]
        found[path] = sorted({list(FILES)[d["root"]] + "/" + d["path"]
                              for c in report["calls"] for d in c["candidates"]})
    return {"found": found, "statuses": calls,
            "version": command(base, env, "node", str(DEVCORE), "--version")}


def reference_worker(base):
    if importlib.metadata.version("repowise") != REPOWISE:
        raise ValueError(f"Expected Repowise {REPOWISE}")
    from repowise.core.workspace.extractors.http import HttpExtractor
    from repowise.core.workspace.matching import annotate_consumer_targets, match_contracts

    contracts = [c for alias in FILES for c in HttpExtractor().extract(base / alias, alias)]
    annotate_consumer_targets(contracts)
    links = match_contracts(contracts)
    found = {path: sorted({link.provider_repo + "/" + link.provider_file for link in links
                           if link.consumer_repo == "web" and link.consumer_file == path})
             for path in CASES}
    if not any(found.values()):
        raise RuntimeError(f"No reference links. Check HTTP extraction ({len(contracts)} contracts, "
                           f"{len(links)} links) before scoring.")
    return {"version": REPOWISE, "found": found, "contracts": sorted(
        (c.repo, c.file_path, c.role, c.contract_id) for c in contracts)}


def measure(engine):
    with tempfile.TemporaryDirectory(prefix="devcore-routes-") as temp:
        base = Path(temp).resolve()
        env = environment(base / "home")
        heads = prepare(base, env)
        if engine == "devcore":
            report = devcore(base, env)
        else:
            raw = command(base, env, sys.executable, str(Path(__file__).resolve()), "--worker")
            report = json.loads(raw.splitlines()[-1])
    found = report["found"]
    report["heads"] = heads
    report["hits"] = sum(target in found[p] for p, (_, target) in CASES.items() if target)
    report["unexpected"] = {p: sorted(set(paths) - {CASES[p][1]}) for p, paths in found.items()
                            if set(paths) - {CASES[p][1]}}
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", choices=["devcore", "repowise", "both"], default="both")
    parser.add_argument("--worker", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.worker:
        print(json.dumps(reference_worker(Path.cwd())))
    else:
        engines = ["devcore", "repowise"] if args.engine == "both" else [args.engine]
        output = {key: measure(key) for key in engines}
        if len(engines) == 2 and output["devcore"]["heads"] != output["repowise"]["heads"]:
            raise ValueError("Different checkout IDs")
        output["expected"] = {p: target for p, (_, target) in CASES.items()}
        print(json.dumps(output, indent=2, sort_keys=True))
