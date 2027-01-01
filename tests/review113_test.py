"""Offline tests for the 1.13 holdouts, 3–5 file edits and replays."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import review113 as review


def example(project, sizes, switches):
    scores = {m: [[n, n, 1, n] for n in sizes] for m in review.audit.MODES}
    for score, (gained, lost) in zip(scores["regular"], switches, strict=True):
        score[2] += gained - lost
    return dict(project=f"fixture/{project}", group="single", window=200,
                train="a"*40, tip="b"*40, commits=[f"{100*project+i:040x}" for i in range(len(sizes))],
                scores=scores, rare={m: [0]*4 for m in scores},
                diagnostics={m: {"hit": sum(sizes)} for m in ("regular", "baseline")}, switches=switches)


def cohort():
    rows, pins = [], []
    for i, group in enumerate((["single"]*12 + ["mono"]*12)*2 + ["single"]*2 + ["mono"]*2):
        row = example(i, [3]*13, [[0, 0]]*13)
        row.update(group=group, project=f"owner{i}/project", train=f"{100*i+98:040x}", tip=f"{100*i+99:040x}")
        rows.append(row)
        pin = {k: row[k] for k in ("project", "group", "train", "tip", "window")}
        pins.append(dict(pin, events=13, queries=39, large=0, mass_queries=0))
    return rows, pins


class RankingReview(unittest.TestCase):
    def test_paired_size_intervals_switches_and_eligible_projects(self):
        rows = [example(1, [2, 3, 4, 5, 6], [[0, 1], [1, 0], [1, 1], [1, 0], [0, 1]]),
                example(2, [5], [[0, 1]]), example(3, [4], [[1, 1]]), example(4, [6], [[1, 0]])]
        review.check_rows(rows, set())
        data = review.analyze(rows, "AABB")
        self.assertEqual(data["switches"]["3–5"], dict(gained=4, lost=3))
        self.assertEqual(data["switches"]["2–5"], dict(gained=4, lost=4))
        self.assertEqual(data["switches"]["All"], dict(gained=5, lost=5))
        self.assertEqual(data["project_changes"]["3–5"], dict(gained=1, lost=1, tied=1))
        self.assertEqual(data["project_changes"]["All"], dict(gained=1, lost=1, tied=2))
        self.assertEqual(data["three_five_first_vs_112"]["hit_delta"], 1)
        self.assertEqual(data["three_five_first_vs_112"]["delta_pp"], 100/21)
        self.assertEqual(data["two_first_vs_112"]["ci95_pp"], [-50, -50])
        self.assertEqual(data["small_first_vs_112"]["hit_delta"], 0)
        self.assertEqual(data["first_vs_112"]["hit_delta"], 0)
        for part in (data["overall"], data["by_size"]["2"], data["by_size"]["3–5"], data["slices"]["2–5"]):
            self.assertEqual(part["modes"]["baseline"]["ci95_pp"]["top1_query"], [0, 0])
        self.assertEqual(data["three_five_first_vs_112"]["ci95_pp"],
                         data["by_size"]["3–5"]["modes"]["regular"]["ci95_pp"]["top1_query"])
        self.assertEqual(len(data["leave_one_out"]), 4)
        loo = data["three_five_leave_one_out"]
        self.assertEqual(set(loo), {"fixture/1", "fixture/2", "fixture/3"})
        self.assertEqual(loo["fixture/1"]["first_gain"], -1)
        self.assertAlmostEqual(loo["fixture/1"]["delta_pp"]["top1_query"], -100/9)
        report = review.markdown(data, False)
        self.assertIn("3–5 first hits vs 1.12 +1", report)
        self.assertIn("| 3–5 | regular | +0.00 [+0.00, +0.00] |", report)

    def test_no_eligible_target_projects(self):
        data = review.analyze([example(1, [6], [[0, 0]])], "XY", False)
        self.assertIsNone(data["three_five_first_vs_112"])
        self.assertEqual(data["three_five_leave_one_out"], {})
        self.assertEqual(data["project_changes"]["3–5"], dict(gained=0, lost=0, tied=0))
        self.assertNotIn("gate", data)
        self.assertIn("1.13 · XY replay", review.markdown(data, True))

    def test_only_complete_independent_cohorts_can_pass_both_thresholds(self):
        rows = cohort()[0][:24]
        bounds = {m: {k: [1, 2] for k in review.audit.METRICS} for m in ("baseline", "regular")}
        with patch.object(review.audit, "intervals", return_value=bounds), \
                patch.object(review.audit, "first_interval", return_value=[0, 0]):
            for sample in review.FRESH + review.REPLAYS:
                data = review.analyze(rows, sample)
                self.assertEqual(data["gate"]["passed"], sample in ("AA", "AB"))
                self.assertEqual(data["superior_on_cohort"], sample in ("AA", "AB"))
            self.assertFalse(review.analyze(rows[:-1], "AA")["gate"]["checks"]["repositories"])
            unbalanced = [dict(rows[0], group="mono"), *rows[1:]]
            self.assertFalse(review.analyze(unbalanced, "AA")["gate"]["passed"])
            for row in rows[:13]:
                row["commits"].pop()
                row["switches"].pop()
                for values in row["scores"].values():
                    values.pop()
                for diag in row["diagnostics"].values():
                    diag["hit"] -= 3
            self.assertFalse(review.analyze(rows, "AB")["gate"]["checks"]["commits"])
            rows[0] = cohort()[0][0]
            for lower, passes, superior in ((0.01, True, True), (0, True, False), (-2, True, False),
                                            (-2.01, False, False)):
                bounds["regular"]["top1_query"][0] = lower
                data = review.analyze(rows, "AB")
                self.assertEqual(data["gate"]["passed"], passes)
                self.assertEqual(data["superior_on_cohort"], superior)

    def test_order_owners_and_shared_reserves(self):
        rows, pins = cohort()
        with patch.object(review.audit.review18, "manifest", return_value=pins):
            self.assertEqual(review.manifest(), pins)
            for i, field, value in ((-1, "project", "Owner1/another"), (23, "group", "single"),
                                    (48, "group", "mono"), (24, "events", 2)):
                with self.subTest(field=field), self.assertRaises(ValueError):
                    with patch.dict(pins[i], {field: value}):
                        review.manifest()
        files = {"group-aa-results.jsonl": rows[1:24] + [rows[48]],
                 "group-ab-results.jsonl": rows[25:47] + [rows[49], rows[50]]}
        with patch.object(review, "read", side_effect=files.__getitem__):
            groups = {}
            replacements = review.holdout(groups, pins, set())
            self.assertEqual(replacements, {"owner0/project": "owner48/project", "owner24/project": "owner49/project",
                                            "owner47/project": "owner50/project"})
            self.assertEqual(len(groups["AABB"]), 48)
            with patch.dict(rows[25], {"train": "f"*40}), self.assertRaisesRegex(ValueError, "Revision"):
                review.holdout({}, pins, set())
            files["group-aa-results.jsonl"][-1] = rows[49]
            with self.assertRaisesRegex(ValueError, "reserve"):
                review.holdout({}, pins, set())

    def test_previous_reserves_owners_revisions_and_commits(self):
        for pin in (review.final112.manifest()[-1], review.final112.first.manifest()[-1]):
            with self.assertRaisesRegex(ValueError, "Previously selected"):
                review.exclusions([dict(pin, train="a"*40, tip="b"*40)])
            with self.assertRaisesRegex(ValueError, "Previous revision"):
                review.exclusions([dict(pin, project="fixture/alias")])
        for pin in (review.final112.manifest()[-1], review.read("field-results.jsonl")[0]):
            alias = pin["project"].split("/")[0].upper() + "/new-project"
            with self.assertRaisesRegex(ValueError, "Previously selected owner"):
                review.exclusions([dict(pin, project=alias, train="a"*40, tip="b"*40)])
        seen = review.exclusions([])
        for sample in ("x", "y"):
            with self.assertRaisesRegex(ValueError, "Repeated test commit"):
                review.check_rows(review.read(f"group-{sample}-results.jsonl"), seen)

    def test_replays_require_frozen_112_windows_switches_and_reference(self):
        prior, _ = review.final112.datasets()
        files = {f"replay-{key.lower()}113.jsonl": deepcopy(prior[key]) for key in review.REPLAYS}
        for rows in files.values():
            for row in rows:
                for field in ("scores", "rare", "diagnostics"):
                    row[field]["baseline"] = deepcopy(row[field]["regular"])
                row["switches"] = [[0, 0] for _ in row["commits"]]
        with patch.object(review.final112, "datasets", return_value=(prior, {})), \
                patch.object(review, "read", side_effect=files.__getitem__):
            groups, _ = review.datasets(replays_only=True)
            self.assertEqual(sum(map(len, groups.values())), 132)
            row = groups["XY"][0]
            with patch.dict(row, {"commits": row["commits"][::-1]}), self.assertRaisesRegex(ValueError, "sequence"):
                review.datasets(replays_only=True)
            for key, mode in (("scores", "baseline"), ("rare", "repowise"), ("diagnostics", "baseline")):
                with patch.dict(row[key], {mode: []}), self.assertRaisesRegex(ValueError, "1.12|Reference"):
                    review.datasets(replays_only=True)
            with patch.dict(row, {"switches": []}), self.assertRaisesRegex(ValueError, "switches"):
                review.datasets(replays_only=True)


if __name__ == "__main__":
    unittest.main()
