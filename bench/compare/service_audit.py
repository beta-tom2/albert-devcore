"""Offline v1.4 fixture and DevCore score checks. Uses Git, Node and the Python standard library."""
import json
import sys

sys.dont_write_bytecode = True
from service_matrix import CASES, DIGEST, measure, summarize

EXPECTED_FIXTURE = "93c627ef2369922ca400c026b6fa25f76c536a34510c316daf14e9761db7ba39"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def matches(template, request):
    path = request.split("?")[0].split("/")
    pattern = template.split("/")
    return len(path) == len(pattern) and all(
        part.startswith((":", "<", "{", "[")) or part == actual
        for part, actual in zip(pattern, path)
    )


def audit_labels():
    require(DIGEST == EXPECTED_FIXTURE, "Fixture changed. Recheck labels and freeze a new comparison.")
    registrations = [c for c in CASES.values() if c.target]
    expected = {}
    for p, case in CASES.items():
        found = [c.target for c in registrations
                 if c.method == case.method and matches(c.pattern, case.request)]
        expected[p] = [case.target] if case.target else []
        require(found == expected[p], f"Overlapping or incorrect label for {p}")
    require(summarize(expected)["correct"] == 100, "Reference-map sanity check failed")
    # A true target plus a decoy is ambiguous, not a hit. Both edges cost precision.
    probe = next(k for k, v in expected.items() if v)
    expected[probe].append("node/decoy.js")
    scores = summarize(expected)
    require((scores["correct"], scores["proposed"]) == (99, 101), "Ambiguity must not earn credit")


def audit_score(report):
    require(report["positives"] == 100 and report["negatives"] == 50, "Missing cases")
    require(report["correct"] * 100 >= 95 * report["proposed"], "Precision below 95%")
    require(report["correct"] >= 90, "Recall below 90%")
    stores = report["stores"]
    require(stores["expected"] == 60 and stores["hits"] >= 54, "Store accuracy below 90%")
    require(stores["evidence"] >= 54, "Too few chains with intermediate evidence")
    require(report["targeted_hits"] == 8 and report["duplicate_sets"] == 4,
            "Duplicate service identity regression")
    require(report["dynamic_abstentions"] == 4, "A computed request received a static target")


if __name__ == "__main__":
    audit_labels()
    data = measure("devcore")
    print(json.dumps({k: v for k, v in data.items() if k not in ("status", "heads")}, sort_keys=True))
    audit_score(data)
