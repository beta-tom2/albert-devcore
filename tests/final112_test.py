"""Offline checks for final 1.12 evidence and isolated replays."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import final112 as final
import review112 as first


class FinalRankingReview(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.prior, _ = first.datasets()

    def test_exclude_first_attempt_reserves_revisions_and_commits(self):
        for pin in (first.manifest()[0], first.manifest()[-1]):
            with self.assertRaisesRegex(ValueError, "Previously selected"):
                final.exclusions([dict(pin, train="a"*40, tip="b"*40)])
            with self.assertRaisesRegex(ValueError, "Previous revision"):
                final.exclusions([dict(pin, project="fixture/alias")])
        seen = final.exclusions([])
        for key in ("V", "W", "TU"):
            with self.assertRaisesRegex(ValueError, "Repeated test commit"):
                first.check_rows(self.prior[key], seen)

    def test_rechecks_preserve_111_and_reference_without_freezing_first_attempt(self):
        files = {f"recheck-{k.lower()}112.jsonl": deepcopy(self.prior[k]) for k in final.REPLAYS}
        # A candidate returning exactly 1.11 must be valid even when the
        # first attempt made a different prediction on this query.
        for rows in files.values():
            for row in rows:
                for key in ("scores", "rare", "diagnostics"):
                    row[key]["regular"] = row[key]["baseline"]
                row["switches"] = [[0, 0] for _ in row["commits"]]
        before = deepcopy(self.prior["VW"])
        with patch.object(first, "datasets", return_value=(self.prior, {})), \
                patch.object(final, "read", side_effect=files.__getitem__):
            groups, _ = final.datasets(replays_only=True)
            self.assertEqual(sum(map(len, groups.values())), 108)
            self.assertEqual(self.prior["VW"], before)
            data = final.analyze(groups["VW"], "VW", False)
            self.assertEqual(data["first_vs_111"]["hit_delta"], 0)
            self.assertEqual(data["switches"]["2"], dict(gained=0, lost=0))
            self.assertIn("1.12 · VW replay", final.markdown(data, True))

    def test_reject_changed_scores_reference_windows_and_invalid_switches(self):
        original = self.prior["VW"][:1]
        for field in ("scores", "rare", "diagnostics"):
            for mode in ("baseline", "repowise") if field != "diagnostics" else ("baseline",):
                rows = deepcopy(original)
                rows[0][field][mode] = []
                with self.assertRaisesRegex(ValueError, "1.11|Reference"):
                    final.check_recheck(rows, original)
        rows = deepcopy(original)
        rows[0]["switches"][0] = [1, -1]
        with self.assertRaisesRegex(ValueError, "switches"):
            final.check_recheck(rows, original)
        rows[0]["commits"].reverse()
        with self.assertRaisesRegex(ValueError, "sequence"):
            final.check_recheck(rows, original)
        with self.assertRaisesRegex(ValueError, "Incomplete"):
            final.check_recheck([], original)

    def test_only_complete_x_and_y_have_a_fresh_cohort_gate(self):
        rows = self.prior["V"]
        bounds = {m: {k: [1, 2] for k in first.audit.METRICS} for m in ("baseline", "regular")}
        with patch.object(first.audit, "intervals", return_value=bounds), \
                patch.object(first.audit, "first_interval", return_value=[0, 0]):
            for sample in final.FRESH + final.REPLAYS:
                data = final.analyze(rows, sample)
                self.assertEqual(data["gate"]["passed"], sample in ("X", "Y"))
                self.assertEqual(data["superior_on_cohort"], sample in ("X", "Y"))
                self.assertEqual(data["replay"], sample in final.REPLAYS)
            self.assertFalse(final.analyze(rows[:11], "X")["gate"]["passed"])
            with self.assertRaisesRegex(ValueError, "Unknown sample"):
                final.analyze(rows, "V")


if __name__ == "__main__":
    unittest.main()
