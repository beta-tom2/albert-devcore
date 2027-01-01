"""Convert isolated coverage reports to DevCore cases. No test discovery or execution."""
import argparse
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

LIMIT = 8 * 1024**2
RUNNERS = ("jest", "vitest", "pytest", "junit", "go")


def lines_for(runner, text):
    """Report source keys are opaque. Never read a file named by a report."""
    result = {}

    def add(key, lines):
        if not key or key in result:
            raise ValueError("Missing or repeated source identity")
        result[key] = sorted(set(lines))
        if any(type(n) is not int or n < 1 for n in result[key]):
            raise ValueError("Bad line number")

    if runner in ("jest", "vitest"):
        for key, entry in json.loads(text).items():
            counts = entry["s"]
            add(key, (s["start"]["line"] for i, s in entry["statementMap"].items() if counts[i] > 0))
    elif runner == "pytest":
        for key, entry in json.loads(text)["files"].items():
            add(key, entry["executed_lines"])
    elif runner == "junit":
        if "<!ENTITY" in text.upper():
            raise ValueError("Entity declarations are unsupported")
        root = ET.fromstring(text)
        for group in root.iter("package"):
            prefix = group.attrib["name"]
            for src in group.findall("sourcefile"):
                key = (prefix + "/" if prefix else "") + src.attrib["name"]
                add(key, (int(x.attrib["nr"]) for x in src.findall("line") if int(x.attrib["ci"]) > 0))
    elif runner == "go":
        header, *rows = text.splitlines()
        if header not in ("mode: set", "mode: count", "mode: atomic"):
            raise ValueError("Unknown Go coverage mode")
        for row in rows:
            found = re.fullmatch(r"(.+):([0-9]+)\.[0-9]+,([0-9]+)\.[0-9]+ ([0-9]+) ([0-9]+)", row)
            if not found:
                raise ValueError("Malformed Go coverage block")
            key, start, end, size, count = found.groups()
            # A multi-line block cannot identify a precise statement line.
            target = result.setdefault(key, set())
            if int(count) and int(size) == 1 and start == end:
                target.add(int(end))
        result = {key: sorted(lines) for key, lines in result.items()}
    else:
        raise ValueError("Unknown runner")
    return result


def convert(runner, test, case, report, sources):
    with Path(report).open("rb") as stream:
        raw = stream.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise ValueError("Oversized input report")
    entries = lines_for(runner, raw.decode("utf-8"))
    return {"runner": runner, "test": test, "id": case,
            "files": [{"path": path, "lines": entries[key]} for path, key in sources.items() if entries[key]]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runner", choices=RUNNERS)
    parser.add_argument("--test", required=True, help="One repository-relative test file")
    parser.add_argument("--source", required=True, action="append", help="repo-path=exact-report-key")
    parser.add_argument("--case", required=True, action="append", help="unique-id=path-to-isolated-report")
    args = parser.parse_args()
    sources = dict(pair.split("=", 1) for pair in args.source)
    cases = dict(pair.split("=", 1) for pair in args.case)
    if len(sources) != len(args.source) or len(cases) != len(args.case):
        raise ValueError("Duplicate source path or case ID")
    if len(set(sources.values())) != len(sources) or len({Path(p).resolve() for p in cases.values()}) != len(cases):
        raise ValueError("Reused source key or coverage report")
    runs = [convert(args.runner, args.test, case, path, sources) for case, path in cases.items()]
    if any(not run["files"] for run in runs):
        raise ValueError("A case has no attributable lines")
    print(json.dumps({"version": 1, "runs": runs}, separators=(",", ":")))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, IndexError, OSError, ET.ParseError):
        sys.exit("Cannot convert. Verify source identities, isolated coverage and formats.")
