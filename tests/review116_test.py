"""Regression checks for the paired 1.16 audit, including historical controls."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
tests = Path(__file__).resolve().parent
sys.path[:0] = [str(tests.parent / "bench" / "compare"), str(tests)]
import review116 as review
from review115_test import example, screened


class Review(unittest.TestCase):
    def test_strata_account_for_reference_hits_on_filtered_queries(self):
        # A fixed archive exercises both signs of the open gap and both filter reasons.
        rows = review.read("group-ae-results.jsonl") + review.read("group-af-results.jsonl")
        result = review.analyze(rows, "AEAF", False)
        self.assertTrue(result["replay"])
        self.assertNotIn("gate", result)
        self.assertEqual(result["first_vs_115"]["hit_delta"], 8)
        self.assertEqual(result["triple_switches"]["All"], {"gained": 4, "lost": 0})
        expected = {
            "single": [(7664, 129, 697, -568, 2), (2819, -4, 339, -343, 5), (1234, -20, 36, -56, 0)],
            "mono": [(10206, 682, 150, 532, 6), (2396, 137, 48, 89, -1), (1540, 191, 12, 179, 1)],
        }
        for group, records in expected.items():
            for label, (size, opened, excluded, gap, change) in zip(("All", "2–5", "97+"), records, strict=True):
                part = result["strata"][group][label]
                self.assertEqual(part["queries"], size)
                self.assertEqual(part["eligibility"]["open_first_gain"], opened)
                self.assertEqual(part["reference_first_excluded"], excluded)
                self.assertEqual(part["modes"]["regular"]["hit_at_1"]-part["modes"]["repowise"]["hit_at_1"], gap)
                self.assertEqual(part["first_vs_115"]["hit_delta"], change)
                self.assertAlmostEqual(part["delta_vs_115_pp"]["top1_query"], 100 * change / size)
                self.assertEqual(len(part["leave_one_out"]), part["repositories"])
        text = review.markdown(result, False)
        self.assertIn("1.16 · AEAF replay", text)
        self.assertIn("single | 2–5 |", text)
        self.assertIn("mono | 97+ |", text)

    def test_omissions_condition_on_group_and_size_and_preserve_signed_gaps(self):
        rows = [example(0, [2, 97], gains=[1, 0]), example(1, [5], [[0, 1]]),
                example(2, [6]), dict(example(3, [97]), group="mono")]
        review.check_rows(rows, set())
        data = review.analyze(rows, "AGAH", False)
        single = data["strata"]["single"]
        self.assertEqual(single["97+"]["leave_one_out"], {})
        self.assertIsNone(data["strata"]["mono"]["2–5"])
        small = single["2–5"]
        self.assertEqual(small["top3_commit_vs_115"]["delta_pp"], 25)
        self.assertEqual(small["eligibility"]["open_first_gain"], -1)
        omissions = small["leave_one_out"]
        self.assertEqual(set(omissions), {r["project"] for r in rows[:2]})
        first, second = [omissions[r["project"]] for r in rows[:2]]
        self.assertEqual(first["queries"], 5)
        self.assertEqual(first["first_gain"], -1)
        self.assertEqual(first["open_first_gain"], -1)
        self.assertEqual(first["top3_commit_gain_pp"], 0)
        self.assertEqual(second["queries"], 2)
        self.assertEqual(second["first_gain"], 0)
        self.assertEqual(second["top3_commit_gain_pp"], 50)
        self.assertEqual(second["triple_gain"], 1)

    def test_paired_estimates_and_intervals_reproduce_the_prior_estimator(self):
        rows = [example(0, [2, 97], gains=[1, 0]), example(1, [5, 6, 12], gains=[2, 1, 0])]
        before = review.previous.analyze(rows, "AE")
        data = review.analyze(rows, "AG")
        self.assertEqual((data["trials"], data["seed"]), (10000, 130))
        for key in ("overall", "by_size", "slices", "leave_one_out", "switches", "triple_switches",
                    "eligibility", "gate", "first_vs_114", "two_first_vs_114", "three_five_first_vs_114",
                    "small_first_vs_114", "mass_first_vs_114", "top3_commit_vs_114"):
            self.assertEqual(data[key.replace("_114", "_115")], before[key])
        self.assertIn("97+ first hits vs 1.15", review.markdown(data, True))

    def test_only_complete_fresh_samples_can_pass(self):
        rows = screened()[0][:24]
        bounds = {m: {k: [1, 2] for k in review.audit.METRICS} for m in ("baseline", "regular")}
        with patch.object(review.audit, "intervals", return_value=bounds), \
                patch.object(review.audit, "first_interval", return_value=[0, 0]):
            for sample in review.SAMPLES:
                data = review.analyze(rows, sample)
                self.assertEqual(data["superior_on_cohort"], sample in ("AG", "AH"))
            self.assertFalse(review.analyze(rows[:-1], "AG")["gate"]["passed"])
            for lower, passes, superior in ((0.01, True, True), (0, True, False), (-2, True, False),
                                            (-2.01, False, False)):
                bounds["regular"]["top3_commit"][0] = lower
                data = review.analyze(rows, "AH")
                self.assertEqual(data["gate"]["passed"], passes)
                self.assertEqual(data["superior_on_cohort"], superior)

    def test_archived_revisions_owners_and_test_commits_are_excluded(self):
        _, pins = screened()
        old = review.previous.manifest()
        for pin in (old[0], old[-1]):
            with self.assertRaisesRegex(ValueError, "owner"):
                review.exclusions([dict(pins[0], project=pin["project"].split("/")[0]+"/another")])
        seen = review.exclusions(pins)
        for file in ("group-ae-results.jsonl", "group-af-results.jsonl", "mega114.jsonl", "excluded-stencil113.jsonl"):
            row = review.read(file)[0]
            self.assertTrue(set(row["commits"]).issubset(seen))
        with self.assertRaises(ValueError):
            review.exclusions([dict(pins[0], train=old[0]["train"])])
        with self.assertRaises(ValueError):
            review.exclusions([dict(pins[0], tip=next(iter(seen)))])

    def test_reserves_stay_in_order_across_samples_and_no_triple_loss_is_allowed(self):
        rows, pins = screened()
        files = {"group-ag-results.jsonl": rows[1:24]+[rows[48]],
                 "group-ah-results.jsonl": rows[25:48]+[rows[49]]}
        with patch.object(review, "read", side_effect=files.__getitem__):
            groups = {}
            replacements = review.holdout(groups, pins, set())
            self.assertEqual(len(groups["AGAH"]), 48)
            self.assertEqual(replacements, {"owner0/project":"owner48/project", "owner24/project":"owner49/project"})
            rows[1]["triple_switches"][0] = [1, 1]
            with self.assertRaisesRegex(ValueError, "top-three"):
                review.holdout({}, pins, set())
            rows[1]["triple_switches"][0] = [0, 0]
            files["group-ag-results.jsonl"][-1] = rows[49]
            with self.assertRaisesRegex(ValueError, "reserve"):
                review.holdout({}, pins, set())

    def test_window_boundaries_may_match_own_tip_but_no_other_project(self):
        rows, pins = screened()
        files = {"group-ag-results.jsonl": rows[:24], "group-ah-results.jsonl": rows[24:48]}
        with patch.object(review, "read", side_effect=files.__getitem__):
            rows[0]["commits"][-1] = rows[0]["tip"]
            review.holdout({}, pins, set())
            for boundary in (rows[0]["train"], rows[24]["tip"], pins[-1]["train"]):
                rows[0]["commits"][-1] = boundary
                with self.assertRaisesRegex(ValueError, "boundary"):
                    review.holdout({}, pins, set())

    def test_all_288_replays_match_references_and_eligibility(self):
        prior, _ = review.previous.datasets()
        files = {f"replay-{key.lower()}116.jsonl": deepcopy(prior[key]) for key in review.REPLAYS}
        for rows in files.values():
            for row in rows:
                for field in ("scores", "rare", "diagnostics"):
                    row[field]["baseline"] = deepcopy(row[field]["regular"])
                for field in ("switches", "triple_switches"):
                    row[field] = [[0, 0] for _ in row["commits"]]
        with patch.object(review.previous, "datasets", return_value=(prior, {})), \
                patch.object(review, "read", side_effect=files.__getitem__):
            groups, _ = review.datasets(replays_only=True)
            self.assertEqual(sum(map(len, groups.values())), 288)
            row = groups["AEAF"][0]
            for key, mode in (("scores", "baseline"), ("rare", "repowise"), ("diagnostics", "baseline")):
                with patch.dict(row[key], {mode: []}), self.assertRaisesRegex(ValueError, "1.15|Reference"):
                    review.datasets(replays_only=True)
            with patch.dict(row, eligibility=[]), self.assertRaisesRegex(ValueError, "eligibility"):
                review.datasets(replays_only=True)


if __name__ == "__main__":
    unittest.main()
