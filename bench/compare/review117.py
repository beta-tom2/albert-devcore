"""Audit 1.17 Git suggestions offline. Judge AI and AJ independently."""
import argparse
from collections import Counter
import json
from math import ceil, fsum
import random
import sys

sys.dont_write_bytecode = True
import review116 as previous
from review112 import exclude_previous
from review114 import breakdown, check_eligibility, labels
from review116 import LABELS, PER_GROUP, audit, final111, read, require

FRESH = ("AI", "AJ", "AIAJ")
REPLAYS = ("AGAH", *previous.REPLAYS)
SAMPLES = FRESH + REPLAYS
STRUCTURES = ("single", "mono")


def manifest():
    pins = final111.manifest("review-git117.json", per_group=PER_GROUP)
    require([p["group"] for p in pins[4*PER_GROUP:]] == ["single", "single", "mono", "mono"],
            "Expected two reserves per stratum")
    return pins


def exclusions(pins):
    earlier = previous.manifest()
    seen = exclude_previous(pins, previous.exclusions(pins), earlier, previous.FRESH[:2])
    require(set(map(final111.owner, pins)).isdisjoint(map(final111.owner, earlier)),
            "Repeated owner from 1.16")
    require(seen.isdisjoint(p[k] for p in pins for k in ("train", "tip")),
            "Repeated test commit at a window boundary")
    return seen


def preserve_answers(before, after):
    # The collector checks this on individual queries before discarding paths.
    require(after[1] >= before[1], "Lost answers")


def retained(before, after, change, column):
    """Count queries correct in both versions, allowing explicit gains AND losses."""
    name = "first-hit" if column == 2 else "top-three"
    require(isinstance(change, list) and len(change) == 2 and
            all(type(n) is int and n >= 0 for n in change), f"Invalid {name} switches")
    gained, lost = change
    kept = before[column] - lost
    # All hits, old and new, must fit in the post-change set of answered queries.
    require(0 <= kept == after[column] - gained and before[column] + gained <= after[1],
            f"Impossible {name} switches")
    return kept


def later_slots(before, after):
    # A query retained in both top threes but not both first positions
    # must occupy a second or third position in at least one version.
    return (before[3] - before[2]) + (after[3] - after[2])


def check_rare(row, first, three):
    """The archive has rare project totals only. Check both strata can fit the retained hits."""
    old, new = ("baseline", "regular")
    rare = row["rare"]
    ordinary = {m: [sum(col)-part for col, part in zip(zip(*row["scores"][m]), rare[m], strict=True)]
                for m in (old, new)}

    def rare_range(column, total):
        # Bound the possible intersection, then remove the ordinary contribution.
        def bounds(part):
            a, b = part[old][column], part[new][column]
            return max(0, a+b-part[new][1]), min(a, b)

        lo, hi = bounds(rare)
        other_lo, other_hi = bounds(ordinary)
        low, high = max(lo, total-other_hi), min(hi, total-other_lo)
        require(low <= high, "Switches contradict rare counts")
        return low, high

    f_lo, f_hi = rare_range(2, first)
    t_lo, t_hi = rare_range(3, three)
    # The two intersections must also be nested in each stratum.
    require(max(0, t_lo-f_hi, three-first-later_slots(ordinary[old], ordinary[new])) <=
            min(three-first, t_hi-f_lo, later_slots(rare[old], rare[new])),
            "Incompatible joint switches in the rare subset")


def check_rows(rows, seen):
    audit.check_rows(rows, seen, compare=preserve_answers)
    for row in rows:
        check_eligibility(row)
        scores = row["scores"]
        for field in ("switches", "triple_switches"):
            require(isinstance(row.get(field), list) and len(row[field]) == len(row["commits"]),
                    "Invalid " + field)
        first = three = 0
        for old, new, one, triple in zip(scores["baseline"], scores["regular"], row["switches"],
                                         row["triple_switches"], strict=True):
            f, t = retained(old, new, one, 2), retained(old, new, triple, 3)
            require(0 <= t-f <= later_slots(old, new), "Impossible joint first and top-three switches")
            first += f
            three += t
        check_rare(row, first, three)


def holdout(groups, pins, seen, *, names=FRESH, per_group=PER_GROUP, reader=None):
    size = 2*per_group
    reserves = {g: iter([p for p in pins[2*size:] if p["group"] == g]) for g in STRUCTURES}
    boundaries = {p[k] for p in pins for k in ("train", "tip")}
    require(len(boundaries) == 2*len(pins), "Repeated window boundary")
    replacements = {}
    for i, sample in enumerate(names[:2]):
        rows = (reader or read)(f"group-{sample.lower()}-results.jsonl")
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
    a, b, pooled = names
    groups[pooled] = sorted(groups[a] + groups[b], key=lambda row: row["project"].casefold())
    return replacements


def as_baseline(row, *, version="1.17"):
    """Check release invariants and return a comparison-independent view for later replays."""
    for before, after in zip(row["scores"]["baseline"], row["scores"]["regular"], strict=True):
        require(before[1] == after[1], f"Different answer count in {version}")
    require(row["rare"]["baseline"][1] == row["rare"]["regular"][1], "Different rare answer count")
    counts = dict(row["diagnostics"]["regular"])
    # The historical collector labels an answered miss differently when
    # the previous version got it right. As a baseline it has no predecessor.
    lost = counts.pop("recurring-outside-top3", 0)
    require(lost == sum(pair[1] for pair in row["triple_switches"]), "Inconsistent displaced hits")
    if lost:
        counts["no-listed-match"] = counts.get("no-listed-match", 0) + lost
    return dict(row, diagnostics=dict(row["diagnostics"], regular=counts))


def datasets(*, replays_only=False):
    prior, _ = previous.datasets()
    groups, replacements, seen = {}, {}, set()
    for key in REPLAYS:
        rows = read(f"replay-{key.lower()}117.jsonl")
        audit.check_replay(rows, prior[key], version="1.16")
        for row, original in zip(rows, prior[key], strict=True):
            require(row.get("eligibility") == original["eligibility"], "Changed 1.16 eligibility counts")
        check_rows(rows, seen)
        groups[key] = rows
    if not replays_only:
        pins = manifest()
        replacements = holdout(groups, pins, seen | exclusions(pins))
    for sample in (*REPLAYS, FRESH[-1]):
        for row in groups.get(sample, []):
            as_baseline(row)  # Validate the frozen counts without changing the saved rows.
    return groups, replacements


def commit_changes(rows, omissions, full):
    """Use the same paired project and commit draws as audit.intervals, comparing directly to the baseline."""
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
        # Gains and losses can cancel within a project but still matter when resampling commits.
        if not any(values):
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


def excluded(counts):
    return counts["reference_first_filtered_focus"] + counts["reference_first_filtered_targets"]


def open_top3(rows, label, mode):
    """Split open misses without attributing answers from queries with no admitted peer."""
    hit = miss = empty = 0
    for row in rows:
        for (n, answered, _, three), (focus, targets, _, _) in zip(row["scores"][mode], row["eligibility"],
                                                                  strict=True):
            # With exactly one admitted file the whole commit has zero open queries.
            # Otherwise every answer is open since a filtered focus is never answered.
            if targets or label not in labels(n):
                continue
            hit += three
            miss += answered-three
            empty += n-focus-answered
    return dict(hit=hit, answered_miss=miss, unanswered=empty)


def structure(rows, *, baseline="116", cuts=("All", "2–5", "97+")):
    """Descriptive summaries. Omissions remove one eligible project within the same stratum."""
    detail = breakdown(rows)
    parts = audit.split_sizes(rows)
    result = {}
    for label in cuts:
        subset = rows if label == "All" else parts[label]
        if not subset:
            result[label] = None
            continue
        summary = audit.describe(subset)
        modes = summary["modes"]
        counts = detail["eligibility"][label]
        omitted = audit.leave_one_out(subset)
        change = commit_changes(subset, omitted, False)
        answer_gains = {r["project"]: sum(new[1]-old[1] for new, old in zip(
            r["scores"]["regular"], r["scores"]["baseline"], strict=True)) for r in subset}
        total = sum(answer_gains.values())
        for project, entry in omitted.items():
            contribution = detail["project_eligibility"][project][label]
            entry["open_first_gain"] = counts["open_first_gain"] - contribution["open_first_gain"]
            entry["reference_first_excluded"] = excluded(counts) - excluded(contribution)
            n = entry["queries"]
            entry[f"delta_vs_{baseline}_pp"] = dict(top3_commit=entry["top3_commit_gain_pp"],
                                             top3_query=100*entry["triple_gain"]/n,
                                             top1_query=100*entry["first_gain"]/n,
                                             answered_query=100*(total-answer_gains[project])/n)
        summary.update(eligibility=counts, reference_first_excluded=excluded(counts),
                       open_top3={mode: open_top3(rows, label, mode) for mode in ("baseline", "regular")},
                       leave_one_out=omitted)
        summary[f"first_vs_{baseline}"] = audit.first_gain(subset, summary, False)
        summary[f"top3_commit_vs_{baseline}"] = change
        summary[f"delta_vs_{baseline}_pp"] = {k: modes["regular"]["rates_pct"][k] - modes["baseline"]["rates_pct"][k]
                                        for k in audit.METRICS}
        result[label] = summary
    return result


def comparison(rows, sample, full):
    require(sample in SAMPLES, "Unknown sample")
    data = audit.analyze(rows, sample, full, cohorts=FRESH[:2], baseline="116", per_group=PER_GROUP)
    if full:
        omissions = data["leave_one_out"]
        data["stable_on_cohort"] = (data["superior_on_cohort"] and len(omissions) == 2*PER_GROUP
                                     and all(entry["delta_pp"][k] > 0
                                             for entry in omissions.values() for k in audit.METRICS))
    return data


def privacy_ceiling(rows):
    """Optimistic diagnostic only. No ranking can answer a filtered focus or hit a hidden peer."""
    optimistic = []
    for row in rows:
        best = []
        for (n, *_), (focus, targets, *_) in zip(row["scores"]["regular"], row["eligibility"], strict=True):
            admitted = n - focus
            possible = admitted - targets
            best.append([n, admitted, possible, possible])
        optimistic.append(dict(row, scores=dict(row["scores"], regular=best)))
    limit = audit.describe(optimistic)["modes"]["regular"]
    limit["ci95_pp"] = audit.intervals(optimistic)["regular"]
    return limit


def check_trace(earlier, replay, trace, *, top_three=False):
    """Reconcile three successive versions’ hit bits with both sets of measured transitions."""
    projects = {row["project"]: row["patterns"] for row in trace}
    require(len(projects) == len(trace) == len(earlier) == len(replay) and
            set(projects) == {r["project"] for r in earlier} == {r["project"] for r in replay},
            "Incomplete trace or repeated project")
    totals = {k: Counter() for k in ("2", "3–5", "6-96", "97+")}
    for project, parts in projects.items():
        require(isinstance(parts, dict) and parts.keys() <= totals.keys(), "Invalid trace size")
        for size, counts in parts.items():
            require(isinstance(counts, dict) and all(len(bits) == 3 and set(bits) <= {"0", "1"}
                    and type(n) is int and n > 0 for bits, n in counts.items()), "Invalid trace counts")
            totals[size].update(counts)
    for offset, rows in enumerate((earlier, replay)):
        for row in rows:
            expected = {k: Counter() for k in totals}
            switches = row["triple_switches" if top_three else "switches"]
            for (n, _, first, three), (gained, lost) in zip(row["scores"]["regular"], switches, strict=True):
                hits = three if top_three else first
                size = "2" if n == 2 else "3–5" if n <= 5 else "6-96" if n <= 96 else "97+"
                expected[size].update({"11": hits - gained, "01": gained, "10": lost, "00": n - hits - lost})
            for size, pairs in expected.items():
                actual = Counter()
                for bits, count in projects[row["project"]].get(size, {}).items():
                    actual[bits[offset:offset+2]] += count
                require(actual == pairs, ("Top-three" if top_three else "First-hit") + " trace disagrees with archived switches")
    return {size: dict(lost=c["100"] + c["101"], recovered=c["101"]) for size, c in totals.items()}


def decision(groups):
    """Use only the two independent cohorts from the validated dataset."""
    results = {}
    for sample in FRESH[:2]:
        data = comparison(groups[sample], sample, True)
        omitted = list(data["leave_one_out"].values())
        results[sample] = dict(parity=data["gate"]["passed"], superior_on_cohort=data["superior_on_cohort"],
                               stable_on_cohort=data["stable_on_cohort"],
                               lower_pp={k: v[0] for k, v in data["overall"]["modes"]["regular"]["ci95_pp"].items()},
                               min_after_omission_pp={k: min(e["delta_pp"][k] for e in omitted)
                                                      for k in audit.METRICS} if omitted else None)
    return dict(stable=all(item["stable_on_cohort"] for item in results.values()), cohorts=results)


def analyze(rows, sample, full=True):
    data = comparison(rows, sample, full)
    return details(rows, data, full, sample in REPLAYS, "116", ("All", "2–5", "97+"))


def details(rows, data, full, replay, baseline, cuts):
    data.update(replay=replay, stress=data["sample"] in ("MEGA", "MASS"), **breakdown(rows))
    data["strata"] = {group: structure([r for r in rows if r["group"] == group], baseline=baseline, cuts=cuts)
                      for group in data["groups"]}
    triples = breakdown([dict(row, switches=row["triple_switches"]) for row in rows])
    data["triple_switches"] = triples["switches"]
    data["triple_project_changes"] = triples["project_changes"]
    data[f"top3_commit_vs_{baseline}"] = {}
    parts = audit.split_sizes(rows)
    for label, prefix in zip(LABELS, ("", "two_", "three_five_", "small_", "mass_"), strict=True):
        subset = rows if label == "All" else parts[label]
        if label != "All":
            summary = data["slices" if label == "2–5" else "by_size"].get(label)
            if label != "2–5":
                data[prefix + f"first_vs_{baseline}"] = audit.first_gain(subset, summary, full)
            if full and subset:
                for mode, bounds in audit.intervals(subset).items():
                    summary["modes"][mode]["ci95_pp"] = bounds
            data[prefix + "leave_one_out"] = audit.leave_one_out(subset)
        data[f"top3_commit_vs_{baseline}"][label] = commit_changes(subset, data[prefix + "leave_one_out"], full)
    return data


def markdown(data, sizes):
    lines = [audit.markdown(data, sizes, version="1.17", baseline="1.16", cohorts=FRESH[:2])]
    if "stable_on_cohort" in data and data["sample"] in FRESH[:2]:
        lines.append("Superiority with all four leads after each project omission " +
                     ("passed" if data["stable_on_cohort"] else "failed"))
    mass = data["mass_first_vs_116"]
    if mass:
        lines.extend(["", f"97+ first hits vs 1.16 {mass['hit_delta']:+d} ({mass['delta_pp']:+.2f} pp)"])
        if "ci95_pp" in mass:
            lo, hi = mass["ci95_pp"]
            lines[-1] += f", paired 95% interval [{lo:+.2f}, {hi:+.2f}] pp"
    lines.extend(["", "Changes against 1.16. Top-three rates give equal weight to eligible commits.", "",
                  "| Files | First gained | Lost | Top 3 gained | Lost | Top 3 / commit (pp) | 95% interval |",
                  "| --- | ---: | ---: | ---: | ---: | ---: | --- |"])
    for label, entry in data["top3_commit_vs_116"].items():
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
                  "Gain vs 1.16 | Gain after omission | Top 3 / commit vs 1.16 (pp) |",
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
                         f"{blocked} | {opened-blocked:+d} | {part['first_vs_116']['hit_delta']:+d} | {span} | "
                         f"{part['top3_commit_vs_116']['delta_pp']:+.3f} |")
    lines.extend(["", "Open queries on 2–5 files. Both the focus and at least one correct peer passed the filters.",
                  "", "| Structure | Version | Top 3 hits | Answered misses | Unanswered |",
                  "| --- | --- | ---: | ---: | ---: |"])
    for group, parts in data["strata"].items():
        if parts["2–5"]:
            for mode, name in (("baseline", "1.16"), ("regular", "1.17")):
                counts = parts["2–5"]["open_top3"][mode]
                lines.append(f"| {group} | {name} | {counts['hit']} | {counts['answered_miss']} | "
                             f"{counts['unanswered']} |")
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample", choices=SAMPLES)
    parser.add_argument("--group", choices=STRUCTURES)
    parser.add_argument("--summary", action="store_true", help="Skip bootstrap")
    parser.add_argument("--by-size", action="store_true", help="Group by eligible change size, skip bootstrap")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--decision", action="store_true", help="Report both full cohorts and every omission test as JSON")
    parser.add_argument("--ceiling", action="store_true", help="Diagnostic upper bounds with unchanged exclusions")
    args = parser.parse_args()
    if (args.decision or args.ceiling) and any((args.sample, args.group, args.summary, args.by_size,
                                                args.decision and args.ceiling)):
        parser.error("Use --decision or --ceiling alone for both complete cohorts with bootstrap")
    key = args.sample or FRESH[-1]
    groups, substitutions = datasets(replays_only=key in REPLAYS)
    if args.ceiling:
        print(json.dumps({k: privacy_ceiling(groups[k]) for k in FRESH[:2]}, indent=2))
    elif args.decision:
        print(json.dumps(decision(groups), indent=2))
    elif not any(vars(args).values()):
        count = sum(len(groups[k]) for k in REPLAYS)
        print(f"Verified {len(groups[key])} fresh histories and {count} 1.16 replays.", substitutions)
        earlier = read("group-ag-results.jsonl") + read("group-ah-results.jsonl")
        print("AG/AH first hits:", check_trace(earlier, groups["AGAH"], read("trace-agah117.jsonl")))
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        present = {r["project"] for r in selected}
        data["holdout_replacements"] = {k: v for k, v in substitutions.items() if v in present}
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
