"""Offline checks for 1.12 rankings, switches and independent holdouts."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import review112 as review


def example():
    row = dict(project="fixture/lib", group="single", window=200,
               train="a"*40, tip="b"*40, commits=["c"*40, "d"*40, "e"*40],
               scores={m: [[2, 2, 1, 2], [5, 5, 3, 4], [6, 5, 2, 4]] for m in review.audit.MODES},
               rare={m: [0, 0, 0, 0] for m in review.audit.MODES},
               diagnostics={m: {"hit": 10, "no-listed-match": 2, "empty-no-repeat": 1}
                            for m in ("regular", "baseline")},
               switches=[[1, 0], [0, 1], [1, 1]])
    row["scores"]["regular"][0][2] = 2
    row["scores"]["regular"][1][2] = 2
    return row


def replay(original):
    rows = deepcopy(original)
    for row in rows:
        for field in ("scores", "rare", "diagnostics"):
            row[field]["baseline"] = deepcopy(row[field]["regular"])
        row["switches"] = [[0, 0] for _ in row["commits"]]
    return rows


class RankingReview(unittest.TestCase):
    def test_switches_must_be_feasible_for_each_commit(self):
        review.check_rows([example()], set())
        for bad in (None, [], [[1, 0]], [[0, 1], [1, 0], [1, 1]]):
            with self.assertRaisesRegex(ValueError, "switches"):
                review.check_rows([dict(example(), switches=bad)], set())
        for bad in ([True, 0], [1.0, 0], [0, -1], [1], [2, 1], [1, 0, 1]):
            row = example()
            row["switches"][0] = bad
            with self.assertRaisesRegex(ValueError, "switches"):
                review.check_rows([row], set())
        # A simultaneous gain and loss needs an earlier hit below first.
        row = example()
        row["switches"][1] = [2, 3]
        with self.assertRaisesRegex(ValueError, "switches"):
            review.check_rows([row], set())

    def test_append_first_hit_requires_new_answer_and_top_three_hit(self):
        row = example()
        row["scores"]["baseline"][0] = [2, 1, 1, 1]
        row["diagnostics"]["baseline"] = {"hit": 9, "no-listed-match": 2, "empty-no-repeat": 2}
        review.check_rows([row], set())
        row["scores"]["baseline"][0][1] = 2
        row["diagnostics"]["baseline"] = {"hit": 9, "no-listed-match": 3, "empty-no-repeat": 1}
        with self.assertRaisesRegex(ValueError, "switches"):
            review.check_rows([row], set())

    def test_rare_and_ordinary_cannot_mask_regressions_or_switches(self):
        row = example()
        row["rare"] = {m: [4, 4, 0, 4] for m in review.audit.MODES}
        row["rare"]["regular"][2] = 2
        review.check_rows([row], set())
        row["switches"][2] = [0, 0]
        with self.assertRaisesRegex(ValueError, "rare counts"):
            review.check_rows([row], set())
        for mode in ("baseline", "regular"):
            changed = deepcopy(row)
            changed["rare"][mode][3] -= 1
            with self.assertRaisesRegex(ValueError, "Shortlist regression"):
                review.check_rows([changed], set())

    def test_size_slices_and_paired_intervals_use_eligible_queries_only(self):
        row = example()
        result = review.analyze([row], "VW")
        self.assertEqual(result["switches"], {"All": dict(gained=2, lost=2), "2": dict(gained=1, lost=0),
                                              "2–5": dict(gained=1, lost=1)})
        self.assertEqual(result["two_first_vs_111"]["ci95_pp"], [50, 50])
        self.assertEqual(result["small_first_vs_111"]["ci95_pp"], [-20, 50])
        self.assertEqual(result["first_vs_111"]["hit_delta"], 0)
        sizes = result["by_size"]["2"]["modes"]
        self.assertEqual(sizes["regular"]["ci95_pp"]["top1_query"], [50, 50])
        self.assertEqual(sizes["baseline"]["ci95_pp"]["top1_query"], [0, 0])
        self.assertIn("1.12 · VW holdout", review.markdown(result, True))
        row["commits"].pop(0)
        row["switches"].pop(0)
        for scores in row["scores"].values():
            scores.pop(0)
        summary = review.analyze([row], "TU", False)
        self.assertIsNone(summary["two_first_vs_111"])
        self.assertEqual(summary["switches"]["2"], dict(gained=0, lost=0))
        self.assertNotIn("gate", summary)
        self.assertIn("1.12 · TU replay", review.markdown(summary, False))

    def test_disjoint_from_111_including_reserves_and_both_cohorts(self):
        for pin in (review.final111.manifest()[-1], review.audit.manifest()[-1]):
            with self.assertRaisesRegex(ValueError, "Previously selected"):
                review.exclusions([dict(pin, train="a"*40, tip="b"*40)])
            with self.assertRaisesRegex(ValueError, "Previous revision"):
                review.exclusions([dict(pin, project="fixture/alias")])
        seen = review.exclusions([])
        for group in ("t", "u"):
            old = review.read(f"group-{group}-results.jsonl")
            with self.assertRaisesRegex(ValueError, "Repeated test commit"):
                review.check_rows(replay(old), seen)

    def test_all_replays_match_final_111_scores_and_reference(self):
        prior, _ = review.final111.datasets()
        files = {f"replay-{key.lower()}112.jsonl": replay(prior[old]) for key, old in review.REPLAYS.items()}
        with patch.object(review.final111, "datasets", return_value=(prior, {})), \
                patch.object(review, "read", side_effect=files.__getitem__):
            groups, _ = review.datasets(replays_only=True)
            self.assertEqual(sum(map(len, groups.values())), 84)
            for k, old in review.REPLAYS.items():
                self.assertEqual(groups[k][0]["scores"]["baseline"], prior[old][0]["scores"]["regular"])
            row = groups["TU"][0]
            row["scores"]["repowise"] = row["scores"]["regular"]
            with self.assertRaisesRegex(ValueError, "Reference"):
                review.datasets(replays_only=True)

    def test_only_complete_individual_fresh_cohorts_can_pass(self):
        rows = replay(review.read("group-t-results.jsonl"))
        bounds = {m: {k: [1, 2] for k in review.audit.METRICS} for m in ("baseline", "regular")}
        with patch.object(review.audit, "intervals", return_value=bounds), \
                patch.object(review.audit, "first_interval", return_value=[0, 0]):
            for sample in review.FRESH + tuple(review.REPLAYS):
                data = review.analyze(rows, sample)
                self.assertEqual(data["superior_on_cohort"], sample in ("V", "W"))
                self.assertEqual(data["gate"]["passed"], sample in ("V", "W"))
            self.assertFalse(review.analyze(rows[:11], "V")["gate"]["passed"])
            for lower, passes in ((0, True), (-2, True), (-2.01, False)):
                bounds["regular"]["top1_query"][0] = lower
                data = review.analyze(rows, "W")
                self.assertEqual(data["gate"]["passed"], passes)
                self.assertFalse(data["superior_on_cohort"])


if __name__ == "__main__":
    unittest.main()
