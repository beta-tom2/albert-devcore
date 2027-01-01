"""25 distinct Git patches per language, scored against a separate uninstrumented full run."""
import hashlib
import json
import os
from pathlib import Path
import statistics
import sys
import tempfile
import time

from history import environment
from run import DEVCORE, command

TOOLS = Path(os.environ["IMPACT_TOOLS"])
CASES = range(6)
TEST = {"go": "routes_test.go", "jest": "routes.test.js",
        "pytest": "test_routes.py", "junit": "tests/RoutesTest.java"}
EXT = {"go": "go", "pytest": "py", "jest": "js", "junit": "java"}


def source(runner, group):
    name = ["Alpha", "Beta"][group]
    code = {"go": ["package rates"], "junit": ["class " + name + " {"]}.get(runner, [])
    lines = {}
    calls = []
    for fn in range(5):
        number = group * 5 + fn
        label = f"route{number}"
        prefix = {"go": "", "pytest": name + ".", "junit": name + ".", "jest": name + "."}[runner]
        calls.append(prefix + label + "(n)")
        code.append({"pytest": f"def {label}(n):",
                     "jest": f"exports.{label} = (n) => {{",
                     "go": f"func {label}(n int) int {{\n  switch n {{",
                     "junit": f"  static int {label}(int n) {{"}[runner])
        for branch in range(7):
            # One uncovered branch per function. Values uniquely identify the executed statement.
            key = (branch + number) % 6 if branch < 6 else 6
            marker = 1000 + number * 10 + branch
            if runner == "go":
                code.append(f"  case {key}: return {marker}")
            else:
                code.append(f"    if n == {key}:" if runner == "pytest" else f"    if (n == {key})")
                code.append(f"        return {marker}" + ("" if runner == "pytest" else ";"))
            lines[marker] = len("\n".join(code).splitlines())
        code.append({"go": "  }\n  return -1\n}", "pytest": "    return -1",
                     "junit": "    return -1;\n  }", "jest": "    return -1;\n};"}[runner])
    if runner == "junit":
        code.append("}")
    return name + "." + EXT[runner], "\n".join(code) + "\n", lines, calls


def tests(runner, calls):
    values = ", ".join(calls)
    if runner == "jest":
        return f"""const Alpha = require('./Alpha'), Beta = require('./Beta');
test.each([0,1,2,3,4,5])('route-%i', n => {{
  const values = [{values}];
  expect(Math.min(...values)).toBeGreaterThan(0);
  require('fs').writeFileSync('coverage/out' + n, values.join(' '));
}});
"""
    if runner == "pytest":
        return f"""import Alpha, Beta, pytest
from pathlib import Path
@pytest.mark.parametrize('n', range(6))
def test_route(n):
    values = [{values}]
    assert min(values) > 0
    Path(f'coverage/out{{n}}').write_text(' '.join(map(str, values)))
"""
    if runner == "junit":
        methods = "\n".join(f"    @Test void route{i}() throws Exception {{ run({i}); }}" for i in CASES)
        return f"""import java.nio.file.*;
import org.junit.jupiter.api.Test;
class RoutesTest {{
    void run(int n) throws Exception {{
        int[] values = {{{values}}};
        StringBuilder text = new StringBuilder();
        for (int v : values) {{
            if (v <= 0) throw new AssertionError();
            text.append(v).append(" ");
        }}
        Files.writeString(Path.of("coverage/out" + n), text);
    }}
{methods}
}}
"""
    return f"""package rates
import ("testing"; "fmt"; "os")
func TestRoutes(t *testing.T) {{
  for n:=0; n<6; n++ {{
    t.Run(fmt.Sprint(n), func(t *testing.T) {{
      values := []int{{{values}}}
      text := ""
      for _, v := range values {{
        if v <= 0 {{ t.Fatal(v) }}
        text += fmt.Sprint(v) + " "
      }}
      if err := os.WriteFile("coverage/out" + fmt.Sprint(n), []byte(text), 0600); err != nil {{ t.Fatal(err) }}
    }})
  }}
}}
"""


def native(runner, run, repo, i=None):
    """Run all test cases with no instrumentation, or just one with coverage."""
    report = "coverage/native" + str(i)
    if runner == "pytest":
        py = TOOLS / "venv/bin/python"
        if i is None:
            run(py, "-m", "pytest", "-q")
        else:
            run(py, "-m", "coverage", "run", "-m", "pytest", "-q", f"test_routes.py::test_route[{i}]")
            run(py, "-m", "coverage", "json", "-o", report)
    elif runner == "jest":
        base = [TOOLS / "node_modules/.bin/jest", "--config", "{}", "--runInBand", "--no-cache"]
        if i is None:
            run(*base)
        else:
            run(*base, "-t", f"^route-{i}$", "--coverage", "--coverageReporters=json", "--coverageDirectory", report)
            report += "/coverage-final.json"
    elif runner == "go":
        if i is None:
            run("go", "test", "-count=1", ".")
        else:
            run("go", "test", "-count=1", "-run", f"^TestRoutes$/^{i}$", "-coverprofile="+report, ".")
    else:
        jar = TOOLS / "junit.jar"
        base = ["-jar", jar, "execute", "--class-path", "build", "--fail-if-no-tests"]
        if i is None:
            run("javac", "--release", "17", "-g", "-cp", jar, "-d", "build", "Alpha.java", "Beta.java", TEST[runner])
            run("java", *base, "--select-class", "RoutesTest")
        else:
            data = report + ".exec"
            run("java", f"-javaagent:{TOOLS}/agent.jar=destfile={data},includes=Alpha:Beta",
                *base, "--select-method", f"RoutesTest#route{i}")
            run("java", "-jar", TOOLS / "cli.jar", "report", data,
                "--classfiles", "build/Alpha.class", "--classfiles", "build/Beta.class", "--xml", report)
    expected = set(CASES if i is None else [i])
    paths = list((repo / "coverage").glob("out*"))
    if {int(p.name[3:]) for p in paths} != expected:
        raise ValueError(f"{runner} did not run exactly the requested cases")
    markers = {int(p.name[3:]): set(map(int, p.read_text().split())) for p in paths}
    for path in paths:
        path.unlink()
    return markers, report


def patches():
    for i in range(10):
        yield [1000 + i * 10 + i % 6], False
    for i in range(5):
        yield [1000 + i * 10 + 1, 1000 + i * 10 + 4], False
    for i in range(5):
        yield [1000 + i * 10 + 3, 1050 + i * 10 + 5], False
    for i in range(4):
        yield [1050 + i * 10 + 2], True
    yield [1096], False


def measure(runner, root):
    env = environment(root / "profile")
    repo = root / "repo"
    repo.mkdir()
    def run(*cmd):
        return command(repo, env, *cmd)
    def commit():
        run("git", "add", ".")
        run("git", "-c", "user.name=Demo", "-c", "user.email=demo@example.invalid", "commit", "-qm", "Fixture")
        return run("git", "rev-parse", "HEAD")

    run("git", "init", "--quiet", "--initial-branch=main", "--template=")
    modules = [source(runner, n) for n in range(2)]
    locations = {key: (name, line) for name, _, lines, _ in modules for key, line in lines.items()}
    (repo / TEST[runner]).parent.mkdir(exist_ok=True)
    (repo / TEST[runner]).write_text(tests(runner, modules[0][3]+modules[1][3]))
    if runner == "go":
        (repo / "go.mod").write_text("module example.org/rates\n\ngo 1.21\n")
    # Distinct source trees. Queries compare each saved tree directly to the same HEAD.
    bases = []
    for ids, shift in patches():
        for name, current, _, _ in modules:
            for marker in ids:
                if locations[marker][0] == name:
                    current = current.replace(f"return {marker}", f"return {marker+100}")
                    if shift:
                        current = "\n".join(["", ""]+[current])
            (repo / name).write_text(current)
        bases.append((commit(), ids))
    for name, current, _, _ in modules:
        (repo / name).write_text(current)
    commit()
    (repo / "coverage").mkdir()
    oracle, _ = native(runner, run, repo)
    if any(len(markers) != 10 or not markers.issubset(locations) for markers in oracle.values()):
        raise ValueError("Invalid runtime witness")
    args = [sys.executable, "-B", Path(__file__).with_name("impact_native.py").resolve(), runner, "--test", TEST[runner]]
    for name, *_ in modules:
        key = str(repo / name) if runner == "jest" else ("example.org/rates/" if runner == "go" else "") + name
        args += ["--source", name+"="+key]
    cases = {}
    for i in CASES:
        observed, report = native(runner, run, repo, i)
        if observed[i] != oracle[i]:
            raise ValueError("Instrumented run changed test behavior")
        case = f"route[{i}]"
        args += ["--case", case+"="+report]
        cases[i] = hashlib.sha256(json.dumps([runner, TEST[runner], case], separators=(",", ":")).encode()).hexdigest()
    data = run(*args)
    (repo / "coverage/cases.json").write_text(data)
    if os.environ.get("IMPACT_NATIVE_ONLY") == "1":
        for i, record in enumerate(json.loads(data)["runs"]):
            observed = {(row["path"], n) for row in record["files"] for n in row["lines"]}
            expected = {locations[key] for key in oracle[i]}
            if observed.intersection(locations.values()) != expected:
                raise ValueError(f"{runner} native conversion differs for {i}: {observed} vs {expected}")
        print("IMPACT16 native verification", runner, "passed")
        return
    scores = dict(patches=0, expected=0, missed=0, false=0, staleRejected=0)
    times = []
    for sha, ids in bases:
        cmd = ["node", DEVCORE, "impact", "--project", ".", "--base", sha, "--cases", "coverage/cases.json", "--json"]
        paths = {locations[key][0] for key in ids}
        for path in sorted(paths):
            cmd += ["--focus", path]
        token = json.loads(run(*cmd, "--capture"))["fingerprint"]
        before = time.monotonic()
        result = json.loads(run(*cmd, "--recording", token))
        times.append(round((time.monotonic()-before)*1000, 1))
        if result["revision"] != "snapshot-matched" or result["truncated"]:
            raise ValueError("Unexpected revision state")
        files = result.get("files", [result])
        if {f["focus"] for f in files} != paths:
            raise ValueError("Wrong files for patch")
        expected = {(*locations[key], cases[i]) for i in CASES for key in ids if key in oracle[i]}
        actual = {(f["focus"], n, c["id"]) for f in files for c in f.get("cases", []) for n in c["lines"]}
        for f in files:
            if sorted(f["lines"]) != sorted(locations[k][1] for k in ids if locations[k][0] == f["focus"]):
                raise ValueError("Missed diff line")
        scores["patches"] += 1
        scores["expected"] += len(expected)
        scores["missed"] += len(expected - actual)
        scores["false"] += len(actual - expected)
    (repo / "coverage/cases.json").write_text(data + "\n")
    try:
        run(*cmd, "--recording", token)
    except RuntimeError as err:
        if "mismatch" not in str(err).lower():
            raise
        scores["staleRejected"] += 1
    scores["median_ms"] = statistics.median(times)
    scores["p95_ms"] = sorted(times)[23]
    print("IMPACT16", json.dumps({"runner": runner, **scores}), flush=True)
    if scores["missed"] or scores["false"] or not scores["staleRejected"]:
        raise ValueError("Unexpected case attribution or stale recording accepted")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="devcore-impact-") as work:
        measure(sys.argv[1], Path(work))
