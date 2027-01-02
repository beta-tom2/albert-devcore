"""Audit 1.16 Git suggestions offline. Judge AG and AH independently."""
import argparse
import json
import sys

sys.dont_write_bytecode = True
import review115 as previous
from review112 import exclude_previous
from review114 import breakdown
from review115 import LABELS, PER_GROUP, audit, check_rows, commit_changes, final111, read, require

FRESH = ("AG", "AH", "AGAH")
REPLAYS = ("AEAF", *previous.REPLAYS)
SAMPLES = FRESH + REPLAYS
STRUCTURES = ("single", "mono")


def manifest():
    pins = final111.manifest("review-git116.json", per_group=PER_GROUP)
    require([p["group"] for p in pins[4*PER_GROUP:]] == ["single", "single", "mono", "mono"],
            "Expected two reserves per stratum")
    return pins


def exclusions(pins):
    earlier = previous.manifest()
    seen = exclude_previous(pins, previous.exclusions(pins), earlier, previous.FRESH[:2])
    require(set(map(final111.owner, pins)).isdisjoint(map(final111.owner, earlier)),
            "Repeated owner from 1.15")
    require(seen.isdisjoint(p[k] for p in pins for k in ("train", "tip")),
            "Repeated test commit at a window boundary")
    return seen


def holdout(groups, pins, seen):
    size = 2*PER_GROUP
    reserves = {g: iter([p for p in pins[2*size:] if p["group"] == g]) for g in STRUCTURES}
    boundaries = {p[k] for p in pins for k in ("train", "tip")}
    require(len(boundaries) == 2*len(pins), "Repeated window boundary")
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
            require((boundaries - {pin["tip"]}).isdisjoint(row["commits"]),
                    "Test commit overlaps a window boundary")
        audit.review18.check_sizes(rows, pins)
        groups[sample] = rows
    a, b, pooled = FRESH
    groups[pooled] = sorted(groups[a] + groups[b], key=lambda row: row["project"].casefold())
    return replacements


def datasets(*, replays_only=False):
    prior, _ = previous.datasets()
    groups, replacements, seen = {}, {}, set()
    for key in REPLAYS:
        rows = read(f"replay-{key.lower()}116.jsonl")
        audit.check_replay(rows, prior[key], version="1.15")
        for row, original in zip(rows, prior[key], strict=True):
            require(row.get("eligibility") == original["eligibility"], "Changed 1.15 eligibility counts")
        check_rows(rows, seen)
        groups[key] = rows
    if not replays_only:
        pins = manifest()
        replacements = holdout(groups, pins, seen | exclusions(pins))
    return groups, replacements


def excluded(counts):
    return counts["reference_first_filtered_focus"] + counts["reference_first_filtered_targets"]


def structure(rows):
    """Descriptive summaries. Omissions remove one eligible project within the same stratum."""
    detail = breakdown(rows)
    parts = audit.split_sizes(rows)
    result = {}
    for label, subset in (("All", rows), ("2–5", parts["2–5"]), ("97+", parts["97+"])):
        if not subset:
            result[label] = None
            continue
        summary = audit.describe(subset)
        modes = summary["modes"]
        counts = detail["eligibility"][label]
        omitted = audit.leave_one_out(subset)
        for project, entry in omitted.items():
            contribution = detail["project_eligibility"][project][label]
            entry["open_first_gain"] = counts["open_first_gain"] - contribution["open_first_gain"]
            entry["reference_first_excluded"] = excluded(counts) - excluded(contribution)
        summary.update(eligibility=counts, reference_first_excluded=excluded(counts),
                       first_vs_115=audit.first_gain(subset, summary, False),
                       top3_commit_vs_115=commit_changes(subset, omitted, False), leave_one_out=omitted,
                       delta_vs_115_pp={k: modes["regular"]["rates_pct"][k] - modes["baseline"]["rates_pct"][k]
                                        for k in audit.METRICS})
        result[label] = summary
    return result


def analyze(rows, sample, full=True):
    require(sample in SAMPLES, "Unknown sample")
    data = audit.analyze(rows, sample, full, cohorts=FRESH[:2], baseline="115", per_group=PER_GROUP)
    data.update(replay=sample in REPLAYS, stress=sample in ("MEGA", "MASS"), **breakdown(rows))
    data["strata"] = {group: structure([r for r in rows if r["group"] == group]) for group in data["groups"]}
    triples = breakdown([dict(row, switches=row["triple_switches"]) for row in rows])
    data["triple_switches"] = triples["switches"]
    data["triple_project_changes"] = triples["project_changes"]
    data["top3_commit_vs_115"] = {}
    parts = audit.split_sizes(rows)
    for label, prefix in zip(LABELS, ("", "two_", "three_five_", "small_", "mass_"), strict=True):
        subset = rows if label == "All" else parts[label]
        if label != "All":
            summary = data["slices" if label == "2–5" else "by_size"].get(label)
            if label != "2–5":
                data[prefix + "first_vs_115"] = audit.first_gain(subset, summary, full)
            if full and subset:
                for mode, bounds in audit.intervals(subset).items():
                    summary["modes"][mode]["ci95_pp"] = bounds
            data[prefix + "leave_one_out"] = audit.leave_one_out(subset)
        data["top3_commit_vs_115"][label] = commit_changes(subset, data[prefix + "leave_one_out"], full)
    return data


def markdown(data, sizes):
    lines = [audit.markdown(data, sizes, version="1.16", baseline="1.15", cohorts=FRESH[:2])]
    mass = data["mass_first_vs_115"]
    if mass:
        lines.extend(["", f"97+ first hits vs 1.15 {mass['hit_delta']:+d} ({mass['delta_pp']:+.2f} pp)"])
        if "ci95_pp" in mass:
            lo, hi = mass["ci95_pp"]
            lines[-1] += f", paired 95% interval [{lo:+.2f}, {hi:+.2f}] pp"
    lines.extend(["", "Changes against 1.15. Top-three rates give equal weight to eligible commits.", "",
                  "| Files | First gained | Lost | Top 3 gained | Lost | Top 3 / commit (pp) | 95% interval |",
                  "| --- | ---: | ---: | ---: | ---: | ---: | --- |"])
    for label, entry in data["top3_commit_vs_115"].items():
        if entry is None:
            continue
        first, triple = data["switches"][label], data["triple_switches"][label]
        bounds = entry.get("ci95_pp")
        interval = f"[{bounds[0]:+.2f}, {bounds[1]:+.2f}]" if bounds else "—"
        lines.append(f"| {label} | {first['gained']} | {first['lost']} | {triple['gained']} | {triple['lost']} | "
                     f"{entry['delta_pp']:+.2f} | {interval} |")
    lines.extend(["", "First hits by structure. All queries count. The gap on open queries minus Repowise hits "
                  "on excluded queries gives the full gap. The range omits one eligible project at a time.", "",
                  "| Structure | Files | Queries | Open | Open gap | Excluded Repowise hits | Full gap | "
                  "Gain vs 1.15 | Gain after omission | Top 3 / commit vs 1.15 (pp) |",
                  "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: |"])
    for group, parts in data["strata"].items():
        for label, part in parts.items():
            if not part:
                continue
            counts = part["eligibility"]
            opened = counts["open_first_gain"]
            blocked = part["reference_first_excluded"]
            kept = [v["first_gain"] for v in part["leave_one_out"].values()]
            span = f"{min(kept):+d} to {max(kept):+d}" if kept else "—"
            lines.append(f"| {group} | {label} | {part['queries']} | {counts['open_queries']} | {opened:+d} | "
                         f"{blocked} | {opened-blocked:+d} | {part['first_vs_115']['hit_delta']:+d} | {span} | "
                         f"{part['top3_commit_vs_115']['delta_pp']:+.3f} |")
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample", choices=SAMPLES)
    parser.add_argument("--group", choices=STRUCTURES)
    parser.add_argument("--summary", action="store_true", help="Skip bootstrap")
    parser.add_argument("--by-size", action="store_true", help="Group by eligible change size, skip bootstrap")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    key = args.sample or FRESH[-1]
    groups, substitutions = datasets(replays_only=key in REPLAYS)
    if not any(vars(args).values()):
        count = sum(len(groups[k]) for k in REPLAYS)
        print(f"Verified {len(groups[key])} fresh histories and {count} 1.15 replays.", substitutions)
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        present = {r["project"] for r in selected}
        data["holdout_replacements"] = {k: v for k, v in substitutions.items() if v in present}
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
