"""Run offline with python -B tests/paired_test.py."""
import io
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import paired


def row(project="org/repo", group="single", n=2):
    commits = [f"{i:040x}" for i in range(n)]
    scores = {mode: [[2, 1, 0, 1] for _ in commits] for mode in paired.MODES}
    return dict(project=project, group=group, commits=commits, scores=scores)


def report(*rows, trials=40):
    data = io.StringIO("\n".join(map(json.dumps, rows)))
    return paired.analyze(paired.read_rows(data), trials=trials)


class PairedTest(unittest.TestCase):
    def test_denominators_and_empty_answers(self):
        r = row()
        for scores in r["scores"].values():
            scores[1] = [8, 0, 0, 0]
        r["scores"]["regular"][0] = [2, 2, 1, 2]
        result = report(r)
        overall = result["overall"]
        self.assertEqual(overall["queries"], 10)
        m = overall["modes"]["regular"]
        self.assertEqual([m[k] for k in ("answered", "hit_at_1", "hit_at_3")], [2, 1, 2])
        self.assertEqual(m["rates_pct"], dict(top3_commit=50, top1_query=10, answered_query=20))
        self.assertEqual(m["delta_pp"], dict(top3_commit=25, top1_query=10, answered_query=10))
        self.assertFalse(result["gate"]["passed"])

    def test_resample_commits_but_keep_modes_paired(self):
        r = row()
        r["scores"]["regular"] = [[2, 2, 2, 2], [2, 0, 0, 0]]
        r["scores"]["public"][0] = r["scores"]["repowise"][0] = [2, 2, 1, 2]
        modes = report(r, trials=1000)["overall"]["modes"]
        self.assertEqual(modes["public"]["ci95_pp"]["top3_commit"], [0, 0])
        self.assertEqual(modes["regular"]["ci95_pp"]["top3_commit"], [-50, 0])
        self.assertEqual(modes["regular"]["ci95_pp"]["answered_query"], [-50, 0])
        self.assertEqual(modes["regular"]["ci95_pp"]["top1_query"], [0, 50])

    def test_resample_projects_and_report_groups(self):
        a, b = row("org/a", n=25), row("org/b", "mono", 30)
        a["scores"]["regular"] = [[2, 2, 2, 2]] * 25
        b["scores"]["regular"] = [[2, 0, 0, 0]] * 30
        res = report(a, b, trials=200)
        self.assertEqual(res, report(b, a, trials=200))
        bounds = res["overall"]["modes"]["regular"]["ci95_pp"]
        self.assertEqual(bounds["top3_commit"], [-50, 50])
        self.assertEqual(res["groups"]["mono"]["commits"], 30)
        self.assertEqual(res["projects"]["org/a"]["queries"], 50)
        self.assertIn("org/a", paired.markdown(res))

    def test_gate_requires_counts_and_all_three_lower_bounds(self):
        rows = [row(f"org/{i}", "mono" if i % 2 else "single", 25) for i in range(12)]
        self.assertTrue(report(*rows)["gate"]["passed"])
        self.assertFalse(report(*rows[:-1], row("org/11", n=24))["gate"]["passed"])
        self.assertFalse(report(*rows[:-2], row("org/10", n=50))["gate"]["passed"])
        for loss, reference in (
            ([2, 2, 0, 1], [2, 2, 1, 1]),  # first
            ([2, 2, 1, 1], [2, 2, 1, 2]),  # first three
            ([2, 1, 1, 1], [2, 2, 1, 1]),  # answered
        ):
            for r in rows:
                r["scores"]["repowise"] = [reference] * 25
                r["scores"]["regular"] = [loss] * 25
            self.assertFalse(report(*rows)["gate"]["passed"])
        # A near-zero observed gap can still have a low interval bound.
        rows[0]["scores"]["regular"] = [[2, 1, 1, 1]] * 25
        for r in rows[1:]:
            r["scores"]["regular"] = [[2, 2, 1, 1]] * 25
        rows[0]["scores"]["regular"][10:] = [[2, 2, 1, 1]] * 15
        res = report(*rows, trials=200)
        self.assertGreater(res["overall"]["modes"]["regular"]["delta_pp"]["answered_query"], -2)
        self.assertFalse(res["gate"]["passed"])

    def test_exact_margin_is_inclusive(self):
        rows = [row(f"org/{i}", n=25) for i in range(12)]
        for r in rows:
            for mode in paired.MODES:
                hits = 50 if mode == "repowise" else 49
                r["scores"][mode] = [[50, hits, hits, hits]] * 25
        res = report(*rows)
        self.assertEqual(res["overall"]["modes"]["regular"]["ci95_pp"]["top3_commit"], [-2, -2])
        self.assertTrue(res["gate"]["passed"])

    def test_optional_profiles_are_consistent(self):
        r = row()
        core = {**r, "scores": {k: r["scores"][k] for k in paired.CORE}}
        self.assertIn("short", report(r)["overall"]["modes"])
        self.assertNotIn("short", report(core)["overall"]["modes"])
        with self.assertRaises(ValueError):
            report(core, row("org/b"))
        del r["scores"]["short_baseline"]
        with self.assertRaises(ValueError):
            report(r)

    def test_published_cohorts(self):
        folder = Path(paired.__file__).parent
        with (folder / "field-results.jsonl").open(encoding="utf-8") as source:
            seen = {json.loads(line)["project"].lower() for line in source}
        for name in ("pilot", "cohort"):
            manifest = json.loads((folder / f"{name}.json").read_text(encoding="utf-8"))
            with (folder / f"{name}-results.jsonl").open(encoding="utf-8") as source:
                rows = paired.read_rows(source)
            self.assertEqual(len(manifest), 12)
            self.assertEqual(len(rows), len(manifest))
            self.assertEqual(sum(r["group"] == "mono" for r in rows), 6)
            for item in rows:
                project = item["project"]
                self.assertNotIn(project.lower(), seen)
                seen.add(project.lower())
                self.assertIn({k: item[k] for k in ("project", "group", "train", "tip")}, manifest)
                self.assertEqual(item["window"], 200)
                for mode in ("regular", "baseline"):
                    counts = item["diagnostics"][mode]
                    self.assertEqual(sum(counts.values()), sum(v[0] for v in item["scores"][mode]))
                    self.assertEqual(counts.get("hit", 0), sum(v[3] for v in item["scores"][mode]))
                if name == "cohort":
                    for before, after in (("baseline", "regular"), ("short_baseline", "short")):
                        for a, b in zip(item["scores"][before], item["scores"][after]):
                            self.assertTrue(all(y >= x for x, y in zip(a, b)))

    def test_module_replay_preserves_frozen_default(self):
        folder = Path(paired.__file__).parent
        with (folder / "cohort-results.jsonl").open(encoding="utf-8") as source:
            original = {r["project"]: r for r in paired.read_rows(source)}
        with (folder / "modules-results.jsonl").open(encoding="utf-8") as source:
            for line in source:
                replay = json.loads(line)
                prior = original.pop(replay["project"])
                self.assertEqual(replay["commits"], prior["commits"])
                self.assertEqual(replay["scores"]["regular"], prior["scores"]["regular"])
                for before, after in (("regular","module"), ("moves","both")):
                    for a,b in zip(prior["scores"][before], replay["scores"][after], strict=True):
                        self.assertEqual(a[0], b[0])
                        self.assertTrue(all(y >= x for x, y in zip(a, b)))
                        self.assertTrue(0 <= b[2] <= b[3] <= b[1] <= b[0])
        self.assertEqual(original, {})

    def test_validation(self):
        r = row()
        for change in (dict(group="other"), dict(commits=["abc", "def"]), dict(scores={}),
                       dict(commits=["a" * 40] * 2), dict(project="")):
            with self.assertRaises(ValueError):
                report({**r, **change})
        bad_scores = ([2, 0, 0, 1], [2, 1, 1, 0], [2, 3, 1, 2], [2, 1, -1, 0],
                      [2, True, 0, 1], [2, 0, 0], [3, 2, 1, 1])
        cases = [[], [[2, 1, 0, 0]]] + [[[2, 1, 0, 1], s] for s in bad_scores]
        for bad in cases:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                report({**r, "scores": {**r["scores"], "baseline": bad}})
        with self.assertRaises(ValueError):
            report(r, row("org/REPO"))
        for raw in ("", "null", "{", '{"project":"x",' + json.dumps(r)[1:]):
            with self.assertRaises(ValueError):
                paired.read_rows(io.StringIO(raw))


if __name__ == "__main__":
    unittest.main()
