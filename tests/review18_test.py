"""Regression cases for the offline 1.8 comparison, including the enriched sample."""
import copy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import review18 as review


class HistoryReview(unittest.TestCase):
    def setUp(self):
        self.rows = review.read("group-f-results.jsonl")
        self.pins = review.manifest("review-git17.json")[:12]

    def test_only_first_same_category_reserve_can_replace_a_missing_project(self):
        first = self.pins.pop(0)
        self.pins.insert(0, dict(first, project="test/unavailable"))
        other = dict(first, project="test/next")
        self.assertEqual(review.select(self.rows, self.pins, [first, other]),
                         {"test/unavailable": first["project"]})
        with self.assertRaises(ValueError):
            review.select(self.rows, self.pins, [other, first])

    def test_mass_accepts_a_separate_pinned_window_but_never_shared_commits(self):
        row = next(r for r in self.rows if max(x[0] for x in r["scores"]["regular"]) >= 97)
        pin = next(r for r in self.pins if row["project"] == r["project"])
        review.check_mass([row], [pin])
        for pins in ([], [dict(pin, train="0"*40)], [pin, pin]):
            with self.assertRaises(ValueError):
                review.check_mass([row], pins)
        with self.assertRaises(ValueError):
            review.check_rows([row], {row["commits"][0]})

    def test_diagnostics_and_subsets_cannot_inflate_hits(self):
        for key in ("diagnostics", "rare"):
            row = copy.deepcopy(self.rows[0])
            if key == "diagnostics":
                row[key]["regular"]["hit"] = -1
            else:
                row[key]["regular"][0] += 1
            with self.assertRaises(ValueError):
                review.check_rows([row], set())

    def test_replay_preserves_the_original_first_hits_and_rare_reference(self):
        original = self.rows + review.read("group-g-results.jsonl")
        replay = copy.deepcopy(original)
        for row in replay:
            row["scores"]["baseline"] = row["scores"]["regular"]
            row["rare"]["baseline"] = row["rare"]["regular"]
            row["diagnostics"]["baseline"] = row["diagnostics"]["regular"]
            del row["rare"]["repowise"]
        review.check_replay(replay, original)
        self.assertEqual(replay[0]["rare"]["repowise"], original[0]["rare"]["repowise"])
        for section, mode in (("scores", "baseline"), ("scores", "repowise"), ("rare", "baseline")):
            bad = copy.deepcopy(replay)
            bad[0][section][mode] = []
            with self.assertRaises(ValueError):
                review.check_replay(bad, original)

    def test_end_to_end_keeps_mass_out_of_held_out_population(self):
        fg = sorted(self.rows + review.read("group-g-results.jsonl"), key=lambda r: r["project"].casefold())
        replay = copy.deepcopy(fg)
        for row in replay:
            row["scores"]["baseline"] = row["scores"]["regular"]
            row["rare"]["baseline"] = row["rare"]["regular"]
            row["diagnostics"]["baseline"] = row["diagnostics"]["regular"]
        # Use the same shapes but disjoint synthetic IDs, no new data files.
        fresh = copy.deepcopy(fg) + [copy.deepcopy(next(r for r in fg if max(x[0] for x in r["scores"]["regular"]) >= 97))]
        pins = []
        for i, row in enumerate(fresh):
            row.update(project=f"fixture/project-{i}", group="mono" if i % 2 else "single",
                       train=f"{i*1000+800:040x}", tip=f"{i*1000+900:040x}",
                       commits=[f"{i*1000+j:040x}" for j in range(len(row["commits"]))])
            pins.append({k: row[k] for k in ("project", "group", "train", "tip")})
        files = {"replay-fg18.jsonl": replay, "mass-results.jsonl": fresh[24:],
                 "group-h-results.jsonl": fresh[:12], "group-i-results.jsonl": fresh[12:24]}
        read = review.read
        with patch.object(review, "manifest", side_effect=lambda n: pins[24:] if n.startswith("mass") else pins[:24]), \
                patch.object(review, "read", side_effect=lambda n: files[n] if n in files else read(n)):
            groups, replacements = review.datasets()
            self.assertEqual((len(groups["HI"]), len(groups["MASS"]), replacements), (24, 1, {}))
            fresh[24]["commits"][0] = fresh[0]["commits"][0]
            with self.assertRaisesRegex(ValueError, "Repeated test commit"):
                review.datasets()

    def test_size_boundaries_and_enriched_sample_exclusion(self):
        scores = {m: [[n, n, 1, 2] for n in (2, 5, 6, 96, 97)] for m in review.MODES}
        rare = {m: [0]*4 for m in review.MODES}
        row = dict(scores=scores, rare=rare, group="mono", commits=list("abcde"))
        data = review.analyze([row], "MASS")
        self.assertFalse(data["gate"]["checks"]["fresh"])
        small, large = (data["slices"][k] for k in ("2–5", "97+"))
        self.assertEqual((small["commits"], small["queries"], large["queries"]), (2, 7, 97))
        self.assertEqual(small["modes"]["regular"]["hit_at_3"], 4)
        self.assertEqual(data["overall"]["modes"]["regular"]["ci95_pp"]["top1_query"], [0, 0])


if __name__ == "__main__":
    unittest.main()
