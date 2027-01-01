"""Measure call-site and declaration lines on the same nine generated file sets."""
import argparse
from dataclasses import asdict
from hashlib import sha256
import importlib.metadata
import json
from pathlib import Path
import sqlite3
import sys
import tempfile

sys.dont_write_bytecode = True
from history import environment
from run import REPOWISE, command
from symbol_matrix import LANGUAGES, check, score


def reference(f):
    if importlib.metadata.version("repowise") != REPOWISE:
        raise ValueError(f"Expected Repowise {REPOWISE}")
    with tempfile.TemporaryDirectory(prefix="devcore-line-probes-") as tmp:
        base = Path(tmp)
        env = environment(base / "home")
        repo = base / "fixture"
        repo.mkdir()
        command(repo, env, "git", "init", "--quiet", "--template=", "--initial-branch=main")
        for p, code in f.files.items():
            dest = repo / p
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(code, encoding="utf-8", newline="\n")
        stamp = "2026-12-01T10:00:00Z"
        command(repo, env, "git", "add", ".")
        command(repo, dict(env, GIT_AUTHOR_DATE=stamp, GIT_COMMITTER_DATE=stamp),
                "git", "-c", "user.name=Demo", "-c", "user.email=demo@example.invalid", "commit", "-qm", "Call probes")
        command(repo, env, "repowise", "init", "--yes", "--no-prose", "--no-editor-setup",
                "--no-save-key", "--no-hook", "--no-distill-hook")
        db = sqlite3.connect((repo / ".repowise/wiki.db").as_uri()+"?mode=ro", uri=True)
        try:
            symbols = db.execute("SELECT count(*) FROM graph_nodes WHERE node_type='symbol'").fetchone()[0]
            rows = db.execute("""
                SELECT s.file_path, t.file_path, e.call_lines_json, t.start_line
                FROM graph_edges e
                JOIN graph_nodes s ON s.repository_id=e.repository_id AND s.node_id=e.source_node_id
                JOIN graph_nodes t ON t.repository_id=e.repository_id AND t.node_id=e.target_node_id
                WHERE e.edge_type='calls' AND s.node_type='symbol' AND t.node_type='symbol'
                  AND s.file_path<>t.file_path
                ORDER BY s.file_path,t.file_path,t.start_line,e.call_lines_json
            """)
            edges, unlocated = [], 0
            for src,dst,locations,definition in rows:
                lines = json.loads(locations or "[]")
                if not lines or not definition:
                    unlocated += 1
                    continue
                if src not in f.files or dst not in f.files or any(type(n)!=int or n<=0 for n in lines):
                    raise ValueError("Unexpected call source or location")
                for line in lines:
                    edges.append({"from":src,"to":dst,"line":line,"definition":definition})
            data = score(f,edges)
            if not data["proposed"]:
                data["precision"] = None
            return dict(version=REPOWISE, symbols=symbols, unlocated=unlocated, **data)
        finally:
            db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", nargs="+", choices=LANGUAGES, default=LANGUAGES)
    args = parser.parse_args()
    for lang in args.only:
        fixture = check(lang)
        digest = sha256(json.dumps(asdict(fixture),sort_keys=True,separators=(",",":")).encode()).hexdigest()
        print(json.dumps({lang:dict(fixture=digest, **reference(fixture))},separators=(",",":")),flush=True)
