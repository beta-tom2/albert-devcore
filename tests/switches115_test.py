"""Hit switches are computed per query before the collector discards paths."""
from pathlib import Path
import sys
import unittest

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import cohort


class SwitchesTest(unittest.TestCase):
    def test_promotions_and_vacancies_are_distinct(self):
        events = [("one", ["a", "b"]), ("two", ["a", "c"]), ("three", ["b", "c", "d"])]
        before = {"a": ["b", "c"], "b": ["x", "y"], "c": [], "d": ["z"]}
        now = {"a": ["c", "b"], "b": ["x", "y", "a"], "c": ["d"], "d": ["z"]}
        ranks = {"baseline": before, "regular": now}
        self.assertEqual(cohort.first_switches(events, ranks), [[0, 1], [1, 0], [1, 0]])
        self.assertEqual(cohort.hit_switches(events, ranks, 3), [[1, 0], [0, 0], [1, 0]])
        reverse = {"baseline": now, "regular": before}
        self.assertEqual(cohort.hit_switches(events, reverse, 3), [[0, 1], [0, 0], [0, 1]])


if __name__ == "__main__":
    unittest.main()
