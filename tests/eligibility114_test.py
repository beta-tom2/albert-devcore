"""The 1.14 diagnostic partitions the exact queries used by history.score."""
import sys
import unittest
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'bench' / 'compare'))
import cohort


class EligibilityTest(unittest.TestCase):
    def test_self_and_untracked_paths_do_not_shift_the_reference_first_hit(self):
        paths = ['a', 'b', 'c', 'd']
        states = dict(a='ok', b='ineligible', c='ineligible', d='no-history')
        reference = dict(a=['ignored', 'a', 'b'], b=['d', 'a'], c=['b'], d=['b'])
        events = [(1, ['a', 'b']), (2, ['a', 'b', 'c']), (3, ['b', 'c']), (4, ['a', 'b', 'd'])]
        before = cohort.per_commit(events, paths, reference)
        self.assertEqual(cohort.eligibility(events, paths, states, reference),
                         [[1, 1, 0, 1], [2, 1, 1, 1], [2, 0, 1, 0], [1, 0, 1, 0]])
        self.assertEqual(before, cohort.per_commit(events, paths, reference))

    def test_no_suggestion_is_not_a_privacy_exclusion(self):
        states = dict(a='no-history', b='no-repeat')
        self.assertEqual(cohort.eligibility([(1, ['a', 'b'])], list(states), states, dict(a=[], b=[])),
                         [[0, 0, 0, 0]])


if __name__ == '__main__':
    unittest.main()
