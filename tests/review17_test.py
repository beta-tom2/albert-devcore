"""Offline regression checks for the 1.7 history comparison."""
import copy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import review17 as review


class HistoryReview(unittest.TestCase):
    def test_equal_commit_weight_and_query_weight_are_distinct(self):
        scores = {m: [[2, 2, 1, 2], [98, 0, 0, 0]] for m in review.MODES}
        scores["repowise"] = [[2, 0, 0, 0], [98, 98, 49, 49]]
        rows = [dict(commits=["a", "b"], scores=scores)]
        regular = review.describe(rows)["modes"]["regular"]
        self.assertEqual(regular["rates_pct"], dict(top3_commit=50, top3_query=2, top1_query=1, answered_query=2))
        self.assertEqual(regular["delta_pp"]["top3_commit"], 25)
        self.assertEqual(regular["delta_pp"]["top3_query"], -47)
        bands = review.by_size(rows)
        self.assertEqual((bands["2"]["queries"], bands["97+"]["queries"]), (2, 98))

    def test_same_paired_draws_as_older_report(self):
        rows = review.read("group-d-results.jsonl")
        old, new = review.paired.intervals(rows, 50), review.intervals(rows, 50)
        for mode, metrics in old.items():
            for metric, ci in metrics.items():
                self.assertEqual(ci, new[mode][metric])
        for row in rows:
            row["scores"]["regular"] = row["scores"]["repowise"]
        self.assertEqual(review.intervals(rows, 50)["regular"]["top3_query"], [0, 0])

    def test_rare_counts_are_a_paired_subset_without_a_replay_reference(self):
        row = dict(scores={mode: [[4, 3, 1, 2]] for mode in review.MODES},
                   rare={mode: [2, 1, 0, 1] for mode in review.MODES[:-1]})
        result = review.rare_summary([row], True)
        self.assertNotIn("repowise", result["modes"])
        self.assertEqual(result["modes"]["regular"]["rates_pct"]["top3_query"], 50)
        for bad in ([3, 2, 0, 1], [2, 0, 0, 0], [2, 1, 1, 0]):
            row["rare"]["baseline"] = bad
            with self.assertRaises(ValueError):
                review.rare_summary([row], True)

    def test_replay_rejects_changed_reference_or_baseline(self):
        original = review.read("group-d-results.jsonl") + review.read("group-e-results.jsonl")
        rows = copy.deepcopy(original)
        for row in rows:
            row["scores"]["baseline"] = row["scores"]["regular"]
        review.check_replay(rows, original)
        for key in ("baseline", "repowise"):
            with self.subTest(key=key):
                altered = copy.deepcopy(rows)
                altered[0]["scores"][key][0][0] += 1
                with self.assertRaises(ValueError):
                    review.check_replay(altered, original)

    def test_only_the_first_reserve_in_the_correct_group_is_admitted(self):
        planned = review.source("review-git16.json")[:12]
        rows = review.read("group-d-results.jsonl")
        old = rows[0]["project"]
        rows[0]["project"] = "sample/replacement"
        first = {k: rows[0][k] for k in ("project", "train", "tip", "group")}
        later = dict(first, project="sample/other")
        self.assertEqual(review.select(rows, planned, [first, later]), {old: first["project"]})
        with self.assertRaises(ValueError):
            review.select(rows, planned, [later, first])


if __name__ == "__main__":
    unittest.main()
