"""Audit 1.15 suggestions offline. Only AE and AF can independently demonstrate superiority."""
import argparse
import json
from math import ceil, fsum
import random
import sys

sys.dont_write_bytecode = True
import review114 as previous
from review112 import exclude_previous
from review114 import LABELS, audit, final111, read, require

FRESH = ("AE", "AF", "AEAF")
REPLAYS = ("ACAD", "MEGA", *previous.REPLAYS)
SAMPLES = FRESH + REPLAYS
PER_GROUP = 12


def manifest():
    pins = final111.manifest("review-git115.json", per_group=PER_GROUP)
    require([p["group"] for p in pins[4*PER_GROUP:]] == ["single", "single", "mono", "mono"],
            "Expected two reserves per stratum")
    return pins


def exclusions(pins):
    earlier = previous.manifest() + audit.review18.manifest("mass-git114.json")
    seen = exclude_previous(pins, previous.exclusions(pins), earlier, previous.FRESH[:2])
    require(set(map(final111.owner, pins)).isdisjoint(map(final111.owner, earlier)),
            "Repeated owner from 1.14")
    for row in read("mega114.jsonl"):
        seen.update(row["commits"])
    require(seen.isdisjoint(p[k] for p in pins for k in ("train", "tip")),
            "Repeated test commit at a window boundary")
    return seen


def check_rows(rows, seen):
    previous.check_rows(rows, seen)
    for row in rows:
        changes = row.get("triple_switches")
        require(isinstance(changes, list) and len(changes) == len(row["commits"]), "Missing top-three switches")
        scores = row["scores"]
        for pair, before, after in zip(changes, scores["baseline"], scores["regular"], strict=True):
            # A higher aggregate could conceal individual regressions. Every earlier hit must survive.
            require(isinstance(pair, list) and all(type(n) is int for n in pair)
                    and pair == [after[3] - before[3], 0], "Invalid top-three switches")


def holdout(groups, pins, seen):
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
    prior, _ = previous.datasets()
    groups, replacements = {}, {}
    for key in REPLAYS:
        rows = read(f"replay-{key.lower()}115.jsonl")
        audit.check_replay(rows, prior[key], version="1.14")
        for row, original in zip(rows, prior[key], strict=True):
            require(row.get("eligibility") == original["eligibility"], "Changed 1.14 eligibility counts")
        check_rows(rows, set())
        groups[key] = rows
    if not replays_only:
        pins = manifest()
        replacements = holdout(groups, pins, exclusions(pins))
    return groups, replacements


def commit_changes(rows, omissions, full):
    """Use the same paired project and commit draws as audit.intervals, comparing directly to 1.14."""
    if not rows:
        return None
    projects = []
    hits = []
    for row in rows:
        scores = row["scores"]
        edits = [(new[3] - old[3], new[0]) for new, old in zip(scores["regular"], scores["baseline"], strict=True)]
        projects.append([gain / n for gain, n in edits])
        hits.append(sum(gain for gain, _ in edits))
    values = [v for project in projects for v in project]
    result = dict(delta_pp=100 * fsum(values) / len(values))
    for i, row in enumerate(rows):
        if row["project"] in omissions:
            record = omissions[row["project"]]
            kept = projects[:i] + projects[i+1:]
            record["triple_gain"] = sum(hits) - hits[i]
            record["top3_commit_gain_pp"] = 100 * fsum(v for p in kept for v in p) / record["commits"]
    if full:
        if not any(hits):
            result["ci95_pp"] = [0.0, 0.0]
        else:
            rng = random.Random(audit.paired.SEED)
            trials = audit.paired.TRIALS
            draws = []
            for _ in range(trials):
                draw = []
                for project in rng.choices(projects, k=len(projects)):
                    draw.extend(rng.choices(project, k=len(project)))
                draws.append(100 * fsum(draw) / len(draw))
            draws.sort()
            result["ci95_pp"] = [draws[ceil(p * trials / 1000)-1] for p in (25, 975)]
    return result


def analyze(rows, sample, full=True):
    require(sample in SAMPLES, "Unknown sample")
    data = audit.analyze(rows, sample, full, cohorts=FRESH[:2], baseline="114", per_group=PER_GROUP)
    data.update(replay=sample in REPLAYS, stress=sample in ("MEGA", "MASS"), **previous.breakdown(rows))
    # Count both kinds of switches with identical size labels and eligibility rules.
    triples = previous.breakdown([dict(row, switches=row["triple_switches"]) for row in rows])
    data["triple_switches"] = triples["switches"]
    data["triple_project_changes"] = triples["project_changes"]
    data["top3_commit_vs_114"] = {}
    parts = audit.split_sizes(rows)
    for label, prefix in zip(LABELS, ("", "two_", "three_five_", "small_", "mass_"), strict=True):
        subset = rows if label == "All" else parts[label]
        if label != "All":
            summary = data["slices" if label == "2–5" else "by_size"].get(label)
            if label != "2–5":
                data[prefix + "first_vs_114"] = audit.first_gain(subset, summary, full)
            if full and subset:
                for mode, bounds in audit.intervals(subset).items():
                    summary["modes"][mode]["ci95_pp"] = bounds
            data[prefix + "leave_one_out"] = audit.leave_one_out(subset)
        data["top3_commit_vs_114"][label] = commit_changes(subset, data[prefix + "leave_one_out"], full)
    return data


def markdown(data, sizes):
    lines = [audit.markdown(data, sizes, version="1.15", baseline="1.14", cohorts=FRESH[:2]), "",
             "First and top-three hits vs 1.14. Changes in top-three rates give equal weight to eligible commits.",
             "", "| Files | First gained | Lost | Top 3 gained | Lost | Top 3 / commit (pp) | 95% interval |",
             "| --- | ---: | ---: | ---: | ---: | ---: | --- |"]
    for label, entry in data["top3_commit_vs_114"].items():
        if entry is None:
            continue
        first, triple = data["switches"][label], data["triple_switches"][label]
        bounds = entry.get("ci95_pp")
        interval = f"[{bounds[0]:+.2f}, {bounds[1]:+.2f}]" if bounds else "—"
        lines.append(f"| {label} | {first['gained']} | {first['lost']} | {triple['gained']} | {triple['lost']} | "
                     f"{entry['delta_pp']:+.2f} | {interval} |")
    mass = data["mass_first_vs_114"]
    if mass:
        lines.extend(["", f"97+ first hits vs 1.14 {mass['hit_delta']:+d} ({mass['delta_pp']:+.2f} pp)"])
        if "ci95_pp" in mass:
            lo, hi = mass["ci95_pp"]
            lines[-1] += f", paired 95% interval [{lo:+.2f}, {hi:+.2f}] pp"
    for label, key in (("2–5", "small_leave_one_out"), ("97+", "mass_leave_one_out")):
        kept = list(data[key].values())
        if kept:
            first = [x["first_gain"] for x in kept]
            three = [x["top3_commit_gain_pp"] for x in kept]
            lines.extend(["", f"{label} files when omitting one eligible project at a time vs 1.14", "",
                          f"- First hits {min(first):+d} to {max(first):+d}",
                          f"- Top three by commit {min(three):+.2f} to {max(three):+.2f} pp"])
    lines.extend(["", "Open queries have an admitted focus and at least one admitted target. "
                  "All queries count in the primary comparison.", "",
                  "| Files | Queries | Max answered | Open | First on open | Reference on open | Gap on open |",
                  "| --- | ---: | ---: | ---: | ---: | ---: | ---: |"])
    for label, v in data["eligibility"].items():
        if v["queries"]:
            lines.append(f"| {label} | {v['queries']} | {v['max_answered']} | {v['open_queries']} | "
                         f"{v['open_first']} | {v['reference_open_first']} | {v['open_first_gain']:+d} |")
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample", choices=SAMPLES)
    parser.add_argument("--group", choices=["single", "mono"])
    parser.add_argument("--summary", action="store_true", help="Skip bootstrap")
    parser.add_argument("--by-size", action="store_true", help="Group by eligible change size, skip bootstrap")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    key = args.sample or FRESH[-1]
    groups, substitutions = datasets(replays_only=key in REPLAYS)
    if not any(vars(args).values()):
        count = sum(len(groups[k]) for k in REPLAYS)
        print(f"Verified {len(groups[key])} fresh histories and {count} 1.14 replays.", substitutions)
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        present = {r["project"] for r in selected}
        data["holdout_replacements"] = {k: v for k, v in substitutions.items() if v in present}
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
