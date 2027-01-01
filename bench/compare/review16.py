"""Check Git measurements offline. Use --sample D, E or DE for paired intervals."""
import argparse
import json
from pathlib import Path
import sys
sys.dont_write_bytecode = True
import paired
from review14 import datasets as earlier, source, read, require, verify

HERE = Path(__file__).resolve().parent


def misses(rows):
    by_key = dict(blocked=0,no_edit=0,empty=0,outside=0,other=0,hits=0)
    for row in rows:
        for reason,count in row['diagnostics']['regular'].items():
            if reason == 'hit':
                key='hits'
            elif reason.startswith('filtered-'):
                key='blocked'
            elif reason in ('empty-no-seed-edits', 'empty-no-history'):
                key='no_edit'
            elif reason.startswith('empty-'):
                key='empty'
            elif reason=='recurring-outside-top3':
                key='outside'
            elif reason=='no-listed-match':
                key='other'
            else:
                raise ValueError(reason)
            by_key[key] += count
    return by_key


def datasets():
    old = earlier()
    replay = read("replay-c16.jsonl")
    require(len(replay) == len(old["C"]), "Incomplete C replay")
    for item, original in zip(replay, old["C"], strict=True):
        require(all(item[key] == original[key] for key in ("project", "train", "tip", "window", "group", "commits")),
                "Different C experiment")
        require(item["scores"]["baseline"] == original["scores"]["regular"], "1.4 replay differs")
        require(item["scores"]["repowise"] == original["scores"]["repowise"], "Reference differs")
    groups = {"C": replay}
    seen = {r["project"].casefold() for rows in old.values() for r in rows}
    seen.update(r["project"].casefold() for name in ("pilot.json", "cohort.json") for r in source(name))
    with (HERE / "field-results.jsonl").open(encoding="utf-8") as src:
        seen.update(json.loads(row)["project"].casefold() for row in src)
    manifest = source("review-git16.json")
    for name, start in (("D", 0), ("E", 12)):
        rows = verify(read(f"group-{name.lower()}-results.jsonl"), manifest[start:start+12])
        for r in rows:
            key = r["project"].casefold()
            require(key not in seen, "Previously measured project "+key)
            seen.add(key)
            require(set(r["scores"]) == {"baseline","regular","moves","expanded","repowise"}, "Unexpected modes")
        assert_count = sum(misses(rows).values())
        require(assert_count == paired.describe(rows)["queries"], "Unclassified query")
        groups[name] = rows
    groups["DE"] = sorted(groups["D"]+groups["E"], key=lambda r:r["project"].casefold())
    return groups


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample", choices=["C","D","E","DE"])
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    groups = datasets()
    if args.sample:
        result = paired.analyze(groups[args.sample])
        if args.sample != "C":
            result["regular_diagnostics"] = misses(groups[args.sample])
        print(json.dumps(result, indent=2) if args.json else paired.markdown(result))
    else:
        print("Verified earlier baseline, paired reference, 12 replayed and 24 new Git histories.")
