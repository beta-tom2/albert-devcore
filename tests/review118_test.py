"""Audit pair counts, independent groups and comparisons with 1.17."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import cohort
import review118 as review
from review115_test import example


class Pairs(unittest.TestCase):
    def test_frozen_windows_and_reserves_share_no_previous_commit_or_owner(self):
        pins = review.manifest()
        self.assertEqual(len(pins), 104)
        self.assertEqual(len({review.final111.owner(pin) for pin in pins}), len(pins))
        earlier = review.exclusions(pins)
        for pin in pins:
            self.assertTrue(earlier.isdisjoint([pin["train"], pin["tip"]]))

    def test_replay_preserves_both_scores_and_reconciles_displaced_hits(self):
        before = example(0, [3])
        before["scores"]["regular"][0][3] = 2
        before["diagnostics"]["regular"] = {"hit": 2, "recurring-outside-top3": 1}
        before["triple_switches"] = [[0, 1]]
        after = deepcopy(before)
        after["scores"]["baseline"][0][3] = 2
        after["diagnostics"] = {m: {"hit": 2, "no-listed-match": 1} for m in ("regular", "baseline")}
        after["triple_switches"] = [[0, 0]]
        review.verify_replay([after], [before], set())
        self.assertIn("recurring-outside-top3", before["diagnostics"]["regular"])
        after["scores"]["repowise"][0][2] += 1
        with self.assertRaisesRegex(ValueError, "Reference"):
            review.verify_replay([after], [before], set())

    def test_trace_distinguishes_recoveries_from_new_hits(self):
        events = [("a", ["a", "b"]), ("b", ["a", "b", "c"])]
        ranks = {"older": {"a": ["b"], "b": [], "c": ["a"]},
                 "baseline": {"a": ["d"], "b": ["c"], "c": ["a"]},
                 "regular": {"a": ["b"], "b": ["a"], "c": []}}
        self.assertEqual(cohort.trace_first(events, ranks),
                         {"2": {"101": 1, "001": 1}, "3–5": {"101": 1, "011": 1, "110": 1}})

    def test_pairs_by_structure_keep_every_commit_and_omit_only_eligible_projects(self):
        rows = [example(0, [2, 4], [[1, 0], [0, 0]], [1, 0]), example(1, [2]), example(2, [4])]
        rows[1]["eligibility"] = [[2, 0, 1, 0]]
        for mode in ("regular", "baseline"):
            rows[1]["scores"][mode] = [[2, 0, 0, 0]]
            rows[1]["diagnostics"][mode] = {"filtered-focus": 2}
        review.previous.check_rows(rows, set())
        before = deepcopy(rows)
        data = review.analyze(rows, "AK", False)
        pairs = data["strata"]["single"]["2"]
        self.assertEqual((pairs["commits"], pairs["queries"]), (2, 4))
        self.assertEqual(pairs["eligibility"]["open_queries"], 2)
        self.assertEqual(pairs["reference_first_excluded"], 1)
        self.assertEqual(pairs["open_top3"]["regular"]["hit"], 2)
        self.assertEqual(pairs["first_vs_117"]["hit_delta"], 1)
        kept = pairs["leave_one_out"]
        self.assertEqual(set(kept), {r["project"] for r in rows[:2]})
        self.assertEqual(kept[rows[1]["project"]]["top3_commit_gain_pp"], 50)
        self.assertEqual(kept[rows[0]["project"]]["first_gain"], 0)
        self.assertEqual(rows, before)

    def test_changed_coverage_or_exclusions_rejected(self):
        before = example(0, [2, 4])
        before["diagnostics"]["baseline"].pop("no-listed-match")
        after = deepcopy(before)
        review.verify_replay([after], [before], set())
        after["eligibility"][0] = [1, 1, 1, 0]
        with self.assertRaisesRegex(ValueError, "eligibility"):
            review.verify_replay([after], [before], set())
        after = deepcopy(before)
        after["scores"]["regular"][0] = [2, 1, 1, 1]
        with self.assertRaises(ValueError):
            review.validate([after])

    def test_no_pooled_or_replay_substitution_and_no_single_contributor_win(self):
        n = 2 * review.PER_GROUP
        rows = [example(i, [2]*16) for i in range(n)]
        for i, row in enumerate(rows):
            row["group"] = "single" if i < n//2 else "mono"
            row["scores"]["repowise"] = [[2, 0, 0, 0]]*16
        groups = {"AK": rows, "AL": deepcopy(rows)}
        ci = {mode: {m: [1, 3] for m in review.audit.METRICS} for mode in ("baseline", "regular")}
        with patch.object(review.audit, "intervals", return_value=ci), \
                patch.object(review.audit, "first_interval", return_value=[0, 0]):
            self.assertTrue(review.decision(groups)["stable"])
            for sample in ("AKAL", "AIAJ"):
                self.assertFalse(review.comparison(rows, sample, True)["stable_on_cohort"])
            for row in groups["AL"][1:]:
                row["scores"]["repowise"] = row["scores"]["regular"]
            self.assertFalse(review.decision(groups)["stable"])
            self.assertFalse(review.comparison(rows[:-1], "AK", True)["gate"]["passed"])


if __name__ == "__main__":
    unittest.main()
