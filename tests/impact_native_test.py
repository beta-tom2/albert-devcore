"""Offline checks for the optional isolated native coverage converter."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bench" / "compare"))
import impact_native as adapter


class NativeCoverage(unittest.TestCase):
    def test_jest_and_vitest_counted_statements(self):
        data = {"src/x.ts": {"statementMap": {str(n): {"start": {"line": n + 4}} for n in range(3)},
                             "s": {"0": 0, "1": 10, "2": 1}}}
        for runner in ("jest", "vitest"):
            self.assertEqual(adapter.lines_for(runner, json.dumps(data)), {"src/x.ts": [5, 6]})

    def test_go_drops_ambiguous_blocks_and_uncovered_lines(self):
        rows = ("mode: atomic\nexample.net/shop/main.go:2.1,2.4 1 4\n"
                "example.net/shop/main.go:3.1,4.4 1 2\nexample.net/shop/main.go:5.1,5.4 2 1\n"
                "example.net/shop/main.go:6.1,6.4 1 0\n")
        self.assertEqual(adapter.lines_for("go", rows), {"example.net/shop/main.go": [2]})
        with self.assertRaises(ValueError):
            adapter.lines_for("go", "mode: set\nbad")

    def test_jacoco_line_instructions_and_ambiguity(self):
        entry = ('<package name="app"><sourcefile name="Cart.java"><line nr="2" ci="1"/>'
                 '<line nr="5" ci="0"/></sourcefile></package>')
        self.assertEqual(adapter.lines_for("junit", "<report>"+entry+"</report>"), {"app/Cart.java": [2]})
        with self.assertRaises(ValueError):
            adapter.lines_for("junit", "<report>"+entry+entry+"</report>")
        with self.assertRaises(ValueError):
            adapter.lines_for("junit", '<!DOCTYPE xml [<!ENTITY x "x">]><report/>')

    def test_cli_rejects_reuse_and_missing_keys(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "one.json"
            path.write_text(json.dumps({"files": {"name/only.py": {"executed_lines": [2, 1, 2]}}}))
            def run(source, *rest):
                return subprocess.run([sys.executable, "-B", adapter.__file__, "pytest", "--test",
                                       "test_cart.py", "--source", "cart.py="+source, "--case",
                                       "c01="+str(path), *rest], capture_output=True, text=True, timeout=10)
            valid = run("name/only.py")
            self.assertEqual(valid.returncode, 0)
            self.assertEqual(json.loads(valid.stdout)["runs"], [
                {"runner": "pytest", "test": "test_cart.py", "id": "c01",
                 "files": [{"path": "cart.py", "lines": [1, 2]}]}])
            for failed in [run("missing.py"), run("name/only.py", "--case", "c02="+str(path))]:
                self.assertNotEqual(failed.returncode, 0)
                self.assertFalse(failed.stdout)
                self.assertNotIn(str(path), failed.stderr)


if __name__ == "__main__":
    unittest.main()
