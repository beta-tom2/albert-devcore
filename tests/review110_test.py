"""Regression tests for the 1.10 Git comparison. No network or generated data required."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import review110 as review


class HistoryReview(unittest.TestCase):
    def setUp(self):
        self.old = review.review19.read("group-n-results.jsonl")
        self.rows = deepcopy(self.old)
        for row in self.rows:
            for field in ("scores", "rare", "diagnostics"):
                row[field]["baseline"] = deepcopy(row[field]["regular"])
            for field in ("scores", "rare"):
                row[field]["outputs"] = deepcopy(row[field]["regular"])

    def test_all_modes_need_the_same_per_commit_denominators(self):
        review.check_rows(self.rows, set())
        for mode in review.MODES:
            for index, value in ((0, 0), (1, 9999), (2, True), (3, -1)):
                row = deepcopy(self.rows[0])
                row["scores"][mode][0][index] = value
                with self.assertRaises(ValueError):
                    review.check_rows([row], set())
            row = deepcopy(self.rows[0])
            row["scores"][mode].pop()
            with self.assertRaises(ValueError):
                review.check_rows([row], set())

    def test_outputs_cannot_inflate_rare_hits_or_change_diagnostic_totals(self):
        row = deepcopy(self.rows[0])
        row["rare"]["outputs"][0] += 1
        with self.assertRaises(ValueError):
            review.check_rows([row], set())
        row = deepcopy(self.rows[0])
        row["rare"]["outputs"] = [sum(v[0] for v in row["scores"]["outputs"]), 0, 0, 0]
        for mode in review.MODES:
            row["rare"][mode] = row["rare"]["outputs"]
        with self.assertRaises(ValueError):
            review.check_rows([row], set())
        row = deepcopy(self.rows[0])
        row["diagnostics"]["regular"]["hit"] += 1
        with self.assertRaises(ValueError):
            review.check_rows([row], set())

    def test_default_preserves_top_three_and_answers_even_when_first_hits_change(self):
        row = deepcopy(self.rows[0])
        row["commits"] = row["commits"][:2]
        row["scores"] = {m: [[5, 4, 2, 3], [4, 3, 1, 2]] for m in review.MODES}
        row["rare"] = {m: [3, 2, 0, 1] for m in review.MODES}
        row["diagnostics"] = {m: {"hit": 5, "no-listed-match": 4} for m in ("regular", "baseline")}
        row["scores"]["regular"][0][2] = 1
        review.check_rows([row], set())
        for field in ("scores", "rare"):
            for i in (1, 3):
                changed = deepcopy(row)
                values = changed[field]["regular"]
                if field == "scores":
                    values = values[0]
                    if i == 3:
                        changed["diagnostics"]["regular"] = {"hit": 4, "no-listed-match": 5}
                values[i] -= 1
                with self.assertRaisesRegex(ValueError, "Shortlist regression"):
                    review.check_rows([changed], set())

    def test_diagnostics_cannot_disclose_paths_or_mask_a_default_filter_change(self):
        row = deepcopy(self.rows[0])
        row["diagnostics"]["regular"]["src/hidden.ts"] = 0
        with self.assertRaisesRegex(ValueError, "Inconsistent diagnostics"):
            review.check_rows([row], set())
        row = deepcopy(self.rows[0])
        row["diagnostics"]["regular"]["filtered-focus"] = 100
        with self.assertRaisesRegex(ValueError, "Default inventory changed"):
            review.check_rows([row], set())

    def test_replays_require_unchanged_scores_and_rare_totals_in_commit_order(self):
        review.check_replay(self.rows, self.old)
        for key in ("scores", "rare"):
            for mode in ("baseline", "repowise"):
                changed = deepcopy(self.rows)
                changed[0][key][mode] = []
                with self.assertRaises(ValueError):
                    review.check_replay(changed, self.old)
        changed = deepcopy(self.rows)
        changed[0]["diagnostics"]["baseline"]["filtered-focus"] = 123
        with self.assertRaisesRegex(ValueError, "diagnostics differ"):
            review.check_replay(changed, self.old)
        self.rows[0]["commits"].reverse()
        with self.assertRaises(ValueError):
            review.check_replay(self.rows, self.old)

    def test_older_reserves_aliases_and_test_commits_are_ineligible(self):
        for name in ("review-git19.json", "confirm-git19.json", "confirm-git18.json"):
            pin = review.review19.source(name)[-1]
            for key, value in (("project", "unseen/project"), ("train", "a" * 40)):
                with self.assertRaises(ValueError):
                    review.exclusions([{**pin, key: value}])
        seen = review.exclusions([])
        self.assertIn(review.review19.read("recovered-19.jsonl")[0]["commits"][0], seen)
        with self.assertRaises(ValueError):
            review.check_rows(self.rows, seen)

    def test_preserves_paired_estimator_and_adds_outputs_as_an_independent_mode(self):
        before = review.review17.describe(self.old)
        after = review.describe(self.rows)
        self.assertEqual(after["modes"]["regular"], before["modes"]["regular"])
        self.assertEqual(after["modes"]["outputs"], before["modes"]["regular"])
        intervals = review.intervals(self.rows, 100)
        self.assertEqual(intervals["regular"], review.review17.intervals(self.old, 100)["regular"])
        self.assertEqual(intervals["outputs"], intervals["regular"])
        self.assertEqual(review.first_interval(self.rows, 100), [0, 0])
        self.assertEqual(review.rare_summary(self.rows)["modes"]["outputs"],
                         review.review17.rare_summary(self.old, False)["modes"]["regular"])

    def test_reserve_selection_and_cross_group_isolation(self):
        # Deliberately disjoint evaluation IDs. Change only the manifest or
        # records to demonstrate that substitution order and overlaps matter.
        fresh = deepcopy(self.rows) + deepcopy(self.rows)
        pins = []
        for i, row in enumerate(fresh):
            row.update(project=f"fixture/project-{i:02}", train=f"{i*1000+800:040x}", tip=f"{i*1000+900:040x}",
                       commits=[f"{i*1000+j:040x}" for j in range(len(row["commits"]))])
            pins.append({k: row[k] for k in ("project", "group", "train", "tip")})
        pins.append(pins[0])
        pins[0] = dict(pins[0], project="fixture/unavailable", train="a"*40, tip="b"*40)
        legacy = {"RECOVERED": self.old, "MASS": self.old}
        files = {"replay-no110.jsonl": self.rows, "replay-mass110.jsonl": self.rows,
                 "group-p-results.jsonl": fresh[:12], "group-q-results.jsonl": fresh[12:]}
        with patch.object(review, "manifest", return_value=pins), \
                patch.object(review.review19, "datasets", return_value=(legacy, {})), \
                patch.object(review, "read", side_effect=files.__getitem__):
            groups, replacements = review.datasets()
            self.assertEqual(len(groups["PQ"]), 24)
            self.assertEqual(replacements, {"fixture/unavailable": "fixture/project-00"})
            pins.insert(24, dict(pins[24], project="fixture/first-reserve", train="e"*40, tip="f"*40))
            with self.assertRaisesRegex(ValueError, "next eligible reserve"):
                review.datasets()
            pins.pop(24)
            fresh[12]["commits"][0] = fresh[0]["commits"][0]
            with self.assertRaisesRegex(ValueError, "Repeated test commit"):
                review.datasets()

    def test_only_complete_individual_cohorts_can_pass(self):
        intervals = {m: {k: [1, 2] for k in review.METRICS} for m in review.MODES[:-1]}
        with patch.object(review, "intervals", return_value=intervals), \
                patch.object(review, "first_interval", return_value=[0, 0]):
            for sample in ("P", "Q"):
                self.assertTrue(review.analyze(self.rows, sample)["superior_on_cohort"])
            for sample, rows in (("NO", self.rows * 2), ("MASS", self.rows),
                                 ("PQ", self.rows * 2), ("P", self.rows[:11])):
                data = review.analyze(rows, sample)
                self.assertFalse(data["superior_on_cohort"])
                self.assertFalse(data["gate"]["passed"])
            for lower, parity in ((0, True), (-2, True), (-2.01, False)):
                intervals["regular"]["top1_query"][0] = lower
                data = review.analyze(self.rows, "P")
                self.assertEqual(data["gate"]["passed"], parity)
                self.assertFalse(data["superior_on_cohort"])


if __name__ == "__main__":
    unittest.main()
