"""Audit 1.19 alternative Git companions. Only AM and AN determine stability."""
import json
import sys

sys.dont_write_bytecode = True
import review118 as previous
import review117 as checks
from review112 import exclude_previous
from review118 import LABELS, audit, final111, read, require

PER_GROUP = 48
FRESH = ("AM", "AN", "AMAN")
REPLAYS = ("AKAL", *previous.REPLAYS)
SAMPLES = FRESH + REPLAYS


def manifest():
    pins = final111.manifest("review-git119.json", per_group=PER_GROUP)
    require([p["group"] for p in pins[4*PER_GROUP:]] == ["single"]*4 + ["mono"]*4,
            "Expected four reserves per stratum")
    return pins


def exclusions(pins):
    earlier = previous.manifest()
    seen = exclude_previous(pins, previous.exclusions(pins), earlier, previous.FRESH[:2])
    require(set(map(final111.owner, pins)).isdisjoint(map(final111.owner, earlier)),
            "Repeated owner from 1.18")
    require(seen.isdisjoint(p[k] for p in pins for k in ("train", "tip")),
            "Repeated test commit at a window boundary")
    return seen


def validate(rows):
    for row in rows:
        checks.as_baseline(row, version="1.19")
        require(all(change == [0, 0] for change in row["switches"]), "Changed first suggestion hits")
        require(row["rare"]["regular"][:3] == row["rare"]["baseline"][:3], "Changed rare coverage or first hits")


def verify_replay(rows, originals, seen):
    audit.check_replay(rows, [checks.as_baseline(r, version="1.18") for r in originals], version="1.18")
    for row, original in zip(rows, originals, strict=True):
        require(row.get("eligibility") == original["eligibility"], "Changed 1.18 eligibility counts")
    checks.check_rows(rows, seen)
    validate(rows)


def trace(before, after):
    return checks.check_trace(before, after, after, top_three=True)


def datasets(*, replays_only=False):
    prior, _ = previous.datasets()
    groups, replacements, seen = {}, {}, set()
    for key in REPLAYS:
        rows = read(f"replay-{key.lower()}119.jsonl")
        verify_replay(rows, prior[key], seen)
        groups[key] = rows
    trace(prior["AKAL"], groups["AKAL"])
    if not replays_only:
        pins = manifest()
        replacements = checks.holdout(groups, pins, seen | exclusions(pins), names=FRESH, per_group=PER_GROUP)
        validate(groups[FRESH[-1]])
    return groups, replacements


def comparison(rows, sample, full):
    return previous.comparison(rows, sample, full, fresh=FRESH, samples=SAMPLES,
                               per_group=PER_GROUP, baseline="118")


def decision(groups):
    return previous.decision(groups, fresh=FRESH, compare=comparison)


def analyze(rows, sample, full=True):
    data = comparison(rows, sample, full)
    data = checks.details(rows, data, full, sample in REPLAYS, "118", LABELS)
    for group, parts in data["strata"].items():
        subset = [r for r in rows if r["group"] == group]
        changes = checks.breakdown([dict(r, switches=r["triple_switches"]) for r in subset])
        for label, part in parts.items():
            if part:
                part["triple_switches"] = changes["switches"][label]
    return data


def markdown(data, sizes):
    lines = [audit.markdown(data, sizes, version="1.19", baseline="1.18", cohorts=FRESH[:2])]
    if "stable_on_cohort" in data and data["sample"] in FRESH[:2]:
        lines.append("Stable lead after each omission " + ("passed" if data["stable_on_cohort"] else "failed"))
    lines.extend(["", "Top-three changes against 1.18. All queries count, including exclusions.", "",
                  "| Structure | Files | Queries | Open | Gained | Lost | Top 3 / commit gain (pp) |",
                  "| --- | --- | ---: | ---: | ---: | ---: | ---: |"])
    for group, parts in data["strata"].items():
        for label, part in parts.items():
            if part:
                moves = part["triple_switches"]
                lines.append(f"| {group} | {label} | {part['queries']} | {part['eligibility']['open_queries']} | "
                             f"{moves['gained']} | {moves['lost']} | {part['top3_commit_vs_118']['delta_pp']:+.3f} |")
    return "\n".join(lines)


if __name__ == "__main__":
    args = previous.arguments(__doc__, SAMPLES)
    key = args.sample or FRESH[-1]
    groups, substitutions = datasets(replays_only=key in REPLAYS)
    if args.ceiling:
        print(json.dumps({k: checks.privacy_ceiling(groups[k]) for k in FRESH[:2]}, indent=2))
    elif args.decision:
        print(json.dumps(decision(groups), indent=2))
    elif not any(vars(args).values()):
        count = sum(len(groups[k]) for k in REPLAYS)
        print(f"Verified {len(groups[key])} fresh histories and {count} 1.18 replays.", substitutions)
        earlier = read("group-ak-results.jsonl") + read("group-al-results.jsonl")
        print("AK/AL top-three hits", trace(earlier, groups["AKAL"]))
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        present = {r["project"] for r in selected}
        data["holdout_replacements"] = {k: v for k, v in substitutions.items() if v in present}
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
