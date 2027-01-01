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


def size_table(rows):
    """Report top-three hits by holdout size. paired.read_rows aligns the modes."""
    modes = ("baseline", "regular", "expanded", "repowise")
    bands = ((2, "2"), (5, "3–5"), (10, "6–10"), (24, "11–24"), (96, "25–96"), (None, "97+"))
    totals = {label: [0] * (2 + len(modes)) for _, label in bands}
    for row in rows:
        scores = row["scores"]
        for index, (queries, *_rest) in enumerate(scores["regular"]):
            label = next(name for end, name in bands if end is None or queries <= end)
            bucket = totals[label]
            bucket[0] += 1
            bucket[1] += queries
            for column, mode in enumerate(modes, start=2):
                bucket[column] += scores[mode][index][3]
    totals["All"] = list(map(sum, zip(*totals.values(), strict=True)))
    lines = [
        "| Eligible files | Commits | Queries | 1.4 hits | 1.6 hits | Expanded hits | Repowise hits | 1.6 minus Repowise |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for label, counts in totals.items():
        delta = counts[3] - counts[5]
        lines.append(f"| {label} | " + " | ".join(map(str, counts)) + f" | {delta:+d} |")
    return "\n".join(lines)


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
    parser.add_argument("--by-size", action="store_true", help="Print top-three hit counts by change size (default DE)")
    args = parser.parse_args()
    if args.by_size and args.json:
        parser.error("--by-size prints a Markdown table, use --json with --sample alone")
    groups = datasets()
    if args.by_size:
        print(size_table(groups[args.sample or "DE"]))
    elif args.sample:
        result = paired.analyze(groups[args.sample])
        if args.sample != "C":
            result["regular_diagnostics"] = misses(groups[args.sample])
        print(json.dumps(result, indent=2) if args.json else paired.markdown(result))
    else:
        report = (HERE / "RELEASE_16.md").read_text(encoding="utf-8")
        require(size_table(groups["DE"]) in report, "Change-size report differs from the frozen scores")
        print("Verified earlier baseline, paired reference, 12 replayed and 24 new Git histories.")
