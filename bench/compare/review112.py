"""Audit 1.12 Git rankings offline. Only V and W are fresh cohorts."""
import argparse
import json
import sys

sys.dont_write_bytecode = True
import final111
import review111 as audit
from review14 import require
from review110 import check_shortlist, read

REPLAYS = {"TU": "TU", "RS": "RS2", "PQ": "PQ2", "MASS": "MASS2"}
FRESH = ("V", "W", "VW")


def manifest():
    return final111.manifest("review-git112.json")


def exclusions(pins):
    return exclude_previous(pins, final111.exclusions(pins), final111.manifest(), ("T", "U"))


def exclude_previous(pins, seen, previous, cohorts):
    projects = {p["project"].casefold() for p in previous}
    revisions = {p[k] for p in previous for k in ("train", "tip")}
    require(not projects.intersection(p["project"].casefold() for p in pins), "Previously selected project")
    require(not revisions.intersection(p[k] for p in pins for k in ("train", "tip")), "Previous revision")
    for group in cohorts:
        for row in read(f"group-{group.lower()}-results.jsonl"):
            seen.update(row["commits"])
    return seen


def gain_range(before, after):
    # Reordering can only rescue a previous top-three hit. A new first
    # hit from appending needs BOTH a new answer and a new top-three hit.
    _, answered, first, three = before
    _, answers_now, hits_now, three_now = after
    return max(0, hits_now - first), min(hits_now, three - first + min(answers_now - answered, three_now - three))


def check_rows(rows, seen):
    audit.check_rows(rows, seen, compare=check_shortlist)
    for row in rows:
        switches, scores = row.get("switches"), row["scores"]
        require(isinstance(switches, list) and len(switches) == len(row["commits"]), "Missing first-hit switches")
        for change, before, after in zip(switches, scores["baseline"], scores["regular"], strict=True):
            require(isinstance(change, list) and len(change) == 2 and
                    all(type(n) is int and n >= 0 for n in change), "Invalid first-hit switches")
            gained, lost = change
            low, high = gain_range(before, after)
            require(low <= gained <= high and gained - lost == after[2] - before[2],
                    "Impossible first-hit switches")
        # A rare gain cancelled by an ordinary loss still needs two switches.
        rare = row["rare"]
        ordinary = {m: [sum(column) - r for column, r in zip(zip(*scores[m]), rare[m])]
                    for m in ("baseline", "regular")}
        bounds = [gain_range(part["baseline"], part["regular"]) for part in (rare, ordinary)]
        low, high = map(sum, zip(*bounds))
        require(low <= sum(g for g, _ in switches) <= high, "Switches contradict rare counts")


def holdout(groups, pins, seen, fresh):
    slots = [{k: p[k] for k in ("project", "group", "train", "tip")} for p in pins]
    reserves, replacements = slots[24:], {}
    a, b, pooled = fresh
    for key, start in ((a, 0), (b, 12)):
        rows = read(f"group-{key.lower()}-results.jsonl")
        check_rows(rows, seen)
        replacements.update(audit.review17.select(rows, slots[start:start+12], reserves))
        audit.review18.check_sizes(rows, pins)
        groups[key] = rows
    groups[pooled] = sorted(groups[a] + groups[b], key=lambda row: row["project"].casefold())
    return replacements


def datasets(*, replays_only=False):
    prior, _ = final111.datasets()
    groups, replacements = {}, {}
    for key, original in REPLAYS.items():
        rows = read(f"replay-{key.lower()}112.jsonl")
        check_rows(rows, set())
        audit.check_replay(rows, prior[original], version="1.11")
        groups[key] = rows
    if not replays_only:
        pins = manifest()
        replacements = holdout(groups, pins, exclusions(pins), FRESH)
    return groups, replacements


def analyze(rows, sample, full=True, *, fresh=FRESH, replays=REPLAYS):
    require(sample in fresh or sample in replays, "Unknown sample")
    result = audit.analyze(rows, sample, full, cohorts=fresh[:2], baseline="111")
    result["replay"] = sample in replays
    two = audit.split_sizes(rows)["2"]
    summary = result["by_size"].get("2")
    result["two_first_vs_111"] = audit.first_gain(two, summary, full)
    if full and two:
        for mode, bounds in audit.intervals(two).items():
            summary["modes"][mode]["ci95_pp"] = bounds
    switches = {label: dict(gained=0, lost=0) for label in ("All", "2", "2–5")}
    for row in rows:
        for (n, *_), (gained, lost) in zip(row["scores"]["regular"], row["switches"], strict=True):
            for label in ("All", "2", "2–5") if n == 2 else ("All", "2–5") if n <= 5 else ("All",):
                switches[label]["gained"] += gained
                switches[label]["lost"] += lost
    result["switches"] = switches
    return result


def markdown(data, sizes, *, fresh=FRESH):
    lines = [audit.markdown(data, sizes, version="1.12", baseline="1.11", cohorts=fresh[:2]), "",
             "| Eligible files | First hits gained | First hits lost |", "| --- | ---: | ---: |"]
    for label, counts in data["switches"].items():
        lines.append(f"| {label} | {counts['gained']} | {counts['lost']} |")
    return "\n".join(lines)


def main(description, fresh, replays, collect):
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("--sample", choices=fresh + tuple(replays))
    parser.add_argument("--group", choices=["single", "mono"])
    parser.add_argument("--summary", action="store_true", help="Skip bootstrap")
    parser.add_argument("--by-size", action="store_true", help="Group by eligible change size, skip bootstrap")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    key = args.sample or fresh[-1]
    groups, substitutions = collect(replays_only=key in replays)
    if not any(vars(args).values()):
        count = sum(len(groups[k]) for k in replays)
        print(f"Verified 24 fresh histories and {count} separate 1.11 replays.", substitutions)
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size), fresh=fresh, replays=replays)
        present = {r["project"] for r in selected}
        data["holdout_replacements"] = {k: v for k, v in substitutions.items() if v in present}
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size, fresh=fresh))


if __name__ == "__main__":
    main(__doc__, FRESH, REPLAYS, datasets)
