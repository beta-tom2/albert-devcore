"""Offline regression tests for mass changes, eligibility and independent samples."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import cohort
import review114 as review


def example(i, sizes, switches=None):
    switches = switches or [[0, 0] for _ in sizes]
    scores = {m: [[n, n, 1, n] for n in sizes] for m in review.audit.MODES}
    for score, (gained, lost) in zip(scores["regular"], switches, strict=True):
        score[2] += gained - lost
    return dict(project=f"owner{i}/project", group="single", window=200,
                train=f"{100*i+98:040x}", tip=f"{100*i+99:040x}",
                commits=[f"{100*i+j:040x}" for j in range(len(sizes))],
                scores=scores, rare={m: [0]*4 for m in scores},
                diagnostics={m: {"hit": sum(sizes)} for m in ("regular", "baseline")},
                switches=switches, eligibility=[[0, 0, 0, 0] for _ in sizes])


def screened():
    rows, pins = [], []
    for i, group in enumerate((["single"]*12 + ["mono"]*12)*2 + ["single"]*2 + ["mono"]*2):
        row = dict(example(i, [3]*12+[97]), group=group)
        rows.append(row)
        pin = {k: row[k] for k in ("project", "group", "train", "tip", "window")}
        pins.append(dict(pin, events=13, queries=133, large=1, mass_queries=97))
    return rows, pins


class MassReview(unittest.TestCase):
    def test_mass_starts_at_97_and_omissions_are_conditioned_on_mass(self):
        rows = [example(1, [2, 5, 96, 97], [[0, 1], [1, 0], [0, 1], [1, 0]]),
                example(2, [100], [[0, 1]]), example(3, [150], [[1, 1]]), example(4, [96], [[1, 0]])]
        review.check_rows(rows, set())
        result = review.analyze(rows, "ACAD")
        self.assertEqual(result["mass_first_vs_113"]["hit_delta"], 0)
        self.assertEqual(result["first_vs_113"]["hit_delta"], 0)
        self.assertEqual(result["two_first_vs_113"]["hit_delta"], -1)
        self.assertEqual(result["three_five_first_vs_113"]["hit_delta"], 1)
        self.assertEqual(result["switches"]["97+"], {"gained": 2, "lost": 2})
        self.assertEqual(result["project_changes"]["97+"], {"gained": 1, "lost": 1, "tied": 1})
        self.assertEqual(result["by_size"]["97+"]["queries"], 347)
        self.assertEqual(result["mass_first_vs_113"]["ci95_pp"],
                         result["slices"]["97+"]["modes"]["regular"]["ci95_pp"]["top1_query"])
        loo = result["mass_leave_one_out"]
        self.assertEqual(set(loo), {row["project"] for row in rows[:3]})
        self.assertEqual(loo[rows[0]["project"]]["first_gain"], -1)
        self.assertEqual(loo[rows[0]["project"]]["queries"], 250)
        self.assertIn("97+ first hits vs 1.13 +0", review.markdown(result, False))

    def test_no_mass_is_not_a_zero_delta(self):
        data = review.analyze([example(1, [96])], "AABB", False)
        self.assertIsNone(data["mass_first_vs_113"])
        self.assertEqual(data["mass_leave_one_out"], {})
        self.assertEqual(data["eligibility"]["97+"]["queries"], 0)
        self.assertNotIn("gate", data)
        self.assertIn("1.14 · AABB replay", review.markdown(data, True))

    def filtered(self):
        row = example(1, [2, 97])
        for mode in ("baseline", "regular"):
            row["scores"][mode] = [[2, 1, 0, 0], [97, 90, 51, 65]]
            row["diagnostics"][mode] = {"hit": 65, "filtered-focus": 8, "filtered-targets": 1,
                                       "no-listed-match": 25}
        row["scores"]["repowise"] = [[2, 2, 2, 2], [97, 95, 55, 60]]
        row["eligibility"] = [[1, 1, 1, 1], [7, 0, 6, 0]]
        return row

    def test_filtered_queries_count_in_primary_result_and_partition_exactly(self):
        row = self.filtered()
        review.check_rows([row], set())
        data = review.analyze([row, example(2, [5])], "AC", False)
        self.assertEqual(data["overall"]["queries"], 104)
        self.assertEqual(data["eligibility"]["All"]["max_answered"], 96)
        self.assertEqual(data["project_eligibility"][row["project"]]["All"]["open_queries"], 90)
        self.assertEqual(data["eligibility"]["97+"], dict(
            queries=97, filtered_focus=7, filtered_targets=0, reference_first_filtered_focus=6,
            reference_first_filtered_targets=0, max_answered=90, open_queries=90, open_first=51,
            reference_open_first=49, open_first_gain=2))
        self.assertEqual(data["eligibility"]["2"]["open_queries"], 0)
        self.assertEqual(data["eligibility"]["All"]["open_first_gain"], 2)

    def test_reject_inconsistent_counts_including_bool_and_wrong_sizes(self):
        for value in (None, [], [[1, 1, True, 1], [7, 0, 6, 0]], [[1, 1, 1, 1], [7, 0, 8, 0]],
                      [[1, 1, 1, 1], [7, 0, 5, 1]], [[0, 0, 0, 0], [7, 0, 6, 0]],
                      [[1, 1, 0, 1], [7, 0, 6, 0]], [[1, 1, 1, 1], [8, 0, 6, 0]]):
            with self.subTest(value=value), self.assertRaises(ValueError):
                review.check_rows([dict(self.filtered(), eligibility=value)], set())
        row = self.filtered()
        for mode in ("regular", "baseline"):
            row["scores"][mode][0][3] = 1
            row["diagnostics"][mode].update(hit=66, **{"no-listed-match": 24})
        with self.assertRaises(ValueError):
            review.check_rows([row], set())

    def test_only_the_two_fresh_cohorts_can_pass(self):
        rows = screened()[0][:24]
        bounds = {m: {k: [1, 2] for k in review.audit.METRICS} for m in ("baseline", "regular")}
        with patch.object(review.audit, "intervals", return_value=bounds), \
                patch.object(review.audit, "first_interval", return_value=[0, 0]):
            for sample in review.FRESH + review.REPLAYS + ("MEGA",):
                data = review.analyze(rows, sample)
                self.assertEqual(data["superior_on_cohort"], sample in ("AC", "AD"))
            self.assertFalse(review.analyze(rows[:-1], "AC")["gate"]["passed"])
            for lower, passes, superior in ((0.01, True, True), (0, True, False), (-2, True, False),
                                            (-2.01, False, False)):
                bounds["regular"]["top1_query"][0] = lower
                data = review.analyze(rows, "AD")
                self.assertEqual(data["gate"]["passed"], passes)
                self.assertEqual(data["superior_on_cohort"], superior)

    def test_no_overlapping_commit_owner_or_out_of_order_reserve(self):
        old = review.previous.manifest()[-1]
        with self.assertRaisesRegex(ValueError, "owner"):
            review.exclusions([dict(old, project=old["project"].split("/")[0]+"/another",
                                    train="a"*40, tip="b"*40)])
        seen = review.exclusions([])
        for name in ("group-aa-results.jsonl", "group-ab-results.jsonl", "excluded-stencil113.jsonl"):
            with self.assertRaisesRegex(ValueError, "Repeated test commit"):
                review.check_rows(review.read(name), seen)
        rows, pins = screened()
        files = {"group-ac-results.jsonl": rows[1:24]+[rows[48]],
                 "group-ad-results.jsonl": rows[25:48]+[rows[49]]}
        with patch.object(review, "read", side_effect=files.__getitem__):
            groups = {}
            replacements = review.holdout(groups, pins, set())
            self.assertEqual(len(groups["ACAD"]), 48)
            self.assertEqual(replacements, {"owner0/project":"owner48/project", "owner24/project":"owner49/project"})
            files["group-ac-results.jsonl"][-1] = rows[49]
            with self.assertRaisesRegex(ValueError, "reserve"):
                review.holdout({}, pins, set())

    def test_stress_projects_cannot_overlap_or_lack_mass_events(self):
        rows, pins = screened()
        review.stress(rows[:12], pins[:12], set())
        with self.assertRaisesRegex(ValueError, "mass"):
            review.stress(rows[:11], pins[:11], set())
        with self.assertRaisesRegex(ValueError, "mass"):
            review.stress(rows[:13], pins[:13], set())
        with self.assertRaisesRegex(ValueError, "Repeated test commit"):
            review.stress(rows[:12], pins[:12], {rows[0]["commits"][0]})
        with self.assertRaisesRegex(ValueError, "No mass event"):
            review.stress([example(0, [96]), *rows[1:12]], pins[:12], set())
        with self.assertRaisesRegex(ValueError, "owner"):
            review.exclusions([dict(pins[0], project="Dailymotion/fixture")])

    def test_collector_counts_match_filtered_reference_rankings(self):
        events = [("one", ["a", "b"]), ("two", ["b", "c", "a"])]
        inventory = ["a", "b", "c"]
        states = {"a": "ineligible", "b": "solo", "c": "recurring"}
        # Ignore self-links and paths outside the fixed training inventory.
        reference = {"a": ["x", "a", "b"], "b": ["x", "a"], "c": ["c", "b"]}
        self.assertEqual(cohort.eligibility(events, inventory, states, reference), [[1, 1, 1, 1], [1, 0, 1, 0]])
        row = example(2, [97], [[0, 1]])
        review.check_rows([row], set())
        self.assertEqual(review.analyze([row], "MEGA", False)["eligibility"]["97+"]["open_first_gain"], -1)

    def test_replay_checks_all_180_old_windows_before_eligibility(self):
        prior, _ = review.previous.datasets()
        files = {f"replay-{key.lower()}114.jsonl": deepcopy(prior[key]) for key in review.REPLAYS}
        for rows in files.values():
            for row in rows:
                for field in ("scores", "rare", "diagnostics"):
                    row[field]["baseline"] = deepcopy(row[field]["regular"])
                row["switches"] = [[0, 0] for _ in row["commits"]]
        # Prior releases did not record per-commit eligibility.
        with patch.object(review.previous, "datasets", return_value=(prior, {})), \
                patch.object(review, "read", side_effect=files.__getitem__), \
                patch.object(review, "check_eligibility"):
            groups, _ = review.datasets(replays_only=True)
            self.assertEqual(sum(map(len, groups.values())), 180)
            row = groups["AABB"][0]
            for key, mode in (("scores", "baseline"), ("rare", "repowise"), ("diagnostics", "baseline")):
                with patch.dict(row[key], {mode: []}), self.assertRaisesRegex(ValueError, "1.13|Reference"):
                    review.datasets(replays_only=True)


if __name__ == "__main__":
    unittest.main()
