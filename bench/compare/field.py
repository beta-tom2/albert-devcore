"""Reproduce the 1.2 history check. Use a disposable environment. See README."""
import json
import sys
import tempfile
from pathlib import Path
sys.dont_write_bytecode = True
import history as h

FRESH = {
    "sindresorhus/ky": ("323b98f0a326f3967dc16acd34f2755da3ebd63a", "1feef4d0774c3704a5bf1e36f3c9f4e10367b72a"),
    "immerjs/immer": ("faaf3bbbfe3daa80b4649ac562d978c40c4ad612", "06364d1444eb72619418154391762dc589c65890"),
    "fastify/fastify": ("558019b1d9748113d46a90a1ecdd72875c6987ec", "cacaf30e2d2b7e476baa06760ccf9aea4cd1d49a"),
}

def run(name, split, both):
    train, tip = split
    with tempfile.TemporaryDirectory(prefix="devcore-field-") as tmp:
        base = Path(tmp)
        source = base / "history.git"
        env = h.environment(base / "fetch")
        h.command(base, env, "git", "init", "--quiet", "--bare", "--template=", source)
        h.command(source, env, "git", "fetch", "--quiet", "--no-tags", "--no-recurse-submodules",
                  "https://github.com/" + name + ".git", tip)
        paths, events = h.split(source, env, train, tip)
        queries = sorted({p for _, touched in events for p in touched})
        scores = {}
        def record(key, predictions):
            score = h.score(events, paths, predictions)
            scores[key] = {k: score[k] for k in ("answered", "hit_at_1", "hit_at_3", "queries")}
            scores[key]["by_commit"] = [[len(fs), h.score([(cid,fs)], paths, predictions)["hit_at_3"]]
                                        for cid, fs in events]
        for engine in ([h.devcore,h.repowise] if both else [h.devcore]):
            repo = base / engine.__name__
            local = h.environment(base / (engine.__name__ + "-home"))
            local["GIT_ALLOW_PROTOCOL"] = "file"
            h.checkout(repo, local, source, train, paths)
            local["GIT_ALLOW_PROTOCOL"] = ""
            if engine is h.repowise:
                record("repowise", engine(repo, local, queries) if queries else {})
                continue
            for key, public in [("regular",False),("public",True)]:
                raw = engine(repo, local, queries, public=public, profiles=True) if queries else {}
                record(key, {q: pair[0] for q,pair in raw.items()})
                record(key+"_sparse", {q: pair[0]+pair[1] for q,pair in raw.items()})
        return dict(project=name, fresh=name in FRESH, train=train, tip=tip, commits=[cid for cid,_ in events], scores=scores)

if __name__ == "__main__":
    for repo, pair in {**FRESH, **h.SPLITS}.items():
        print(json.dumps(run(repo, pair, "--both" in sys.argv), separators=(",",":")), flush=True)
