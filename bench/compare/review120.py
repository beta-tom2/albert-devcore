"""Audit 1.20 Git context. Only AO and AP determine stability."""
import json
import sys

sys.dont_write_bytecode = True
import review119 as previous
import review118 as paired
import review117 as checks
from review112 import exclude_previous
from review118 import LABELS, audit, final111, read, require

PER_GROUP = 128
FRESH = ("AO", "AP", "AOAP")
REPLAYS = ("AMAN", *previous.REPLAYS)
SAMPLES = FRESH + REPLAYS


def manifest():
    pins = final111.manifest("review-git120.json", per_group=PER_GROUP)
    require([p["group"] for p in pins[4*PER_GROUP:]] == ["single"]*4 + ["mono"]*4,
            "Expected four reserves per stratum")
    return pins


def exclusions(pins):
    earlier = previous.manifest()
    seen = exclude_previous(pins, previous.exclusions(pins), earlier, previous.FRESH[:2])
    require(set(map(final111.owner, pins)).isdisjoint(map(final111.owner, earlier)),
            "Repeated owner from 1.19")
    require(seen.isdisjoint(p[k] for p in pins for k in ("train", "tip")),
            "Repeated test commit at a window boundary")
    return seen


def validate(rows):
    previous.validate(rows, "1.20")


def trace(before, after):
    """Include recovery of the 1.19 single-project misses, separate from the pooled trace."""
    totals = previous.trace(before, after)
    def single(rows):
        return [r for r in rows if r["group"] == "single"]
    subset = single(after)
    if subset:
        part = previous.trace(single(before), subset)["3–5"]
        gained = lost = 0
        for row in subset:
            for score, switch in zip(row["scores"]["regular"], row["triple_switches"], strict=True):
                if 3 <= score[0] <= 5:
                    gained += switch[0]
                    lost += switch[1]
        totals["single 3–5"] = dict(part, gained=gained, displaced=lost)
    return totals


def by_structure(name):
    """Combine the two independently reviewable files in the original audit order."""
    rows = []
    for group in checks.STRUCTURES:
        part = read(f"{name.removesuffix('.jsonl')}-{group}.jsonl")
        require(all(row["group"] == group for row in part), "Wrong project structure")
        rows.extend(part)
    return sorted(rows, key=lambda row: row["project"].casefold())


def datasets(*, replays_only=False):
    prior, _ = previous.datasets()
    groups, replacements, seen = {}, {}, set()
    for key in REPLAYS:
        reader = by_structure if key == "AMAN" else read
        rows = reader(f"replay-{key.lower()}120.jsonl")
        previous.verify_replay(rows, prior[key], seen, version="1.20", baseline="1.19")
        groups[key] = rows
    trace(prior["AMAN"], groups["AMAN"])
    if not replays_only:
        pins = manifest()
        replacements = checks.holdout(groups, pins, seen | exclusions(pins), names=FRESH,
                                      per_group=PER_GROUP, reader=by_structure)
        validate(groups[FRESH[-1]])
    return groups, replacements


def comparison(rows, sample, full):
    return paired.comparison(rows, sample, full, fresh=FRESH, samples=SAMPLES,
                               per_group=PER_GROUP, baseline="119")


def decision(groups):
    return paired.decision(groups, fresh=FRESH, compare=comparison)


def analyze(rows, sample, full=True):
    data = comparison(rows, sample, full)
    return previous.details(rows, data, full, sample in REPLAYS, "119")


def markdown(data, sizes):
    return previous.markdown(data, sizes, version="1.20", baseline="1.19", fresh=FRESH)


if __name__ == "__main__":
    args = paired.arguments(__doc__, SAMPLES)
    key = args.sample or FRESH[-1]
    groups, substitutions = datasets(replays_only=key in REPLAYS)
    if args.ceiling:
        print(json.dumps({k: checks.privacy_ceiling(groups[k]) for k in FRESH[:2]}, indent=2))
    elif args.decision:
        print(json.dumps(decision(groups), indent=2))
    elif not any(vars(args).values()):
        count = sum(len(groups[k]) for k in REPLAYS)
        print(f"Verified {len(groups[key])} fresh histories and {count} 1.19 replays.", substitutions)
        earlier = read("group-am-results.jsonl") + read("group-an-results.jsonl")
        print("AM/AN top-three hits", trace(earlier, groups["AMAN"]))
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        present = {r["project"] for r in selected}
        data["holdout_replacements"] = {k: v for k, v in substitutions.items() if v in present}
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
