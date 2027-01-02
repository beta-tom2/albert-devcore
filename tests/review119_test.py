"""Audit 1.19 membership changes without changing top-one or eligibility."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import cohort
import review119 as review
from review115_test import example


class Triples(unittest.TestCase):
    def test_trace_counts_each_focus_once_even_with_two_correct_peers(self):
        events = [("a", ["a", "b", "c"])]
        ranks = {k: {"a": ["x", "b", "c"], "b": [], "c": ["z", "x", "y", "a"]}
                 for k in ("older", "baseline", "regular")}
        ranks["baseline"]["a"] = ["x"]
        self.assertEqual(cohort.trace_hits(events, ranks, 3), {"3–5": {"101": 1, "000": 2}})
        self.assertEqual(cohort.trace_first(events, ranks), {"3–5": {"000": 3}})

    def test_trace_reconciles_old_losses_without_counting_first_hits(self):
        after = example(0, [3], gains=[1])
        before = deepcopy(after)
        before["scores"]["regular"][0][3] = 2
        before["triple_switches"] = [[0, 1]]
        after["patterns"] = {"3–5": {"111": 2, "101": 1}}
        self.assertEqual(review.trace([before], [after])["3–5"], {"lost": 1, "recovered": 1})
        after["patterns"] = {"3–5": {"111": 2, "001": 1}}
        with self.assertRaises(ValueError):
            review.trace([before], [after])

    def test_neither_a_cancelled_first_change_nor_rare_drift_can_pass(self):
        row = example(0, [3])
        review.validate([row])
        for key in ("first", "rare", "coverage"):
            bad = deepcopy(row)
            if key == "first":
                bad["switches"] = [[1, 1]]
            if key == "rare":
                bad["rare"]["regular"][2] += 1
            if key == "coverage":
                bad["scores"]["regular"][0][1] -= 1
            with self.assertRaises(ValueError):
                review.validate([bad])

    def test_preserve_structure_and_commit_weights(self):
        rows = [example(0, [3, 5], gains=[1, 0]), example(1, [4], gains=[1]), example(2, [2])]
        data = review.analyze(rows, "AM", False)
        part = data["strata"]["single"]["3–5"]
        self.assertAlmostEqual(part["top3_commit_vs_118"]["delta_pp"], 100*(1/3+1/4)/3)
        self.assertEqual(set(part["leave_one_out"]), {r["project"] for r in rows[:2]})
        self.assertEqual(part["first_vs_118"]["hit_delta"], 0)

    def test_two_independent_cohorts_required_even_if_pooled_rates_are_high(self):
        rows = [example(i, [3]*8) for i in range(2*review.PER_GROUP)]
        for i, row in enumerate(rows):
            row["group"] = "single" if i < review.PER_GROUP else "mono"
            row["scores"]["repowise"] = [[3, 0, 0, 0]]*8
        groups = {"AM": rows, "AN": deepcopy(rows)}
        ci = {mode: {m: [1, 3] for m in review.audit.METRICS} for mode in ("baseline", "regular")}
        with patch.object(review.audit, "intervals", return_value=ci), \
                patch.object(review.audit, "first_interval", return_value=[0, 0]):
            self.assertTrue(review.decision(groups)["stable"])
            for sample in ("AMAN", "AKAL"):
                self.assertFalse(review.comparison(rows, sample, True)["stable_on_cohort"])
            for row in groups["AN"][1:]:
                row["scores"]["repowise"] = row["scores"]["regular"]
            self.assertFalse(review.decision(groups)["stable"])


if __name__ == "__main__":
    unittest.main()
