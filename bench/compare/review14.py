"""Recompute paired results offline and check alignment of all 1.4 scores."""
import argparse
import json
from pathlib import Path
import sys
sys.dont_write_bytecode = True
import paired
from service_cases import DIGEST

HERE = Path(__file__).resolve().parent


def read(name):
    with (HERE / name).open(encoding="utf-8") as src:
        return paired.read_rows(src)


def source(name):
    return json.loads((HERE / name).read_text(encoding="utf-8"))


def require(test, message):
    if not test:
        raise ValueError(message)


def verify(rows, manifest):
    lookup = {item["project"]: item for item in manifest}
    require(len(rows) == 12 and len(lookup) == 12, "Expected 12 unique projects")
    require(sum(r["group"] == "mono" for r in rows) == 6, "Expected 6 monorepos")
    for row in rows:
        key = row["project"]
        require(key in lookup and all(row[k] == v for k,v in lookup[key].items()), "Revision mismatch "+key)
        require(row["window"] == 200 and len(row["commits"]) <= 200, "Unexpected window")
        for mode, counts in row["diagnostics"].items():
            require(sum(counts.values()) == sum(v[0] for v in row["scores"][mode]), "Inconsistent query count")
            require(counts.get("hit",0) == sum(v[3] for v in row["scores"][mode]), "Inconsistent hits")
    return rows


def datasets(include_confirmation=True):
    manifest = source("forecast.json")
    groups = {"A": verify(read("group-a-results.jsonl"),manifest[:12]),
              "B": verify(read("group-b-results.jsonl"),manifest[12:])}
    with (HERE / "moves14-results.jsonl").open(encoding="utf-8") as src:
        extras = [json.loads(s, object_pairs_hook=paired.unique_keys) for s in src]
    lookup = {r["project"]:r for r in extras}
    require(len(extras) == len(lookup) == 24, "Missing or duplicated replay")
    # Keep query order and baseline scores fixed when attaching a replay.
    for row in groups["A"]+groups["B"]:
        replay = lookup[row["project"]]
        require(replay["commits"] == row["commits"] and
                replay["scores"]["regular"] == row["scores"]["regular"], "Replay mismatch")
        require(set(replay["scores"]) == {"regular","expanded","moves"}, "Unexpected replay keys")
        row["scores"].update(replay["scores"])
        paired.validate(row)
    if include_confirmation:
        groups["C"] = verify(read("group-c-results.jsonl"),source("confirm.json")[:12])
    earlier = {r["project"].casefold() for name in ("pilot.json", "cohort.json") for r in source(name)}
    with (HERE / "field-results.jsonl").open(encoding="utf-8") as src:
        earlier.update(json.loads(s)["project"].casefold() for s in src)
    for group in groups.values():
        for row in group:
            key=row["project"].casefold()
            require(key not in earlier, "Repeated project "+key)
            earlier.add(key)
    groups["AB"] = sorted(groups["A"] + groups["B"],key=lambda r:r["project"].casefold())
    return groups


def validate_http():
    scores = source("service-results.json")
    require(scores["fixture"] == DIGEST, "Fixture and stored HTTP results do not match")
    dev,ref = scores["devcore"],scores["repowise"]
    require(dev["heads"] == ref["heads"], "Checkout mismatch")
    for entry in (dev,ref):
        require((entry["positives"], entry["negatives"]) == (100,50), "Unexpected HTTP labels")
        require(round(entry["correct"]/entry["proposed"],6) == entry["precision"], "Incorrect precision")
        require(round(entry["correct"]/entry["positives"],6) == entry["recall"], "Incorrect recall")
    require(dev["stores"]["expected"] == 60 and dev["stores"]["evidence"] >= 54, "Check stores")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sample", choices=["A","B","AB","C","check"], default="check", nargs="?")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    groups = datasets(args.sample in ("C","check"))
    validate_http()
    if args.sample == "check":
        print("Verified 36 histories, paired replay, HTTP checkout IDs and aggregate counts.")
    else:
        result = paired.analyze(groups[args.sample])
        print(json.dumps(result,indent=2) if args.json else paired.markdown(result))
