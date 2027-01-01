"""Offline scorer regressions. No container, upstream code or network required."""
import hashlib
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'bench' / 'compare'))
import impact19 as check


class FieldChecks(unittest.TestCase):
    def test_patch_cursor_tracks_context_and_deletions_across_hunks(self):
        diff = ("--- a/src.py\n+++ b/src.py\n@@ -1,3 +1,4 @@\n keep\n-old\n+one\n+two\n keep\n"
                "@@ -18 +19,0 @@\n-delete\n@@ -25,0 +26,2 @@ fn\n+++i\n+last\n"
                "\\ No newline at end of file\n")
        self.assertEqual(check.changed(diff), {2, 3, 26, 27})

    def test_patch_without_new_lines_is_empty(self):
        self.assertEqual(check.changed('@@ -1,2 +1 @@\n-x\n y\n'), set())

    def test_line_identity_uses_source_case_and_full_class_name(self):
        node = 'tests/test_it.py::ClassName::example[é]'
        digest = hashlib.sha256('["pytest","tests/test_it.py","ClassName::example[é]"]'.encode()).hexdigest()
        self.assertEqual(check.case_key(node), ('tests/test_it.py', digest))
        events = {'x.py': {'1': [node], '9': [node, node]}, 'y.py': {'9': [node]}}
        links = check.links(events, {'x.py': {9}, 'y.py': {8}})
        self.assertEqual(links, {('x.py', 9, 'tests/test_it.py', digest)})

    def test_reject_foreign_and_unbound_evidence(self):
        case = 'tests/test_a.py::test_pass'
        for events, cases in [
            ({'x.py': {'2': ['anonymous']}}, {case: 'passed'}),
            ({'foreign.py': {'1': [case]}}, {case: 'passed'}),
            ({}, {'tests/test_b.py::other': 'passed'}),
            ({}, {case: 'failed'}),
            ({}, {}),
        ]:
            with patch.object(check, 'command', return_value=json.dumps({'cases': cases, 'events': events})):
                with self.assertRaises(ValueError):
                    check.execute('stage', 'deps', 'reference', ['x.py'], ['tests/test_a.py'])

    def test_container_never_mounts_the_repository_or_exposes_network(self):
        sample = dict(cases={'tests/test_x.py::test_a': 'passed'}, events={})
        with patch.object(check, 'command', return_value=json.dumps(sample)) as run:
            check.execute('stage', 'deps', 'plain', ['x.py'], ['tests/test_x.py'])
        args = run.call_args.args
        for flag in ('--read-only', '--network=none', '--user=65534:65534', '--cap-drop=ALL'):
            self.assertIn(flag, args)
        mounts = [args[i+1] for i, arg in enumerate(args) if arg == '-v']
        self.assertTrue(all(m.endswith(':ro') for m in mounts))
        self.assertNotIn(str(check.ROOT), [m.split(':')[0] for m in mounts])


if __name__ == '__main__':
    unittest.main()
