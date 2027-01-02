"""Offline regression checks for 1.15 first hits, top-three membership and replication."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import review115 as review


def example(i, sizes, switches=None, gains=None):
    switches = switches or [[0, 0] for _ in sizes]
    gains = gains or [0] * len(sizes)
    scores = {m: [[n, n, 1, n] for n in sizes] for m in review.audit.MODES}
    for score, (gained, lost) in zip(scores["regular"], switches, strict=True):
        score[2] += gained - lost
    for score, gain in zip(scores["baseline"], gains, strict=True):
        score[3] -= gain
    return dict(project=f"owner{i}/project", group="single", window=200,
                train=f"{100*i+98:040x}", tip=f"{100*i+99:040x}",
                commits=[f"{100*i+j:040x}" for j in range(len(sizes))],
                scores=scores, rare={m: [0]*4 for m in scores},
                diagnostics={"regular": {"hit": sum(sizes)},
                             "baseline": {"hit": sum(sizes)-sum(gains), "no-listed-match": sum(gains)}},
                switches=switches, triple_switches=[[g, 0] for g in gains],
                eligibility=[[0, 0, 0, 0] for _ in sizes])


def screened():
    rows, pins = [], []
    for i, group in enumerate((["single"]*12 + ["mono"]*12)*2 + ["single"]*2 + ["mono"]*2):
        row = dict(example(i, [3]*12+[97]), group=group)
        rows.append(row)
        pin = {k: row[k] for k in ("project", "group", "train", "tip", "window")}
        pins.append(dict(pin, events=13, queries=133, large=1, mass_queries=97))
    return rows, pins


class Review(unittest.TestCase):
    def test_equal_commit_weights_with_offsetting_first_choices(self):
        rows = [example(0, [2, 5], [[0, 1], [1, 0]], [1, 0]), example(1, [6, 100], gains=[0, 1])]
        review.check_rows(rows, set())
        result = review.analyze(rows, "AEAF")
        self.assertEqual(result["first_vs_114"]["hit_delta"], 0)
        self.assertEqual(result["two_first_vs_114"]["hit_delta"], -1)
        self.assertEqual(result["three_five_first_vs_114"]["hit_delta"], 1)
        self.assertEqual(result["switches"]["2–5"], {"gained": 1, "lost": 1})
        self.assertEqual(result["triple_switches"]["All"], {"gained": 2, "lost": 0})
        self.assertEqual(result["triple_switches"]["2–5"], {"gained": 1, "lost": 0})
        self.assertEqual(result["triple_project_changes"]["3–5"], {"gained": 0, "lost": 0, "tied": 1})
        self.assertEqual(result["top3_commit_vs_114"]["All"]["delta_pp"], 12.75)
        self.assertEqual(result["top3_commit_vs_114"]["2–5"]["delta_pp"], 25)
        self.assertEqual(result["top3_commit_vs_114"]["97+"]["ci95_pp"], [1, 1])
        self.assertEqual(result["top3_commit_vs_114"]["3–5"]["ci95_pp"], [0, 0])
        self.assertEqual(result["top3_commit_vs_114"]["All"]["ci95_pp"], [0, 37.5])
        self.assertIn("1.15 · AEAF holdout", review.markdown(result, False))
        self.assertIn("+12.75", review.markdown(result, False))

    def test_invalid_or_offsetting_triple_losses_rejected_even_when_net_is_correct(self):
        row = example(0, [3], gains=[1])
        review.check_rows([row], set())
        for value in (None, [], [[0, 0]], [[2, 1]], [[True, 0]], [[1, False]], [[1]], [[1, 0], [1, 0]]):
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, "top-three"):
                review.check_rows([dict(row, triple_switches=value)], set())
        with self.assertRaisesRegex(ValueError, "first-hit"):
            review.check_rows([dict(row, switches=[[0, 1]])], set())
        with self.assertRaisesRegex(ValueError, "excluded paths"):
            review.check_rows([dict(row, eligibility=[[1, 0, 0, 0]])], set())

    def test_omissions_condition_on_eligible_projects_and_undefined_slices_stay_empty(self):
        rows = [example(0, [2, 97], gains=[1, 0]), example(1, [2], [[1, 0]]), example(2, [6])]
        result = review.analyze(rows, "MEGA", False)
        self.assertTrue(result["replay"])
        self.assertIsNone(result["top3_commit_vs_114"]["3–5"])
        self.assertIsNone(result["three_five_first_vs_114"])
        self.assertNotIn("ci95_pp", result["top3_commit_vs_114"]["All"])
        self.assertEqual(result["mass_leave_one_out"], {})
        self.assertEqual(result["two_leave_one_out"], result["small_leave_one_out"])
        loo = result["small_leave_one_out"]
        self.assertEqual(set(loo), {row["project"] for row in rows[:2]})
        self.assertEqual(loo[rows[1]["project"]]["top3_commit_gain_pp"], 50)
        self.assertEqual(loo[rows[1]["project"]]["triple_gain"], 1)
        self.assertEqual(loo[rows[0]["project"]]["first_gain"], 1)
        self.assertIn("MEGA replay", review.markdown(result, True))

    def test_commit_change_intervals_match_reference_bootstrap_and_omit_the_correct_project(self):
        rows = [example(0, [2, 97], gains=[1, 0]), example(1, [5, 6, 12], gains=[2, 1, 0])]
        review.check_rows(rows, set())
        result = review.analyze(rows, "AE")
        # Score the same observations against 1.14 through the earlier, independent implementation.
        old = [dict(r, scores=dict(r["scores"], repowise=r["scores"]["baseline"])) for r in rows]
        expected = review.audit.intervals(old)["regular"]["top3_commit"]
        self.assertEqual(result["top3_commit_vs_114"]["All"]["ci95_pp"], expected)
        self.assertEqual(result["leave_one_out"][rows[1]["project"]]["top3_commit_gain_pp"], 25)
        self.assertIn("Reference on open", review.markdown(result, False))

    def test_only_two_complete_fresh_samples_can_pass_both_thresholds(self):
        rows = screened()[0][:24]
        bounds = {m: {k: [1, 2] for k in review.audit.METRICS} for m in ("baseline", "regular")}
        with patch.object(review.audit, "intervals", return_value=bounds), \
                patch.object(review.audit, "first_interval", return_value=[0, 0]):
            for sample in review.SAMPLES:
                data = review.analyze(rows, sample)
                self.assertEqual(data["superior_on_cohort"], sample in ("AE", "AF"))
            self.assertFalse(review.analyze(rows[:-1], "AE")["gate"]["passed"])
            for lower, passes, superior in ((0.01, True, True), (0, True, False), (-2, True, False),
                                            (-2.01, False, False)):
                bounds["regular"]["top3_commit"][0] = lower
                data = review.analyze(rows, "AF")
                self.assertEqual(data["gate"]["passed"], passes)
                self.assertEqual(data["superior_on_cohort"], superior)

    def test_all_prior_projects_reserves_and_stress_histories_are_excluded(self):
        seen = review.exclusions(review.manifest())
        for file in ("group-ac-results.jsonl", "group-ad-results.jsonl", "mega114.jsonl",
                     "excluded-stencil113.jsonl"):
            old = review.read(file)[0]
            self.assertTrue(set(old["commits"]).issubset(seen))
        for pin in (old, review.previous.manifest()[-1]):
            with self.assertRaisesRegex(ValueError, "owner"):
                review.exclusions([dict(pin, project=pin["project"].split("/")[0]+"/another",
                                        train="a"*40, tip="b"*40)])
        with self.assertRaises(ValueError):
            review.exclusions([dict(review.manifest()[0], train=old["commits"][0])])

    def test_only_next_same_stratum_reserve_is_valid(self):
        rows, pins = screened()
        files = {"group-ae-results.jsonl": rows[1:24]+[rows[48]],
                 "group-af-results.jsonl": rows[25:48]+[rows[49]]}
        with patch.object(review, "read", side_effect=files.__getitem__):
            groups = {}
            replacements = review.holdout(groups, pins, set())
            self.assertEqual(len(groups["AEAF"]), 48)
            self.assertEqual(replacements, {"owner0/project":"owner48/project", "owner24/project":"owner49/project"})
            files["group-ae-results.jsonl"][-1] = rows[49]
            with self.assertRaisesRegex(ValueError, "reserve"):
                review.holdout({}, pins, set())

    def test_all_240_replays_match_prior_scores_and_eligibility(self):
        prior, _ = review.previous.datasets()
        files = {f"replay-{key.lower()}115.jsonl": deepcopy(prior[key]) for key in review.REPLAYS}
        for rows in files.values():
            for row in rows:
                for field in ("scores", "rare", "diagnostics"):
                    row[field]["baseline"] = deepcopy(row[field]["regular"])
                for field in ("switches", "triple_switches"):
                    row[field] = [[0, 0] for _ in row["commits"]]
        with patch.object(review.previous, "datasets", return_value=(prior, {})), \
                patch.object(review, "read", side_effect=files.__getitem__):
            groups, _ = review.datasets(replays_only=True)
            self.assertEqual(sum(map(len, groups.values())), 240)
            row = groups["ACAD"][0]
            for key, mode in (("scores", "baseline"), ("rare", "repowise"), ("diagnostics", "baseline")):
                with patch.dict(row[key], {mode: []}), self.assertRaisesRegex(ValueError, "1.14|Reference"):
                    review.datasets(replays_only=True)
            with patch.dict(row, eligibility=[]), self.assertRaisesRegex(ValueError, "eligibility"):
                review.datasets(replays_only=True)


if __name__ == "__main__":
    unittest.main()
