"""Audit 1.8 Git results offline. --sample JK reports paired intervals against Repowise."""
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


def check_replay(rows, originals, baseline='regular'):
    """Recover the previous rare reference only after verifying the same tests and baseline."""
    require(rows and len(rows) == len(originals) and (baseline == "baseline" or len(rows) == 24), "Incomplete replay")
    for row, old in zip(rows, originals, strict=True):
        require(all(row[k] == old[k] for k in ("project", "group", "train", "tip", "window", "commits")),
                "Different replay experiment")
        require(row["scores"]["baseline"] == old["scores"][baseline], "1.7 scores differ")
        require(row["scores"]["repowise"] == old["scores"]["repowise"], "Reference differs")
        require(row["rare"]["baseline"] == old["rare"][baseline], "1.7 rare subset differs")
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


def holdout(groups, pair, pins, commits, suffix=""):
    """Select reserves in manifest order, separately by structure. No performance input."""
    require(len(pins) >= 24, "Incomplete holdout manifest")
    slots = [{k: p[k] for k in ("project", "group", "train", "tip")} for p in pins]
    reserves, replacements = slots[24:], {}
    for i, key in enumerate(pair):
        rows = read("group-" + key.lower() + "-results.jsonl")
        replacements.update(select(rows, slots[12*i:12*i+12], reserves))
        check_sizes(rows, pins)
        check_rows(rows, commits)
        groups[key + suffix] = rows
    groups[pair + suffix] = sorted(groups[pair[0] + suffix] + groups[pair[1] + suffix],
                                   key=lambda r: r["project"].casefold())
    return replacements


def datasets(*, candidate_only=False, replays_only=False):
    pins = manifest("review-git18.json")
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
    groups = {"FGRC": read("replay-fg18rc.jsonl"), "MASSRC": read("mass-rc-results.jsonl")}
    prior = sorted(read("group-f-results.jsonl") + read("group-g-results.jsonl"),
                   key=lambda r: r["project"].casefold())
    check_replay(groups["FGRC"], prior)
    check_rows(groups["FGRC"], set())
    check_mass(groups["MASSRC"], mass)
    check_sizes(groups["MASSRC"], mass)
    check_rows(groups["MASSRC"], commits)
    replacements = holdout(groups, "HI", pins, commits, "RC")
    if candidate_only:
        return groups, replacements

    # These windows are now development data. Lock both competing baselines to
    # their original counts and carry over the same Repowise rare-file subset.
    for key, path in (("FG", "replay-fg18.jsonl"), ("HI", "replay-hi18.jsonl"), ("MASS", "mass-results.jsonl")):
        rows = read(path)
        check_replay(rows, groups[key + "RC"], baseline="baseline")
        check_rows(rows, set())
        groups[key] = rows
    for key in ("H", "I"):
        projects = {r["project"] for r in groups[key + "RC"]}
        groups[key] = [r for r in groups["HI"] if r["project"] in projects]
    if not replays_only:
        confirm = manifest("confirm-git18.json")
        old.update(p["project"].casefold() for p in pins)
        require(not old.intersection(p["project"].casefold() for p in confirm), "Overlapping confirmation manifest")
        replacements.update(holdout(groups, "JK", confirm, commits))
    return groups, replacements


def candidate_datasets():
    return datasets(candidate_only=True)


def analyze(rows, sample, full=True):
    require(rows, "No projects in the selected sample")
    result = review17.analyze(rows, sample, full)
    result["candidate"] = sample.endswith("RC")
    result["replay"] = sample in ("FGRC", "FG", "H", "I", "HI", "MASS")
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
        checks["fresh"] = sample in ("J", "K", "JK")
        checks["complete_cohort"] = checks["fresh"] and len(rows) == (24 if sample == "JK" else 12)
        result["gate"]["passed"] = all(checks.values())
    return result


def markdown(result, sizes):
    sample = result["sample"].removesuffix("RC")
    title = ("Candidate 1" if result["candidate"] else "DevCore 1.8") + " · " + sample
    if sample == "MASS":
        title += " enriched sample"
    title += " replay" if result["replay"] else " original evaluation"
    data = dict(result)
    if sizes and result["slices"]["2–5"]:
        data["by_size"] = {"2–5 combined": result["slices"]["2–5"], **result["by_size"]}
    return "## " + title + "\n" + review17.markdown(data, sizes).split("\n", 1)[1]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample", choices=["FG", "H", "I", "HI", "MASS", "J", "K", "JK",
                                             "FGRC", "HRC", "IRC", "HIRC", "MASSRC"])
    parser.add_argument("--group", choices=["single", "mono"])
    parser.add_argument("--summary", action="store_true", help="Skip bootstrap")
    parser.add_argument("--by-size", action="store_true", help="Group by eligible change size, skip bootstrap")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    key = args.sample or "JK"
    groups, substitutions = datasets(candidate_only=key.endswith("RC"), replays_only=key in ("FG", "H", "I", "HI", "MASS"))
    if not any(vars(args).values()):
        print("Verified both candidates, 48 FG/HI replays, 24 fresh JK histories and", len(groups["MASS"]), "enriched windows.", substitutions)
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        if key not in ("FG", "FGRC", "MASS", "MASSRC"):
            data["holdout_replacements"] = substitutions
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
