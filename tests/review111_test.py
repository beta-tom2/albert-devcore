"""Offline regression tests for the 1.11 Git comparison."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import review111 as review


def example():
    return dict(project="fixture/lib", group="single", window=200,
                train="a"*40, tip="b"*40, commits=["c"*40, "d"*40, "e"*40],
                scores={m: [[2, 2, 0, 1], [5, 4, 2, 3], [6, 5, 1, 2]] for m in review.MODES},
                rare={m: [3, 2, 1, 1] for m in review.MODES},
                diagnostics={m: {"hit": 6, "no-listed-match": 5, "empty-no-repeat": 2} for m in ("regular", "baseline")})


class HistoryReview(unittest.TestCase):
    def setUp(self):
        self.old = review.read("group-p-results.jsonl")
        self.rows = deepcopy(self.old)
        for row in self.rows:
            for field in ("scores", "rare", "diagnostics"):
                row[field] = {k: v for k, v in row[field].items() if k in review.MODES}
                row[field]["baseline"] = deepcopy(row[field]["regular"])

    def test_denominators_are_locked_and_counts_are_integers(self):
        review.check_rows(self.rows, set())
        for mode in review.MODES:
            for i, bad in enumerate((3, -1, True, 3)):
                row = example()
                row["scores"][mode][0][i] = bad
                with self.assertRaises(ValueError):
                    review.check_rows([row], set())
            row = example()
            row["scores"][mode].pop()
            with self.assertRaises(ValueError):
                review.check_rows([row], set())
        for field in ("scores", "rare"):
            row = example()
            row[field]["outputs"] = row[field]["regular"]
            with self.assertRaises(ValueError):
                review.check_rows([row], set())

    def test_append_only_preserves_answers_and_all_hits_per_commit(self):
        row = example()
        review.check_rows([row], set())
        for index in (1, 2, 3):
            changed = deepcopy(row)
            target = changed["scores"]["regular"]
            # Equal overall counts cannot conceal the loss in one commit.
            target[1][index] -= 1
            target[2][index] += 1
            with self.assertRaises(ValueError):
                review.check_rows([changed], set())

    def test_existing_answers_cannot_gain_first_hits_from_an_append(self):
        row = example()
        row["scores"]["regular"][0][2] += 1
        with self.assertRaisesRegex(ValueError, "First hits"):
            review.check_rows([row], set())
        # An additional correct first answer also has to be a new top-three hit.
        row = example()
        row["scores"]["regular"][1] = [5, 5, 3, 3]
        with self.assertRaisesRegex(ValueError, "First hits"):
            review.check_rows([row], set())
        # A later position can still gain a hit for an already answered query.
        row = example()
        row["scores"]["regular"][0][3] += 1
        row["diagnostics"]["regular"]["hit"] += 1
        row["diagnostics"]["regular"]["no-listed-match"] -= 1
        review.check_rows([row], set())

    def test_rare_and_ordinary_cannot_mask_first_hit_reordering(self):
        for delta in (-1, 1):
            row = example()
            for mode in review.MODES:
                row["rare"][mode] = [3, 2, 1, 2]
            row["rare"]["regular"][2] += delta
            with self.assertRaisesRegex(ValueError, "First hits"):
                review.check_rows([row], set())

    def test_rare_and_non_rare_subsets_cannot_conceal_losses(self):
        for index in (1, 3):
            row = example()
            for mode in review.MODES:
                row["rare"][mode] = [3, 2, 0, 1]
            row["rare"]["regular"][index] -= 1
            with self.assertRaisesRegex(ValueError, "Shortlist regression"):
                review.check_rows([row], set())
            row["rare"]["regular"][index] += 2
            with self.assertRaisesRegex(ValueError, "Shortlist regression"):
                review.check_rows([row], set())

    def test_rare_and_complement_must_both_be_feasible(self):
        row = example()
        row["rare"]["regular"][0] += 1
        with self.assertRaises(ValueError):
            review.check_rows([row], set())
        row["rare"] = {m: [12, 1, 1, 1] for m in review.MODES}
        with self.assertRaises(ValueError):
            review.check_rows([row], set())

    def test_no_paths_in_diagnostics_and_identical_filters_required(self):
        for key in ("src/path.ts", "filtered-focus", "filtered-targets"):
            row = example()
            d = row["diagnostics"]["regular"]
            d[key] = 1
            d["no-listed-match"] -= 1
            with self.assertRaises(ValueError):
                review.check_rows([row], set())

    def test_hidden_queries_cannot_be_counted_as_answered_even_in_both_profiles(self):
        row = example()
        for d in row["diagnostics"].values():
            d["filtered-focus"] = 2
            del d["empty-no-repeat"]
        review.check_rows([row], set())
        for d in row["diagnostics"].values():
            d["filtered-focus"] += 1
            d["no-listed-match"] -= 1
        with self.assertRaisesRegex(ValueError, "Unanswered queries"):
            review.check_rows([row], set())

    def test_replays_lock_order_rare_scores_and_diagnostics(self):
        review.check_replay(self.rows, self.old)
        for key in ("scores", "rare", "diagnostics"):
            for mode in (("baseline", "repowise") if key != "diagnostics" else ("baseline",)):
                rows = deepcopy(self.rows)
                rows[0][key][mode] = []
                with self.assertRaises(ValueError):
                    review.check_replay(rows, self.old)
        self.rows[0]["commits"].reverse()
        with self.assertRaises(ValueError):
            review.check_replay(self.rows, self.old)

    def test_reject_older_reserves_revision_aliases_and_test_commits(self):
        for name in ("review-git110.json", "confirm-git19.json", "confirm-git18.json"):
            pin = review.review18.manifest(name)[-1]
            for key, value in (("project", "unseen/project"), ("train", "a" * 40)):
                with self.assertRaises(ValueError):
                    review.exclusions([{**pin, key: value}])
        seen = review.exclusions([])
        self.assertIn(self.rows[0]["commits"][0], seen)
        with self.assertRaises(ValueError):
            review.check_rows(self.rows, seen)

    def test_paired_estimates_match_110_on_identical_input(self):
        expected = review.review110.describe(self.old)["modes"]
        actual = review.describe(self.rows)["modes"]
        for mode in ("regular", "repowise"):
            self.assertEqual(actual[mode], expected[mode])
        intervals = review.intervals(self.rows, 100)
        self.assertEqual(intervals["regular"], review.review110.intervals(self.old, 100)["regular"])
        self.assertEqual(intervals["regular"], intervals["baseline"])
        self.assertEqual(review.first_interval(self.rows, 100), [0, 0])

    def test_small_interval_uses_only_two_to_five_and_nonempty_projects(self):
        row = example()
        row["scores"]["baseline"][0] = [2, 1, 0, 0]
        row["scores"]["regular"][0][2] = 1
        row["scores"]["regular"][1] = [5, 5, 3, 4]
        other = example()
        other["project"] = "fixture/large"
        other["commits"] = other["commits"][-1:]
        other["scores"] = {m: s[-1:] for m, s in other["scores"].items()}
        data = review.analyze([row, other], "RS")
        self.assertEqual(data["slices"]["2–5"]["queries"], 7)
        self.assertEqual(data["slices"]["2–5"]["repositories"], 1)
        self.assertEqual(data["small_first_vs_110"]["hit_delta"], 2)
        self.assertEqual(data["small_first_vs_110"]["ci95_pp"], [20, 50])
        self.assertEqual(data["first_vs_110"]["hit_delta"], 2)
        self.assertEqual(data["leave_one_out"][row["project"]]["delta_pp"]["top1_query"], 0)
        self.assertAlmostEqual(data["leave_one_out"][other["project"]]["delta_pp"]["top1_query"], 200 / 13)
        empty = review.analyze([other], "R", False)
        self.assertIsNone(empty["small_first_vs_110"])
        self.assertEqual(empty["leave_one_out"], {})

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
        legacy = {"PQ": self.old, "MASS": self.old}
        files = {"replay-pq111.jsonl": self.rows, "replay-mass111.jsonl": self.rows,
                 "group-r-results.jsonl": fresh[:12], "group-s-results.jsonl": fresh[12:]}
        with patch.object(review, "manifest", return_value=pins), \
                patch.object(review.review110, "datasets", return_value=(legacy, {})), \
                patch.object(review, "read", side_effect=files.__getitem__):
            groups, replacements = review.datasets()
            self.assertEqual(len(groups["RS"]), 24)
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
            for sample in ("R", "S"):
                self.assertTrue(review.analyze(self.rows, sample)["superior_on_cohort"])
            for sample, rows in (("PQ", self.rows * 2), ("MASS", self.rows),
                                 ("RS", self.rows * 2), ("R", self.rows[:11])):
                data = review.analyze(rows, sample)
                self.assertFalse(data["superior_on_cohort"])
                self.assertFalse(data["gate"]["passed"])
            for lower, parity in ((0, True), (-2, True), (-2.01, False)):
                intervals["regular"]["top1_query"][0] = lower
                data = review.analyze(self.rows, "R")
                self.assertEqual(data["gate"]["passed"], parity)
                self.assertFalse(data["superior_on_cohort"])


if __name__ == "__main__":
    unittest.main()
