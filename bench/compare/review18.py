"""Audit 1.8 Git results offline. --sample HI reports paired intervals against Repowise."""
import argparse
import json
import re
import sys
sys.dont_write_bytecode = True
import paired
import review17
from review14 import HERE, read, require, source
from review17 import MODES, select


def manifest(name):
    entries = json.loads((HERE / name).read_text(encoding="utf-8"), object_pairs_hook=paired.unique_keys)
    require(entries and len({p["project"].casefold() for p in entries}) == len(entries), "Duplicate or empty manifest")
    for p in entries:
        require(type(p.get("window", 200)) is int and p.get("window", 200) == 200, "Unexpected window")
        require(p["group"] in ("single", "mono") and p["train"] != p["tip"]
                and all(re.fullmatch(r"[a-f0-9]{40}", p[k]) for k in ("train", "tip")), "Invalid pin")
    return entries


def check_replay(rows, originals):
    """Recover the previous rare reference only after verifying the same tests and baseline."""
    require(len(rows) == len(originals) == 24, "Incomplete FG replay")
    for row, old in zip(rows, originals, strict=True):
        require(all(row[k] == old[k] for k in ("project", "group", "train", "tip", "window", "commits")),
                "Different FG experiment")
        require(row["scores"]["baseline"] == old["scores"]["regular"], "1.7 scores differ")
        require(row["scores"]["repowise"] == old["scores"]["repowise"], "Reference differs")
        require(row["rare"]["baseline"] == old["rare"]["regular"], "1.7 rare subset differs")
        ref = old["rare"]["repowise"]
        require(row["rare"].setdefault("repowise", ref) == ref, "Rare reference differs")


def check_rows(rows, seen):
    for row in rows:
        require(set(row["scores"]) == set(MODES), "Unexpected modes")
        require(not seen.intersection(row["commits"]), "Repeated test commit")
        seen.update(row["commits"])
        require(set(row["diagnostics"]) == {"baseline", "regular"}, "Missing diagnostics")
        for mode, counts in row["diagnostics"].items():
            values = row["scores"][mode]
            require(all(type(n) is int and n >= 0 for n in counts.values())
                    and sum(counts.values()) == sum(v[0] for v in values)
                    and counts.get("hit", 0) == sum(v[3] for v in values), "Inconsistent diagnostics")
    review17.rare_summary(rows, False)


def check_mass(rows, pins):
    lookup = {p["project"]: p for p in pins}
    require(len(rows) == len(pins) == len(lookup) and set(lookup) == {r["project"] for r in rows},
            "Missing or unexpected mass project")
    for row in rows:
        pin = lookup[row["project"]]
        require(all(row[k] == pin[k] for k in ("train", "tip", "group"))
                and row["window"] == pin.get("window", 200) and len(row["commits"]) <= row["window"],
                "Mass revision or window mismatch")
        require(any(s[0] >= 97 for s in row["scores"]["regular"]), "No mass event in enriched window")


def check_sizes(rows, pins):
    lookup = {p["project"]: p for p in pins}
    for row in rows:
        pin = lookup[row["project"]]
        sizes = [v[0] for v in row["scores"]["regular"]]
        large = [n for n in sizes if n >= 97]
        stats = dict(events=len(sizes), queries=sum(sizes), large=len(large), mass_queries=sum(large))
        for key, value in stats.items():
            require(pin.get(key, value) == value, "Event counts differ from metadata for " + row["project"])


def datasets():
    pins = manifest("review-git18.json")
    require(len(pins) >= 24, "Incomplete holdout manifest")
    mass = manifest("mass-git18.json")
    old = {r["project"].casefold() for name in ("pilot", "cohort", "forecast", "confirm", "review-git16", "review-git17")
           for r in source(name + ".json")}
    commits = set()
    for name in ["field"] + ["group-" + c for c in "abcdefg"]:
        with (HERE / (name + "-results.jsonl")).open(encoding="utf-8") as lines:
            for line in lines:
                row = json.loads(line)
                old.add(row["project"].casefold())
                commits.update(row["commits"])
    old.update(p["project"].casefold() for p in mass)
    require(not old.intersection(p["project"].casefold() for p in pins), "Overlapping holdout manifest")
    groups = {"FG": read("replay-fg18.jsonl"), "MASS": read("mass-results.jsonl")}
    prior = sorted(read("group-f-results.jsonl") + read("group-g-results.jsonl"),
                   key=lambda r: r["project"].casefold())
    check_replay(groups["FG"], prior)
    check_rows(groups["FG"], set())
    check_mass(groups["MASS"], mass)
    check_sizes(groups["MASS"], mass)
    check_rows(groups["MASS"], commits)
    # Select reserves in manifest order, separately by structure. No performance input.
    slots = [{k: p[k] for k in ("project", "group", "train", "tip")} for p in pins]
    reserves, replacements = slots[24:], {}
    for key, start in (("H", 0), ("I", 12)):
        rows = read("group-" + key.lower() + "-results.jsonl")
        replacements.update(select(rows, slots[start:start+12], reserves))
        check_sizes(rows, pins)
        check_rows(rows, commits)
        groups[key] = rows
    groups["HI"] = sorted(groups["H"] + groups["I"], key=lambda r: r["project"].casefold())
    return groups, replacements


def analyze(rows, sample, full=True):
    require(rows, "No projects in the selected sample")
    result = review17.analyze(rows, sample, full)
    result["replay"] = sample == "FG"
    small = []
    for row in rows:
        ix = [i for i, score in enumerate(row["scores"]["regular"]) if score[0] <= 5]
        if ix:
            small.append(dict(commits=[row["commits"][i] for i in ix],
                              scores={m: [values[i] for i in ix] for m, values in row["scores"].items()}))
    result["slices"] = {"2–5": review17.describe(small) if small else None,
                        "97+": result["by_size"].get("97+")}
    if full:
        checks = result["gate"]["checks"]
        checks["fresh"] = sample in ("H", "I", "HI")
        checks["complete_cohort"] = checks["fresh"] and len(rows) == (24 if sample == "HI" else 12)
        result["gate"]["passed"] = all(checks.values())
    return result


def markdown(result, sizes):
    title = {"FG": "FG development replay", "MASS": "Enriched large-change sample"}.get(
        result["sample"], "Holdout " + result["sample"])
    data = dict(result)
    if sizes and result["slices"]["2–5"]:
        data["by_size"] = {"2–5 combined": result["slices"]["2–5"], **result["by_size"]}
    return "## " + title + "\n" + review17.markdown(data, sizes).split("\n", 1)[1]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample", choices=["FG", "H", "I", "HI", "MASS"])
    parser.add_argument("--group", choices=["single", "mono"])
    parser.add_argument("--summary", action="store_true", help="Skip bootstrap")
    parser.add_argument("--by-size", action="store_true", help="Group by eligible change size, skip bootstrap")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    groups, substitutions = datasets()
    if not any(vars(args).values()):
        print("Verified 24 FG replays, 24 independent histories and", len(groups["MASS"]), "enriched windows.", substitutions)
    else:
        key = args.sample or "HI"
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        if key in ("H", "I", "HI"):
            data["holdout_replacements"] = substitutions
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
