"""Generate two test contexts and ask which test covered the patched line."""
import json
import sys
import tempfile
from pathlib import Path
sys.dont_write_bytecode = True
from history import environment
from run import DEVCORE, command

with tempfile.TemporaryDirectory(prefix="devcore-contexts-") as work:
    root = Path(work)
    env = environment(root / "profile")
    repo = root / "source"
    repo.mkdir()
    def call(*args):
        return command(repo, env, *args)
    call("git", "init", "--quiet", "--template=", "--initial-branch=main")
    for label in ("double", "triple"):
        (repo / f"test_{label}.py").write_text(f"from maths import {label}\n{label}(4)\n")
    for factor in (1, 2):
        (repo / "maths.py").write_text(f"def double(n):\n    return n * {factor}\n\ndef triple(n):\n    return n * 3\n")
        call("git", "add", "*.py")
        call("git", "-c", "user.name=DevCore", "-c", "user.email=demo@example.invalid", "commit", "-qm", "Adjust factor")
    (repo / "coverage").mkdir()
    for label in ("double", "triple"):
        path = f"test_{label}.py"
        call(sys.executable, "-m", "coverage", "run", "--append", "--context="+path+"::case|run", path)
    call(sys.executable, "-m", "coverage", "json", "--show-contexts", "-o", "coverage/contexts.json")
    out = json.loads(call("node", DEVCORE, "impact", "--project", ".", "--focus", "maths.py",
                          "--last-commit", "--contexts", "coverage/contexts.json", "--json"))
    print(json.dumps(out))
    assert out["tests"] == [{"path": "test_double.py", "lines": [2]}]
    if "--both" in sys.argv:
        call("repowise", "init", "--yes", "--no-prose", "--no-editor-setup",
             "--no-save-key", "--no-hook", "--no-distill-hook")
        print(call("repowise", "coverage", "add", ".coverage"))
        print(call("repowise", "impacted-tests", "HEAD^..HEAD", "--format", "json"))
