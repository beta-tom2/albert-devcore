"""Regression cases for order-only scoring, replays and independent 1.9 cohorts."""
import copy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import review19 as review


class HistoryReview(unittest.TestCase):
    def setUp(self):
        self.original = review.read("group-j-results.jsonl")
        self.rows = copy.deepcopy(self.original)
        for row in self.rows:
            for field in ("scores", "rare", "diagnostics"):
                row[field]["baseline"] = copy.deepcopy(row[field]["regular"])

    def test_order_may_change_first_hits_only(self):
        row = self.rows[0]
        score = next(s for s in row["scores"]["regular"] if s[3])
        score[2] = int(score[2] == 0)
        review.check_order_only(self.rows)
        for part in (score, row["rare"]["regular"]):
            for i in (0, 1, 3):
                part[i] += 1
                with self.assertRaisesRegex(ValueError, "Ranking changed"):
                    review.check_order_only(self.rows)
                part[i] -= 1
        row["diagnostics"]["regular"]["other"] = 1
        with self.assertRaisesRegex(ValueError, "Diagnostics changed"):
            review.check_order_only(self.rows)

    def test_replay_locks_held_out_order_and_both_archived_modes(self):
        review.check_replay(self.rows, self.original)
        with self.assertRaisesRegex(ValueError, "Incomplete replay"):
            review.check_replay(self.rows[1:], self.original)
        for field in ("scores", "rare"):
            for mode in ("baseline", "repowise"):
                changed = copy.deepcopy(self.rows)
                changed[0][field][mode] = []
                with self.assertRaisesRegex(ValueError, "differ"):
                    review.check_replay(changed, self.original)
        self.rows[0]["commits"].reverse()
        with self.assertRaisesRegex(ValueError, "Different replay"):
            review.check_replay(self.rows, self.original)

    def test_second_build_replays_original_baseline_and_excludes_all_first_reserves(self):
        groups, _ = review.datasets(candidate_only=True)
        first = groups["LMRC"]
        replay = copy.deepcopy(first)
        review.check_replay(replay, first, "baseline")
        replay[0]["rare"]["baseline"][2] += 1
        with self.assertRaisesRegex(ValueError, "1.8 rare differ"):
            review.check_replay(replay, first, "baseline")
        pins = review.manifest("review-git19.json")
        with patch.object(review, "manifest", side_effect=[pins, [pins[-1]]]):
            with self.assertRaisesRegex(ValueError, "Confirmation overlaps"):
                review.datasets()

    def test_previous_reserves_and_test_commits_are_excluded(self):
        reserve = review.source("confirm-git18.json")[-1]["project"]
        with self.assertRaisesRegex(ValueError, "Overlapping"):
            review.exclusions([dict(project=reserve.upper())])
        pins = review.manifest("review-git19.json")
        with self.assertRaisesRegex(ValueError, "Repeated window boundary"):
            review.exclusions(pins + [dict(pins[0], project="renamed/alias")])
        seen = review.exclusions(pins)
        for archive in ("group-a-results.jsonl", "group-k-results.jsonl", "mass-results.jsonl"):
            self.assertIn(review.read(archive)[0]["commits"][0], seen)
        with self.assertRaisesRegex(ValueError, "Repeated test commit"):
            review.review18.check_rows(self.rows, seen)

    def test_first_interval_matches_full_paired_sampler_in_both_directions(self):
        for row in self.rows:
            for score in row["scores"]["regular"]:
                score[2] = score[3] - score[2]
        swapped = [dict(scores={**r["scores"], "repowise": r["scores"]["baseline"]}) for r in self.rows]
        expected = review.review17.intervals(swapped, trials=150)["regular"]["top1_query"]
        self.assertNotEqual(expected, [0, 0])
        self.assertEqual(review.first_interval(self.rows, trials=150), expected)

    def test_supplement_verifies_the_missing_window_without_replacing_completed_rows(self):
        pins = review.manifest("confirm-git19.json")
        groups, _ = review.datasets(original_only=True)
        self.assertEqual((len(groups["N"]), len(groups["O"]), len(groups["NO"])), (12, 11, 23))
        self.assertNotIn("RECOVERED", groups)
        self.assertNotIn(review.UNAVAILABLE, {r["project"] for r in groups["NO"]})
        full, _ = review.datasets()
        recovered = [r for r in full["RECOVERED"] if r["project"] == review.UNAVAILABLE]
        self.assertEqual(len(recovered), 1)
        self.assertEqual(groups["NO"], [r for r in full["RECOVERED"] if r not in recovered])
        missing = [p for p in pins if p["project"] == review.UNAVAILABLE]
        with self.assertRaisesRegex(ValueError, "unexpected confirmation"):
            review.check_window(groups["O"][:1], missing, set())
        with self.assertRaisesRegex(ValueError, "Repeated test commit"):
            review.check_window(recovered, missing, {recovered[0]["commits"][0]})
        with self.assertRaisesRegex(ValueError, "Unexpected reserve"):
            review.confirmation({}, pins + [dict(missing[0], project="extra/reserve")], set(), False)

    def test_combined_group_and_replay_cannot_stand_in_for_two_cohorts(self):
        bounds = {m: {k: [1, 2] for k in review.review17.METRICS} for m in review.review17.MODES[:-1]}
        with patch.object(review.review17, "intervals", return_value=bounds), \
                patch.object(review, "first_interval", return_value=[0, 0]):
            self.assertTrue(review.analyze(self.rows, "N")["superior_on_cohort"])
            for sample, rows in (("JK", self.rows * 2), ("MASS", self.rows), ("LM", self.rows * 2),
                                 ("LMRC", self.rows * 2), ("NO", self.rows * 2), ("O", self.rows[:11]),
                                 ("RECOVERED", self.rows * 2), ("N", self.rows[:6])):
                data = review.analyze(rows, sample)
                self.assertFalse(data["superior_on_cohort"])
                self.assertFalse(data["gate"]["passed"])
            for lower, parity in ((0, True), (-2, True), (-2.01, False)):
                bounds["regular"]["top1_query"][0] = lower
                data = review.analyze(self.rows, "N")
                self.assertEqual(data["gate"]["passed"], parity)
                self.assertFalse(data["superior_on_cohort"])


if __name__ == "__main__":
    unittest.main()
