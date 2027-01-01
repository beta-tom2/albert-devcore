"""Audit default 1.13 Git rankings offline. Only AA and AB can pass independently."""
import argparse
import json
import sys

sys.dont_write_bytecode = True
import final111
import final112
import review111 as audit
from review14 import require, source
from review110 import read
from review112 import check_rows, exclude_previous

FRESH = ("AA", "AB", "AABB")
REPLAYS = ("XY", *final112.REPLAYS)
PER_GROUP = 12


def manifest():
    return final111.manifest("review-git113.json", per_group=PER_GROUP)


def exclusions(pins):
    seen = exclude_previous(pins, final112.exclusions(pins), final112.manifest(), final112.FRESH[:2])
    # Explicit names keep this audit reproducible when future studies add new manifests.
    history = ("pilot", "cohort", "forecast", "confirm", "review-git16", "review-git17", "mass-git18",
               "review-git18", "confirm-git18", "review-git19", "confirm-git19", "review-git110",
               "review-git111", "confirm-git111", "review-git112", "confirm-git112")
    owners = {final111.owner(p) for name in history for p in source(name + ".json")}
    owners.update(final111.owner(r) for r in read("field-results.jsonl"))
    require(not owners.intersection(final111.owner(p) for p in pins), "Previously selected owner")
    return seen


def holdout(groups, pins, seen):
    # Consume the next unused reserve in the same stratum across both cohorts.
    size = 2*PER_GROUP
    reserves = {g: iter([p for p in pins[2*size:] if p["group"] == g]) for g in ("single", "mono")}
    replacements = {}
    for i, sample in enumerate(FRESH[:2]):
        rows = read(f"group-{sample.lower()}-results.jsonl")
        check_rows(rows, seen)
        present = {row["project"]: row for row in rows}
        require(len(present) == size, "Incomplete cohort")
        for pin in pins[i*size:(i+1)*size]:
            if pin["project"] not in present:
                reserve = next(reserves[pin["group"]], None)
                require(reserve and reserve["project"] in present, "Expected next eligible reserve")
                replacements[pin["project"]] = reserve["project"]
                pin = reserve
            row = present[pin["project"]]
            require(all(row[k] == pin[k] for k in ("group", "train", "tip")) and row["window"] == 200,
                    "Revision or window mismatch")
        audit.review18.check_sizes(rows, pins)
        groups[sample] = rows
    a, b, pooled = FRESH
    groups[pooled] = sorted(groups[a] + groups[b], key=lambda row: row["project"].casefold())
    return replacements


def datasets(*, replays_only=False):
    prior, _ = final112.datasets()
    groups, replacements = {}, {}
    for key in REPLAYS:
        rows = read(f"replay-{key.lower()}113.jsonl")
        audit.check_replay(rows, prior[key], version="1.12")
        check_rows(rows, set())
        groups[key] = rows
    if not replays_only:
        pins = manifest()
        replacements = holdout(groups, pins, exclusions(pins))
    return groups, replacements


def first_changes(rows):
    """Track individual switches and net project changes vs 1.12 in each eligible slice."""
    switches = {key: dict(gained=0, lost=0) for key in ("All", "2", "3–5", "2–5")}
    changes = {key: dict(gained=0, lost=0, tied=0) for key in switches}
    for row in rows:
        net = {}
        for (n, *_), (gained, lost) in zip(row["scores"]["regular"], row["switches"], strict=True):
            labels = ("All",)
            if n <= 5:
                labels += ("2" if n == 2 else "3–5", "2–5")
            for label in labels:
                switches[label]["gained"] += gained
                switches[label]["lost"] += lost
                net[label] = net.get(label, 0) + gained - lost
        for label, delta in net.items():
            direction = "gained" if delta > 0 else "lost" if delta < 0 else "tied"
            changes[label][direction] += 1
    return switches, changes


def analyze(rows, sample, full=True):
    require(sample in FRESH + REPLAYS, "Unknown sample")
    data = audit.analyze(rows, sample, full, cohorts=FRESH[:2], baseline="112", per_group=PER_GROUP)
    data["replay"] = sample in REPLAYS
    parts = audit.split_sizes(rows)
    for label, prefix in (("2", "two"), ("3–5", "three_five")):
        data[prefix + "_first_vs_112"] = audit.first_gain(parts[label], data["by_size"].get(label), full)
    if full:
        for label in ("2", "3–5", "2–5"):
            if parts[label]:
                summary = data["slices" if label == "2–5" else "by_size"][label]
                for mode, bounds in audit.intervals(parts[label]).items():
                    summary["modes"][mode]["ci95_pp"] = bounds
    data["switches"], data["project_changes"] = first_changes(rows)
    data["three_five_leave_one_out"] = audit.leave_one_out(parts["3–5"])
    return data


def markdown(data, sizes):
    lines = [audit.markdown(data, sizes, version="1.13", baseline="1.12", cohorts=FRESH[:2]), "",
             "First hits and net project changes vs 1.12 among eligible projects", "",
             "| Files | Hits gained | Hits lost | Projects up | Projects down | Projects tied |",
             "| --- | ---: | ---: | ---: | ---: | ---: |"]
    for label, hits in data["switches"].items():
        counts = data["project_changes"][label]
        lines.append(f"| {label} | {hits['gained']} | {hits['lost']} | {counts['gained']} | "
                     f"{counts['lost']} | {counts['tied']} |")
    if "gate" in data and data["slices"]["2–5"]:
        lines.extend(["", "Paired differences vs Repowise by change size with 95% intervals (pp)", "",
                      "| Files | Mode | Top 3 / commit | Top 3 / query | First | Answered |",
                      "| --- | --- | ---: | ---: | ---: | ---: |"])
        for label in ("2", "3–5", "2–5"):
            part = data["by_size"].get(label) or data["slices"].get(label)
            if part:
                for mode in ("baseline", "regular"):
                    entry = part["modes"][mode]
                    values = [f"{entry['delta_pp'][m]:+.2f} [{lo:+.2f}, {hi:+.2f}]"
                              for m, (lo, hi) in entry["ci95_pp"].items()]
                    lines.append(f"| {label} | {mode} | " + " | ".join(values) + " |")
    gaps = [entry["delta_pp"] for entry in data["three_five_leave_one_out"].values()]
    if gaps:
        lines.extend(["", "3–5 files vs Repowise when omitting one eligible project at a time (pp)", ""])
        for name in audit.METRICS:
            values = [gap[name] for gap in gaps]
            lines.append(f"- {name} {min(values):+.2f} to {max(values):+.2f}")
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample", choices=FRESH + REPLAYS)
    parser.add_argument("--group", choices=["single", "mono"])
    parser.add_argument("--summary", action="store_true", help="Skip bootstrap")
    parser.add_argument("--by-size", action="store_true", help="Group by eligible change size, skip bootstrap")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    key = args.sample or FRESH[-1]
    groups, substitutions = datasets(replays_only=key in REPLAYS)
    if not any(vars(args).values()):
        count = sum(len(groups[k]) for k in REPLAYS)
        print(f"Verified {len(groups[key])} fresh histories and {count} separate 1.12 replays.", substitutions)
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        present = {r["project"] for r in selected}
        data["holdout_replacements"] = {k: v for k, v in substitutions.items() if v in present}
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
