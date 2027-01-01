"""Audit 1.14 Git suggestions offline. Only AC and AD count toward superiority."""
import argparse
from collections import Counter
import json
import sys

sys.dont_write_bytecode = True
import review113 as previous
from review113 import audit, final111, read, require

FRESH = ("AC", "AD", "ACAD")
REPLAYS = ("AABB", *previous.REPLAYS)
SAMPLES = FRESH + ("MEGA",) + REPLAYS
PER_GROUP = 12
LABELS = ("All", "2", "3–5", "2–5", "97+")
COUNTS = ("queries", "filtered_focus", "filtered_targets", "reference_first_filtered_focus",
          "reference_first_filtered_targets", "max_answered", "open_queries", "open_first",
          "reference_open_first", "open_first_gain")


def manifest():
    return final111.manifest("review-git114.json", per_group=PER_GROUP)


def exclusions(pins):
    earlier = previous.manifest()
    seen = previous.exclude_previous(pins, previous.exclusions(pins), earlier, previous.FRESH[:2])
    owners = {final111.owner(p) for p in pins}
    # The metadata screen also excluded earlier aliases for transferred repositories.
    reserved = {"dailymotion", "web3", "epicmaxco"}
    reserved.update(map(final111.owner, earlier))
    require(len(owners) == len(pins) and owners.isdisjoint(reserved),
            "Repeated owner in current or previous sample")
    # Include the 1.13 exclusion, which contained one previously unseen commit.
    for row in read("excluded-stencil113.jsonl"):
        seen.update(row["commits"])
    return seen


def check_eligibility(row):
    """Check that the partition is consistent with the complete, unfiltered denominator."""
    parts, scores = row.get("eligibility"), row["scores"]
    require(isinstance(parts, list) and len(parts) == len(row["commits"]), "Missing eligibility")
    focus_total = target_total = 0
    for i, part in enumerate(parts):
        require(isinstance(part, list) and len(part) == 4 and all(type(x) is int and x >= 0 for x in part),
                "Invalid eligibility")
        focus, targets, ref_focus, ref_targets = part
        n, _, first, _ = scores["repowise"][i]
        # All files in the commit are queried. Exactly one admitted file
        # means that its own query has no eligible companion.
        require(focus <= n and targets == int(n - focus == 1), "Impossible filtered counts")
        opened = n - focus - targets
        require(ref_focus <= focus and ref_targets <= targets and
                0 <= first - ref_focus - ref_targets <= opened, "Impossible reference partition")
        for mode in ("regular", "baseline"):
            _, answers, _, three = scores[mode][i]
            require(answers <= n - focus and three <= opened, "Hits or answers on excluded paths")
        focus_total += focus
        target_total += targets
    counts = row["diagnostics"]["regular"]
    require((focus_total, target_total) == (counts.get("filtered-focus", 0), counts.get("filtered-targets", 0)),
            "Eligibility does not match diagnostics")


def check_rows(rows, seen):
    previous.check_rows(rows, seen)
    for row in rows:
        check_eligibility(row)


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


def stress(rows, pins, seen):
    require(1 <= len(pins) <= 12, "Invalid mass stress sample size")
    check_rows(rows, seen)
    audit.review18.check_mass(rows, pins)
    audit.review18.check_sizes(rows, pins)


def datasets(*, replays_only=False):
    prior, _ = previous.datasets()
    groups, replacements = {}, {}
    for key in REPLAYS:
        rows = read(f"replay-{key.lower()}114.jsonl")
        audit.check_replay(rows, prior[key], version="1.13")
        check_rows(rows, set())
        groups[key] = rows
    if not replays_only:
        pins = manifest()
        mass = audit.review18.manifest("mass-git114.json")
        seen = exclusions(pins + mass)
        replacements = holdout(groups, pins, seen)
        groups["MEGA"] = read("mega114.jsonl")
        stress(groups["MEGA"], mass, seen)
    return groups, replacements


def labels(n):
    if n <= 5:
        return ("All", "2" if n == 2 else "3–5", "2–5")
    return ("All", "97+") if n >= 97 else ("All",)


def breakdown(rows):
    """Retain the complete comparison and separately describe where a first hit was possible."""
    switches = {label: dict(gained=0, lost=0) for label in LABELS}
    changes = {label: dict(gained=0, lost=0, tied=0) for label in LABELS}
    totals = {label: Counter(dict.fromkeys(COUNTS, 0)) for label in LABELS}
    projects = {}
    for row in rows:
        net = {}
        project = {label: Counter(dict.fromkeys(COUNTS, 0)) for label in LABELS}
        for score, ref, (gained, lost), part in zip(row["scores"]["regular"], row["scores"]["repowise"],
                                                     row["switches"], row["eligibility"], strict=True):
            n, _, first, _ = score
            focus, targets, ref_focus, ref_targets = part
            ref_open = ref[2] - ref_focus - ref_targets
            values = dict(queries=n, filtered_focus=focus, filtered_targets=targets,
                          reference_first_filtered_focus=ref_focus, reference_first_filtered_targets=ref_targets,
                          max_answered=n-focus, open_queries=n-focus-targets, open_first=first,
                          reference_open_first=ref_open, open_first_gain=first-ref_open)
            for label in labels(n):
                switches[label]["gained"] += gained
                switches[label]["lost"] += lost
                net[label] = net.get(label, 0) + gained - lost
                project[label].update(values)
        for label, delta in net.items():
            changes[label]["gained" if delta > 0 else "lost" if delta < 0 else "tied"] += 1
            # Counter addition discards zero and negative entries. Keep signed differences.
            totals[label].update(project[label])
        projects[row["project"]] = project
    return dict(switches=switches, project_changes=changes, eligibility=totals, project_eligibility=projects)


def analyze(rows, sample, full=True):
    require(sample in SAMPLES, "Unknown sample")
    data = audit.analyze(rows, sample, full, cohorts=FRESH[:2], baseline="113", per_group=PER_GROUP)
    data.update(replay=sample in REPLAYS, stress=sample == "MEGA", **breakdown(rows))
    parts = audit.split_sizes(rows)
    for label, prefix in (("2", "two"), ("3–5", "three_five"), ("97+", "mass")):
        data[prefix+"_first_vs_113"] = audit.first_gain(parts[label], data["by_size"].get(label), full)
    if full:
        for label in LABELS[1:]:
            if parts[label]:
                summary = data["slices" if label == "2–5" else "by_size"][label]
                for mode, bounds in audit.intervals(parts[label]).items():
                    summary["modes"][mode]["ci95_pp"] = bounds
    data["three_five_leave_one_out"] = audit.leave_one_out(parts["3–5"])
    data["mass_leave_one_out"] = audit.leave_one_out(parts["97+"])
    return data


def markdown(data, sizes):
    base = audit.markdown(data, sizes, version="1.14", baseline="1.13", cohorts=FRESH[:2])
    if data["stress"]:
        base = base.replace("MEGA holdout", "MEGA stress sample", 1)
    lines = [base, ""]
    mass = data["mass_first_vs_113"]
    if mass:
        lines.append(f"97+ first hits vs 1.13 {mass['hit_delta']:+d} ({mass['delta_pp']:+.2f} pp)")
        if "ci95_pp" in mass:
            lo, hi = mass["ci95_pp"]
            lines[-1] += f", paired 95% interval [{lo:+.2f}, {hi:+.2f}] pp"
    lines.extend(["", "First hits and net project changes vs 1.13 among eligible projects", "",
                  "| Files | Hits gained | Hits lost | Projects up | Projects down | Projects tied |",
                  "| --- | ---: | ---: | ---: | ---: | ---: |"])
    for label, hits in data["switches"].items():
        counts = data["project_changes"][label]
        lines.append(f"| {label} | {hits['gained']} | {hits['lost']} | {counts['gained']} | "
                     f"{counts['lost']} | {counts['tied']} |")
    if "gate" in data and any(data["by_size"].get(k) for k in LABELS[1:]):
        lines.extend(["", "Paired differences vs Repowise by change size with 95% intervals (pp)", "",
                      "| Files | Mode | Top 3 / commit | Top 3 / query | First | Answered |",
                      "| --- | --- | ---: | ---: | ---: | ---: |"])
        for label in LABELS[1:]:
            part = data["by_size"].get(label) or data["slices"].get(label)
            if part:
                for mode in ("baseline", "regular"):
                    entry = part["modes"][mode]
                    values = [f"{entry['delta_pp'][m]:+.2f} [{lo:+.2f}, {hi:+.2f}]"
                              for m, (lo, hi) in entry["ci95_pp"].items()]
                    lines.append(f"| {label} | {mode} | " + " | ".join(values) + " |")
    gaps = [entry["delta_pp"] for entry in data["mass_leave_one_out"].values()]
    if gaps:
        lines.extend(["", "97+ files vs Repowise when omitting one eligible project at a time (pp)", ""])
        for name in audit.METRICS:
            values = [gap[name] for gap in gaps]
            lines.append(f"- {name} {min(values):+.2f} to {max(values):+.2f}")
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
        print(f"Verified {len(groups[key])} fresh histories, {len(groups['MEGA'])} separate mass histories "
              f"and {count} 1.13 replays.", substitutions)
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        present = {r["project"] for r in selected}
        data["holdout_replacements"] = {k: v for k, v in substitutions.items() if v in present}
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
