"""One controlled integration check, paired with no other product.

Run with Python 3.12, Git and Node 22+. DEVCORE_TEST_PYTHON adds symbol
checks. The test runner executes only this fixture. No HTTP or DB is used.
"""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

CLI = Path(__file__).resolve().parents[2] / "devcore.mjs"
TEST = "locker.test.mjs"
SOURCES = {
    "client.mjs": """fetch("/v2/lockers");
fetch("/v2/lockers", {method:"DELETE"});
fetch("/v2/lockers", {method:"PUT"});
fetch("/v1/lockers");
""",
    "routes.mjs": """import { show, discard } from "./handlers.mjs";
app.get("/v2/lockers", show);
app.delete("/v2/lockers", discard);
""",
    "handlers.mjs": """import { lookup as read, purge } from "./db.mjs";
export function show(db) {
  return read(db);
}
export function discard(db) {
  return purge(db);
}
""",
    "db.mjs": """export function lookup(db) {
  return db.query("SELECT name FROM lockers");
}
export function purge(db) {
  return db.query("DELETE FROM expired");
}
export function audit(db) {
  return db.query("SELECT * FROM audits");
}
""",
    "shadow.mjs": """import { purge } from "./db.mjs";
export function cleanup(db) { return purge(db); }
function lookup() { return "other"; }
export function preview() { return lookup(); }
""",
    TEST: """import test from "node:test";
import assert from "node:assert/strict";
import { show, discard } from "./handlers.mjs";
const db = {query: text => text};
test("read", () => assert.equal(show(db), "SELECT name FROM lockers"));
test("expire", () => assert.equal(discard(db), "DELETE FROM expired"));
""",
}


def check(condition, message):
    if not condition:
        raise ValueError(message)


def verify(root):
    env = {k: os.environ[k] for k in ("PATH", "SystemRoot", "TEMP", "TMP") if k in os.environ}
    env.update(GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1", GIT_TERMINAL_PROMPT="0")

    def run(*cmd, reject=False):
        result = subprocess.run(cmd, cwd=root, env=env, encoding="utf-8", capture_output=True, timeout=30)
        if reject:
            check(result.returncode and "Recording mismatch" in result.stderr, result.stderr or result.stdout)
        elif result.returncode:
            raise RuntimeError(result.stderr or result.stdout)
        return result.stdout

    def cli(command, *args):
        return json.loads(run("node", CLI, command, "--project", ".", "--json", *args))

    run("git", "init", "-q", "--template=")
    for revision in ("before", "after"):
        for name, text in SOURCES.items():
            if name == "db.mjs" and revision == "before":
                text = text.replace('db.query("', 'db.query("OLD ')
            (root / name).write_text(text, encoding="utf-8", newline="\n")
        run("git", "add", ".")
        run("git", "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", revision)

    trace = cli("services", "--focus", "client.mjs")
    calls = trace["calls"]
    check(not trace["truncated"] and [(c["line"], c["method"], len(c["candidates"])) for c in calls]
          == [(1, "GET", 1), (2, "DELETE", 1), (3, "PUT", 0), (4, "GET", 0)], calls)
    for i, (table, access) in enumerate((("lockers", "read"), ("expired", "write"))):
        route, = calls[i]["candidates"]
        store, = route["stores"]
        check((route["path"], route["line"]) == ("routes.mjs", i + 2), route)
        check(route["handler"] == {"path": "handlers.mjs", "line": 2 + i * 3}, route)
        check(store["call"] == {"path": "handlers.mjs", "line": 3 + i * 3}, store)
        check((store["path"], store["line"], store["table"], store["access"]) ==
              ("db.mjs", 2 + i * 3, table, access), store)

    # Sharing a dependency with handlers must not make shadow its consumer.
    plan = cli("plan", "--focus", "handlers.mjs", "--depth", "2")
    check({f["path"] for f in plan["files"]} == {"handlers.mjs", "routes.mjs", "db.mjs", TEST}, plan)
    python = os.environ.get("DEVCORE_TEST_PYTHON")
    if python:
        # The handler is both imported by the read test and a caller of lookup.
        for focus, symbol, expected_links in (
            ("db.mjs", "lookup", [("consumers", "handlers.mjs", 3)]),
            ("handlers.mjs", "show", [("consumers", TEST, 5), ("dependencies", "db.mjs", 1)]),
        ):
            plan = cli("plan", "--focus", focus, "--symbol", symbol, "--ast-python", python)
            check(not plan["truncated"] and not plan["syntax"]["errors"], plan)
            links = [(f["direction"], f["path"], f["line"]) for f in plan["files"] if "direction" in f]
            check(sorted(links) == sorted(expected_links), links)

    # Run both assertions, then capture each case separately. Node supplies
    # the line counts. Add a case name to every source block for DevCore.
    run("node", "--test", TEST)
    (root / "coverage").mkdir()
    args = ["--changes", "--last-commit"]
    expected = {}
    for case, line in (("read", 2), ("expire", 5)):
        raw = run("node", "--test", "--experimental-test-coverage", "--test-reporter=lcov",
                  "--test-name-pattern=^" + case + "$", TEST)
        report = "coverage/" + case + ".info"
        named = [("TN:" + TEST + "::" + case + "\n" if s.startswith("SF:") else "") + s
                 for s in raw.splitlines() if not s.startswith("TN:")]
        (root / report).write_text("\n".join(named) + "\n", encoding="utf-8")
        args.extend(["--lcov", report])
        key = json.dumps(["lcov", TEST, case], separators=(",", ":")).encode()
        expected[hashlib.sha256(key).hexdigest()] = [line]

    stamp = cli("impact", *args, "--capture")["fingerprint"]
    result = cli("impact", *args, "--recording", stamp)
    check(result["revision"] == "snapshot-matched" and result["recommendation"] == "full-suite", result)
    file, = result["files"]
    check(file["focus"] == "db.mjs" and file["lines"] == [2, 5, 8] and file["unattributed"] == [8], file)
    check(len(file["cases"]) == 2 and {c["id"]: c["lines"] for c in file["cases"]} == expected, file)
    with (root / "coverage/read.info").open("a", encoding="utf-8") as out:
        out.write("# changed after capture\n")
    run("node", CLI, "impact", "--project", ".", *args, "--recording", stamp, reject=True)
    print("Controlled fixture: 2 HTTP-to-SQL paths, 2 unmatched requests, import graph OK.")
    print("Symbol trace:", "both directions OK" if python else "SKIPPED (DEVCORE_TEST_PYTHON unset)")
    print("Node LCOV: 2 isolated case links, 1 uncovered line, altered report rejected.")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="devcore-field17-") as directory:
        verify(Path(directory).resolve())
