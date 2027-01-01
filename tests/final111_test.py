"""Checks for the independent final confirmation and locked first attempt."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import final111 as final
import review111 as first


class FinalConfirmation(unittest.TestCase):
    def setUp(self):
        self.old = first.read("group-r-results.jsonl")
        self.rows = deepcopy(self.old)

    def test_final_manifest_reserves_obey_owner_and_order_rules(self):
        template = first.manifest()[:24]
        pins = []
        for i, pin in enumerate(template):
            # Interleave six singles and six monorepos per cohort.
            group = "single" if i % 12 < 6 else "mono"
            pins.append(dict(pin, project=f"owner-{i}/lib", group=group))
        with patch.object(first.review18, "manifest", return_value=pins):
            final.manifest()
            for a, b in (("TEAM", "team"), ("firebase", "GoogleChrome"), ("angular", "google-gemini"),
                         ("aws-amplify", "AWS-Powertools")):
                pins[0]["project"] = f"{a}/one"
                pins.append(dict(pins[0], project=f"{b}/two"))
                with self.assertRaisesRegex(ValueError, "owner"):
                    final.manifest()
                pins.pop()
            pins[1], pins[8] = pins[8], pins[1]
            with self.assertRaisesRegex(ValueError, "order"):
                final.manifest()

    def test_strictly_disjoint_from_first_attempt_and_reserves(self):
        for pin in (first.manifest()[0], first.manifest()[-1]):
            with self.assertRaisesRegex(ValueError, "Previously selected"):
                final.exclusions([{**pin, "train": "a"*40, "tip": "b"*40}])
            with self.assertRaisesRegex(ValueError, "Previous revision"):
                final.exclusions([{**pin, "project": "fixture/alias"}])
        seen = final.exclusions([])
        self.assertIn(self.old[0]["commits"][0], seen)
        self.assertIn(first.read("group-s-results.jsonl")[0]["commits"][0], seen)
        with self.assertRaisesRegex(ValueError, "Repeated test commit"):
            first.check_rows(self.rows, seen)

    def test_all_recheck_inputs_and_references_are_locked(self):
        final.check_recheck(self.rows, self.old)
        for key in ("scores", "rare", "diagnostics"):
            for mode in ("baseline", "repowise") if key != "diagnostics" else ("baseline",):
                rows = deepcopy(self.rows)
                rows[0][key][mode] = []
                with self.assertRaises(ValueError):
                    final.check_recheck(rows, self.old)
        for key in ("group", "train", "tip", "window", "project"):
            rows = deepcopy(self.rows)
            rows[0][key] = "changed"
            with self.assertRaisesRegex(ValueError, "window"):
                final.check_recheck(rows, self.old)
        self.rows[0]["commits"].reverse()
        with self.assertRaisesRegex(ValueError, "window"):
            final.check_recheck(self.rows, self.old)
        with self.assertRaisesRegex(ValueError, "Incomplete"):
            final.check_recheck(self.rows[:-1], self.old)

    def test_equal_to_110_is_insufficient_when_first_attempt_improved(self):
        for row in self.rows:
            for field in ("scores", "rare", "diagnostics"):
                row[field]["regular"] = row[field]["baseline"]
        first.check_rows(self.rows, set())
        with self.assertRaisesRegex(ValueError, "Shortlist regression|First hits"):
            final.check_recheck(self.rows, self.old)

    def test_rare_and_ordinary_cannot_mask_first_attempt_regression(self):
        row = dict(project="fixture/lib", group="mono", train="a"*40, tip="b"*40, window=200,
                   commits=["c"*40], scores={m: [[10, 4, 1, 2]] for m in first.MODES},
                   rare={m: [5, 2, 0, 1] for m in first.MODES},
                   diagnostics={m: {"hit": 2, "no-listed-match": 2, "empty-no-repeat": 6}
                                for m in ("regular", "baseline")})
        row["scores"]["regular"][0] = [10, 5, 2, 3]
        row["diagnostics"]["regular"] = {"hit": 3, "no-listed-match": 2, "empty-no-repeat": 5}
        changed = deepcopy(row)
        changed["rare"]["regular"] = [5, 3, 1, 2]
        first.check_rows([row], set())
        first.check_rows([changed], set())
        for new, old in ((row, changed), (changed, row)):
            with self.assertRaisesRegex(ValueError, "Shortlist regression"):
                final.check_recheck([new], [old])

    def test_first_attempt_uses_separate_columns_without_mutation(self):
        before = deepcopy(self.rows)
        summary = final.analyze(self.rows, "RS2", False, self.old)
        self.assertEqual(self.rows, before)
        self.assertTrue(summary["replay"])
        self.assertEqual(summary["first_vs_110"]["hit_delta"], 83)
        self.assertEqual(summary["first_vs_rc1"]["hit_delta"], 0)
        self.assertEqual(summary["small_first_vs_rc1"]["hit_delta"], 0)
        self.assertNotIn("first_vs_rc1", final.analyze(self.rows, "T", False))

    def test_only_complete_confirmation_groups_can_pass(self):
        bounds = {m: {k: [1, 2] for k in first.METRICS} for m in first.MODES[:-1]}
        with patch.object(first, "intervals", return_value=bounds), \
                patch.object(first, "first_interval", return_value=[0, 0]):
            for sample in ("T", "U"):
                self.assertTrue(final.analyze(self.rows, sample)["superior_on_cohort"])
            for sample in final.REPLAYS:
                data = final.analyze(self.rows, sample, True, self.old)
                self.assertFalse(data["gate"]["passed"])
                self.assertFalse(data["superior_on_cohort"])
                self.assertFalse(data["gate"]["checks"]["fresh"])
            for sample, rows in (("T", self.rows[:11]), ("TU", self.rows*2)):
                self.assertFalse(final.analyze(rows, sample)["gate"]["passed"])
            for lower, passes in ((0, True), (-2, True), (-2.01, False)):
                bounds["regular"]["top3_commit"][0] = lower
                data = final.analyze(self.rows, "T")
                self.assertEqual(data["gate"]["passed"], passes)
                self.assertFalse(data["superior_on_cohort"])


if __name__ == "__main__":
    unittest.main()
