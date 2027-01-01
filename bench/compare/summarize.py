"""Reproduce the 1.2 counts and illustrative paired resampling by commit."""
import json
from pathlib import Path
import random
from statistics import mean

rows = [json.loads(s) for s in Path(__file__).with_name("field-results.jsonl").read_text().splitlines()]
assert len(rows) == len({row["project"] for row in rows}) == 9
keys = ["regular", "regular_sparse", "public", "public_sparse", "repowise"]
for row in rows:
    for key in keys:
        d = row["scores"][key]
        assert len(row["commits"]) == len(d["by_commit"])
        assert [x[0] for x in d["by_commit"]] == [x[0] for x in row["scores"]["repowise"]["by_commit"]]
        assert sum(n for n, _ in d["by_commit"]) == d["queries"]
        assert sum(h for _, h in d["by_commit"]) == d["hit_at_3"]
        assert 0 <= d["hit_at_1"] <= d["hit_at_3"] <= d["answered"] <= d["queries"]

for label, selected in [("All",rows),("New",[r for r in rows if r["fresh"]]),("Original",[r for r in rows if not r["fresh"]])]:
    print(label, "mode | top 1 | top 3 | total | mean over commits | gap vs Repowise (resampled 95% range, pp)")
    for key in keys:
        def total(metric):
            return sum(r["scores"][key][metric] for r in selected)
        groups = [[(h-b)/n for (n,h), (_,b) in zip(r["scores"][key]["by_commit"],r["scores"]["repowise"]["by_commit"])] for r in selected]
        n_commits = sum(map(len,groups))
        avg = mean(h/n for r in selected for n,h in r["scores"][key]["by_commit"])
        rng = random.Random(120)
        trials = sorted(100*sum(sum(rng.choices(g,k=len(g))) for g in groups)/n_commits for _ in range(10000))
        print(key, total("hit_at_1"), total("hit_at_3"), total("queries"), f"{100*avg:.1f}%", f"{trials[249]:.1f} to {trials[9749]:.1f}")
