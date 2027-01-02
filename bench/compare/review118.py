"""Audit 1.18 Git history suggestions. Only AK and AL determine stability."""
import argparse
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
import review117 as previous
from review117 import LABELS, STRUCTURES, audit, final111, read, require

PER_GROUP = 24
FRESH = ("AK", "AL", "AKAL")
REPLAYS = ("AIAJ", *previous.REPLAYS)
SAMPLES = FRESH + REPLAYS


def manifest():
    pins = final111.manifest("review-git118.json", per_group=PER_GROUP)
    require([p["group"] for p in pins[4*PER_GROUP:]] == ["single"]*4 + ["mono"]*4,
            "Expected four reserves per stratum")
    return pins


def exclusions(pins):
    earlier = previous.manifest()
    seen = previous.exclude_previous(pins, previous.exclusions(pins), earlier, previous.FRESH[:2])
    # Earlier audits checked project slugs before they started enforcing
    # separate owner families. Include their reserves and field studies.
    owners = set(map(final111.owner, read("field-results.jsonl")))
    for stem in ("pilot", "cohort", "forecast", "confirm", "confirm-git18",
                 "mass-git18", "confirm-git19", "confirm-git111", "confirm-git112", "mass-git114",
                 *(f"review-git1{n}" for n in range(6, 18))):
        source = Path(__file__).with_name(stem + ".json")
        owners.update(map(final111.owner, json.loads(source.read_text(encoding="utf-8"))))
    require(owners.isdisjoint(map(final111.owner, pins)), "Repeated historical owner")
    require(seen.isdisjoint(p[k] for p in pins for k in ("train", "tip")),
            "Repeated test commit at a window boundary")
    return seen


def validate(rows):
    for row in rows:
        previous.as_baseline(row, version="1.18")


def verify_replay(rows, originals, seen):
    audit.check_replay(rows, [previous.as_baseline(r) for r in originals], version="1.17")
    for row, original in zip(rows, originals, strict=True):
        require(row.get("eligibility") == original["eligibility"], "Changed 1.17 eligibility counts")
    previous.check_rows(rows, seen)
    validate(rows)


def datasets(*, replays_only=False):
    prior, _ = previous.datasets()
    groups, replacements, seen = {}, {}, set()
    for key in REPLAYS:
        rows = read(f"replay-{key.lower()}118.jsonl")
        verify_replay(rows, prior[key], seen)
        groups[key] = rows
    previous.check_trace(prior["AIAJ"], groups["AIAJ"], groups["AIAJ"])
    if not replays_only:
        pins = manifest()
        replacements = previous.holdout(groups, pins, seen | exclusions(pins), names=FRESH, per_group=PER_GROUP)
        validate(groups[FRESH[-1]])
    return groups, replacements


def comparison(rows, sample, full, *, fresh=FRESH, samples=SAMPLES, per_group=PER_GROUP, baseline="117"):
    require(sample in samples, "Unknown sample")
    data = audit.analyze(rows, sample, full, cohorts=fresh[:2], baseline=baseline, per_group=per_group)
    if full:
        omissions = data["leave_one_out"]
        data["stable_on_cohort"] = (data["superior_on_cohort"] and len(omissions) == 2*per_group
                                     and all(entry["delta_pp"][k] > 0
                                             for entry in omissions.values() for k in audit.METRICS))
    return data


def decision(groups, *, fresh=FRESH, compare=comparison):
    """Use only the two independent cohorts from the validated dataset."""
    results = {}
    for sample in fresh[:2]:
        data = compare(groups[sample], sample, True)
        omitted = list(data["leave_one_out"].values())
        results[sample] = dict(parity=data["gate"]["passed"], superior_on_cohort=data["superior_on_cohort"],
                               stable_on_cohort=data["stable_on_cohort"],
                               lower_pp={k: v[0] for k, v in data["overall"]["modes"]["regular"]["ci95_pp"].items()},
                               min_after_omission_pp={k: min(e["delta_pp"][k] for e in omitted)
                                                      for k in audit.METRICS} if omitted else None)
    return dict(stable=all(item["stable_on_cohort"] for item in results.values()), cohorts=results)


def analyze(rows, sample, full=True):
    data = comparison(rows, sample, full)
    return previous.details(rows, data, full, sample in REPLAYS, "117", LABELS)


def markdown(data, sizes):
    lines = [audit.markdown(data, sizes, version="1.18", baseline="1.17", cohorts=FRESH[:2])]
    if "stable_on_cohort" in data and data["sample"] in FRESH[:2]:
        lines.append("Stable lead after each omission " + ("passed" if data["stable_on_cohort"] else "failed"))
    lines.extend(["", "Changes against 1.17 by structure. All queries count, including exclusions.", "",
                  "| Structure | Files | Queries | Open | First hit gain | Top 3 / commit gain (pp) |",
                  "| --- | --- | ---: | ---: | ---: | ---: |"])
    for group, parts in data["strata"].items():
        for label, part in parts.items():
            if part:
                lines.append(f"| {group} | {label} | {part['queries']} | {part['eligibility']['open_queries']} | "
                             f"{part['first_vs_117']['hit_delta']:+d} | {part['top3_commit_vs_117']['delta_pp']:+.3f} |")
    return "\n".join(lines)


def arguments(description, samples):
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("--sample", choices=samples)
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
    return args


if __name__ == "__main__":
    args = arguments(__doc__, SAMPLES)
    key = args.sample or FRESH[-1]
    groups, substitutions = datasets(replays_only=key in REPLAYS)
    if args.ceiling:
        print(json.dumps({k: previous.privacy_ceiling(groups[k]) for k in FRESH[:2]}, indent=2))
    elif args.decision:
        print(json.dumps(decision(groups), indent=2))
    elif not any(vars(args).values()):
        count = sum(len(groups[k]) for k in REPLAYS)
        print(f"Verified {len(groups[key])} fresh histories and {count} 1.17 replays.", substitutions)
        earlier = read("group-ai-results.jsonl") + read("group-aj-results.jsonl")
        print("AI/AJ first hits", previous.check_trace(earlier, groups["AIAJ"], groups["AIAJ"]))
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        present = {r["project"] for r in selected}
        data["holdout_replacements"] = {k: v for k, v in substitutions.items() if v in present}
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
