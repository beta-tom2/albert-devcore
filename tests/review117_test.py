"""Regression checks for the paired 1.17 audit, including historical controls."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
tests = Path(__file__).resolve().parent
sys.path[:0] = [str(tests.parent / "bench" / "compare"), str(tests)]
import review117 as review
from review115_test import example, screened


class Review(unittest.TestCase):
    def test_ceiling_keeps_every_query_and_does_not_change_measured_scores(self):
        row = example(0, [2, 4])
        row["eligibility"] = [[1, 1, 1, 0], [1, 0, 0, 0]]
        for mode in ("regular", "baseline"):
            row["scores"][mode] = [[2, 0, 0, 0], [4, 2, 1, 2]]
        before = deepcopy(row)
        limit = review.privacy_ceiling([row])
        self.assertEqual(row, before)
        self.assertEqual((limit["answered"], limit["hit_at_1"], limit["hit_at_3"]), (4, 3, 3))
        self.assertEqual(limit["rates_pct"]["top3_commit"], 37.5)
        self.assertEqual(limit["rates_pct"]["top3_query"], 50)
        self.assertLessEqual(limit["ci95_pp"]["answered_query"][0], 0)

    def test_same_query_trace_matches_both_releases_and_rejects_mislabelled_hits(self):
        earlier = review.read("group-ag-results.jsonl") + review.read("group-ah-results.jsonl")
        replay = review.read("replay-agah117.jsonl")
        trace = review.read("trace-agah117.jsonl")
        result = review.check_trace(earlier, replay, trace)
        self.assertEqual(result["2"], dict(lost=13, recovered=13))
        self.assertEqual(result["3–5"], dict(lost=16, recovered=13))
        with self.assertRaisesRegex(ValueError, "trace"):
            review.check_trace(earlier, replay, trace[:-1] + [trace[0]])
        counts = next(item["patterns"]["2"] for item in trace if "101" in item["patterns"].get("2", {}))
        counts["101"] -= 1
        counts["100"] = counts.get("100", 0) + 1
        with self.assertRaisesRegex(ValueError, "trace"):
            review.check_trace(earlier, replay, trace)

    def test_earlier_holdout_splits_open_misses_without_counting_excluded_answers(self):
        rows = review.read("group-ag-results.jsonl") + review.read("group-ah-results.jsonl")
        result = review.analyze(rows, "AGAH", False)
        self.assertTrue(result["replay"])
        self.assertNotIn("gate", result)
        self.assertNotIn("stable_on_cohort", result)
        self.assertEqual(result["first_vs_116"]["hit_delta"], 7)
        self.assertEqual(result["triple_switches"]["All"], {"gained": 30, "lost": 0})
        single = result["strata"]["single"]
        self.assertIsNone(single["97+"])
        small = single["2–5"]
        self.assertEqual(small["queries"], 2905)
        self.assertEqual(small["eligibility"]["open_queries"], 2606)
        self.assertEqual(small["eligibility"]["open_first_gain"], -65)
        self.assertEqual(small["reference_first_excluded"], 147)
        self.assertEqual(small["first_vs_116"]["hit_delta"], -16)
        self.assertEqual(small["open_top3"]["regular"], dict(hit=1722, answered_miss=882, unanswered=2))
        mono = result["strata"]["mono"]["2–5"]
        self.assertEqual(mono["open_top3"]["baseline"], dict(hit=1483, answered_miss=1050, unanswered=10))
        self.assertEqual(mono["open_top3"]["regular"], dict(hit=1483, answered_miss=1051, unanswered=9))
        # Recompute every omission from individual commits for the first group of interest.
        for omitted, entry in small["leave_one_out"].items():
            remaining = [row for row in rows if row["group"] == "single" and row["project"] != omitted]
            subset = review.audit.split_sizes(remaining)["2–5"]
            scores = review.audit.describe(subset)["modes"]
            for key in review.audit.METRICS:
                current = scores["regular"]["rates_pct"][key]
                self.assertAlmostEqual(entry["delta_vs_116_pp"][key], current - scores["baseline"]["rates_pct"][key])
                self.assertAlmostEqual(entry["delta_pp"][key], current - scores["repowise"]["rates_pct"][key])
        text = review.markdown(result, False)
        self.assertIn("1.17 · AGAH replay", text)
        self.assertIn("single | 2–5 |", text)
        self.assertIn("1722 | 882 | 2", text)

    def test_no_open_query_when_only_one_focus_passes_even_if_it_received_an_answer(self):
        row = example(0, [2])
        row["eligibility"] = [[1, 1, 1, 0]]
        for mode in ("regular", "baseline"):
            row["scores"][mode] = [[2, 1, 0, 0]]
            row["diagnostics"][mode] = {"filtered-focus": 1, "filtered-targets": 1}
        review.check_rows([row], set())
        part = review.analyze([row], "AI", False)["strata"]["single"]["2–5"]
        self.assertEqual(part["eligibility"]["open_queries"], 0)
        self.assertEqual(part["open_top3"]["regular"], dict(hit=0, answered_miss=0, unanswered=0))
        self.assertEqual(part["modes"]["regular"]["answered"], 1)

    def test_replacements_allow_top_three_losses_without_rewriting_old_rules(self):
        row = example(0, [3, 3])
        row["scores"]["baseline"][0][3] = 2
        row["scores"]["regular"][1][3] = 2
        for mode in ("regular", "baseline"):
            row["diagnostics"][mode] = {"hit": 5, "no-listed-match": 1}
        row["triple_switches"] = [[1, 0], [0, 1]]
        review.check_rows([row], set())
        with self.assertRaises(ValueError):
            review.previous.check_rows([row], set())
        result = review.analyze([row], "AI")
        self.assertEqual(result["triple_switches"]["All"], {"gained": 1, "lost": 1})
        diff = result["top3_commit_vs_116"]["2–5"]
        self.assertEqual(diff["delta_pp"], 0)
        self.assertAlmostEqual(diff["ci95_pp"][0], -100/3)
        self.assertAlmostEqual(diff["ci95_pp"][1], 100/3)
        for invalid in ([], [0, 0], [2, 1], [True, 0], [0, -1], [1, 0, 0]):
            with patch.dict(row, triple_switches=[invalid, [0, 1]]), self.assertRaises(ValueError):
                review.check_rows([row], set())

    def test_first_and_top_three_switches_must_be_jointly_possible(self):
        row = example(0, [4])
        for mode in ("baseline", "regular"):
            row["scores"][mode] = [[4, 4, 2, 2]]
            row["diagnostics"][mode] = {"hit": 2, "no-listed-match": 2}
        row["triple_switches"] = [[1, 1]]
        # All top-three hits are first hits, so a change in one implies the other.
        with self.assertRaisesRegex(ValueError, "joint"):
            review.check_rows([row], set())
        row["switches"] = [[1, 1]]
        review.check_rows([row], set())
        row["rare"]["baseline"] = [2, 2, 2, 2]
        row["rare"]["regular"] = [2, 2, 0, 0]
        row["rare"]["repowise"] = [2, 2, 1, 2]
        with self.assertRaisesRegex(ValueError, "rare"):
            review.check_rows([row], set())
        row["switches"] = row["triple_switches"] = [[2, 2]]
        review.check_rows([row], set())

    def test_preserving_answers_limits_the_number_of_new_hits(self):
        row = example(0, [4])
        for mode in ("baseline", "regular"):
            row["scores"][mode] = [[4, 2, 1, 2]]
            row["diagnostics"][mode] = {"hit": 2, "empty-no-repeat": 2}
        row["triple_switches"] = [[1, 1]]
        with self.assertRaisesRegex(ValueError, "top-three"):
            review.check_rows([row], set())
        row["triple_switches"] = [[0, 0]]
        row["scores"]["regular"][0] = [4, 1, 1, 1]
        with self.assertRaisesRegex(ValueError, "answers"):
            review.check_rows([row], set())

    def test_displaced_hits_are_counted_once_and_the_replay_view_is_isolated(self):
        row = example(0, [4])
        row["scores"]["regular"][0][3] = 3
        row["diagnostics"]["regular"] = {"hit": 3, "recurring-outside-top3": 1}
        row["triple_switches"] = [[0, 1]]
        snapshot = deepcopy(row)
        review.check_rows([row], set())
        reference = review.as_baseline(row)
        self.assertEqual(reference["diagnostics"]["regular"], {"hit": 3, "no-listed-match": 1})
        self.assertEqual(row, snapshot)
        self.assertEqual(reference["scores"], snapshot["scores"])
        with patch.dict(row["diagnostics"]["regular"], {"hit": 3, "no-listed-match": 1}, clear=True), \
                self.assertRaisesRegex(ValueError, "displaced"):
            review.as_baseline(row)
        row["rare"]["regular"][1] = 1
        with self.assertRaisesRegex(ValueError, "answer"):
            review.as_baseline(row)
        row["scores"]["regular"][0][1] = 3
        with self.assertRaisesRegex(ValueError, "answer"):
            review.as_baseline(row)

    def test_strict_decision_requires_both_cohorts_and_positive_gaps_after_all_omissions(self):
        rows, _ = screened()
        a, b = review.FRESH[:2]
        cohorts = {a: rows[:24], b: rows[24:48]}
        for row in rows:
            row["scores"]["repowise"] = [[v[0], 0, 0, 0] for v in row["scores"]["regular"]]
        bounds = {m: {k: [1, 2] for k in review.audit.METRICS} for m in ("baseline", "regular")}
        with patch.object(review.audit, "intervals", return_value=bounds), \
                patch.object(review.audit, "first_interval", return_value=[0, 0]):
            self.assertTrue(review.decision(cohorts)["stable"])
            # Positive lower bounds, but no lead once the only contributor is dropped.
            for row in cohorts[b][1:]:
                row["scores"]["repowise"] = deepcopy(row["scores"]["regular"])
            result = review.decision(cohorts)
            self.assertTrue(result["cohorts"][b]["superior_on_cohort"])
            self.assertFalse(result["cohorts"][b]["stable_on_cohort"])
            self.assertFalse(result["stable"])
            self.assertFalse(review.analyze(rows[:48], "AIAJ")["stable_on_cohort"])
            # An exact zero confidence bound must fail even with a robust point estimate.
            bounds["regular"]["top3_commit"][0] = 0
            self.assertFalse(review.analyze(cohorts[a], a)["stable_on_cohort"])

    def test_omissions_condition_on_group_and_size_and_preserve_signed_gaps(self):
        rows = [example(0, [2, 97], gains=[1, 0]), example(1, [5], [[0, 1]]),
                example(2, [6]), dict(example(3, [97]), group="mono")]
        review.check_rows(rows, set())
        data = review.analyze(rows, "AIAJ", False)
        single = data["strata"]["single"]
        self.assertEqual(single["97+"]["leave_one_out"], {})
        self.assertIsNone(data["strata"]["mono"]["2–5"])
        small = single["2–5"]
        self.assertEqual(small["top3_commit_vs_116"]["delta_pp"], 25)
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
        before = review.previous.analyze(rows, "AG")
        data = review.analyze(rows, "AI")
        self.assertEqual((data["trials"], data["seed"]), (10000, 130))
        for key in ("overall", "by_size", "slices", "leave_one_out", "switches", "triple_switches",
                    "eligibility", "gate", "first_vs_115", "two_first_vs_115", "three_five_first_vs_115",
                    "small_first_vs_115", "mass_first_vs_115", "top3_commit_vs_115"):
            self.assertEqual(data[key.replace("_115", "_116")], before[key])
        self.assertIn("97+ first hits vs 1.16", review.markdown(data, True))

    def test_only_complete_fresh_samples_can_pass(self):
        rows = screened()[0][:24]
        bounds = {m: {k: [1, 2] for k in review.audit.METRICS} for m in ("baseline", "regular")}
        with patch.object(review.audit, "intervals", return_value=bounds), \
                patch.object(review.audit, "first_interval", return_value=[0, 0]):
            for sample in review.SAMPLES:
                data = review.analyze(rows, sample)
                self.assertEqual(data["superior_on_cohort"], sample in ("AI", "AJ"))
            self.assertFalse(review.analyze(rows[:-1], "AI")["gate"]["passed"])
            for lower, passes, superior in ((0.01, True, True), (0, True, False), (-2, True, False),
                                            (-2.01, False, False)):
                bounds["regular"]["top3_commit"][0] = lower
                data = review.analyze(rows, "AJ")
                self.assertEqual(data["gate"]["passed"], passes)
                self.assertEqual(data["superior_on_cohort"], superior)

    def test_archived_revisions_owners_and_test_commits_are_excluded(self):
        _, pins = screened()
        old = review.previous.manifest()
        for pin in (old[0], old[-1]):
            with self.assertRaisesRegex(ValueError, "owner"):
                review.exclusions([dict(pins[0], project=pin["project"].split("/")[0]+"/another")])
        seen = review.exclusions(pins)
        for file in ("group-ag-results.jsonl", "group-ah-results.jsonl", "group-ae-results.jsonl", "group-af-results.jsonl", "mega114.jsonl", "excluded-stencil113.jsonl"):
            row = review.read(file)[0]
            self.assertTrue(set(row["commits"]).issubset(seen))
        with self.assertRaises(ValueError):
            review.exclusions([dict(pins[0], train=old[0]["train"])])
        with self.assertRaises(ValueError):
            review.exclusions([dict(pins[0], tip=next(iter(seen)))])

    def test_reserves_stay_in_order_across_samples_and_impossible_switches_are_rejected(self):
        rows, pins = screened()
        files = {"group-ai-results.jsonl": rows[1:24]+[rows[48]],
                 "group-aj-results.jsonl": rows[25:48]+[rows[49]]}
        with patch.object(review, "read", side_effect=files.__getitem__):
            groups = {}
            replacements = review.holdout(groups, pins, set())
            self.assertEqual(len(groups["AIAJ"]), 48)
            self.assertEqual(replacements, {"owner0/project":"owner48/project", "owner24/project":"owner49/project"})
            rows[1]["triple_switches"][0] = [1, 1]
            with self.assertRaisesRegex(ValueError, "top-three"):
                review.holdout({}, pins, set())
            rows[1]["triple_switches"][0] = [0, 0]
            files["group-ai-results.jsonl"][-1] = rows[49]
            with self.assertRaisesRegex(ValueError, "reserve"):
                review.holdout({}, pins, set())

    def test_window_boundaries_may_match_own_tip_but_no_other_project(self):
        rows, pins = screened()
        files = {"group-ai-results.jsonl": rows[:24], "group-aj-results.jsonl": rows[24:48]}
        with patch.object(review, "read", side_effect=files.__getitem__):
            rows[0]["commits"][-1] = rows[0]["tip"]
            review.holdout({}, pins, set())
            for boundary in (rows[0]["train"], rows[24]["tip"], pins[-1]["train"]):
                rows[0]["commits"][-1] = boundary
                with self.assertRaisesRegex(ValueError, "boundary"):
                    review.holdout({}, pins, set())

    def test_all_336_replays_match_references_and_eligibility(self):
        prior, _ = review.previous.datasets()
        files = {f"replay-{key.lower()}117.jsonl": deepcopy(prior[key]) for key in review.REPLAYS}
        for rows in files.values():
            for row in rows:
                for field in ("scores", "rare", "diagnostics"):
                    row[field]["baseline"] = deepcopy(row[field]["regular"])
                for field in ("switches", "triple_switches"):
                    row[field] = [[0, 0] for _ in row["commits"]]
        with patch.object(review.previous, "datasets", return_value=(prior, {})), \
                patch.object(review, "read", side_effect=files.__getitem__):
            groups, _ = review.datasets(replays_only=True)
            self.assertEqual(sum(map(len, groups.values())), 336)
            row = groups["AGAH"][0]
            for key, mode in (("scores", "baseline"), ("rare", "repowise"), ("diagnostics", "baseline")):
                with patch.dict(row[key], {mode: []}), self.assertRaisesRegex(ValueError, "1.16|Reference"):
                    review.datasets(replays_only=True)
            with patch.dict(row, eligibility=[]), self.assertRaisesRegex(ValueError, "eligibility"):
                review.datasets(replays_only=True)


if __name__ == "__main__":
    unittest.main()
