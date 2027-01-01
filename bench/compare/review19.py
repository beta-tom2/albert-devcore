"""Audit 1.9 Git results offline. Use --sample N and --sample O for independent comparisons."""
import argparse
import json
from math import ceil
import random
import sys
sys.dont_write_bytecode = True
import paired
import review17
import review18
from review14 import HERE, read, require, source

REPLAYS = ("JK", "MASS", "L", "M", "LM")
UNAVAILABLE = "puppeteer/puppeteer"


def exclusions(pins):
    """Exclude earlier projects, including reserves, and recorded evaluation commits."""
    manifests = ("pilot", "cohort", "forecast", "confirm", "review-git16", "review-git17",
                 "review-git18", "confirm-git18", "mass-git18")
    history = [p for name in manifests for p in source(name + ".json")]
    prior = {p["project"].casefold() for p in history}
    boundaries = {p[k] for p in history for k in ("train", "tip")}
    commits = set()
    for name in ["field", "mass"] + ["group-" + c for c in "abcdefghijk"]:
        with (HERE / (name + "-results.jsonl")).open(encoding="utf-8") as lines:
            for line in lines:
                row = json.loads(line, object_pairs_hook=paired.unique_keys)
                prior.add(row["project"].casefold())
                boundaries.update((row["train"], row["tip"]))
                commits.update(row["commits"])
    require(not prior.intersection(p["project"].casefold() for p in pins), "Overlapping holdout manifest")
    # A renamed project may resolve to an already measured repository.
    revisions = [p[k] for p in pins for k in ("train", "tip")]
    require(len(set(revisions)) == len(revisions) and not boundaries.intersection(revisions),
            "Repeated window boundary")
    return commits


def check_replay(rows, originals, baseline='regular'):
    """Lock the reference and the 1.8 default, including their rare-file summaries."""
    require(rows and len(rows) == len(originals), "Incomplete replay")
    for row, original in zip(rows, originals, strict=True):
        require(all(row[k] == original[k] for k in ("project", "group", "train", "tip", "window", "commits")),
                "Different replay experiment")
        for key in ("scores", "rare"):
            require(row[key]["baseline"] == original[key][baseline], "1.8 " + key + " differ")
            require(row[key]["repowise"] == original[key]["repowise"], "Reference " + key + " differ")


def check_order_only(rows):
    # The collector checks actual paths before aggregation. Verify the retained
    # query, answer and top-three counts for each commit and each rare subset.
    def check(a, b):
        require(a[:2] == b[:2] and a[3] == b[3], "Ranking changed more than first hits")

    for row in rows:
        scores, rare = row["scores"], row["rare"]
        for a, b in zip(scores["regular"], scores["baseline"], strict=True):
            check(a, b)
        check(rare["regular"], rare["baseline"])
        require(row["diagnostics"]["regular"] == row["diagnostics"]["baseline"], "Diagnostics changed")


def manifest(name):
    pins = review18.manifest(name)
    require(len(pins) >= 24 and all(sum(p["group"] == "mono" for p in pins[i:i+12]) == 6
                                    for i in (0, 12)), "Expected two balanced samples")
    for p in pins:
        require(all(type(p.get(k)) is int for k in ("events", "queries", "large", "mass_queries"))
                and 15 <= p["events"] <= 200 and 2*p["events"] <= p["queries"] <= 3000,
                "Invalid window metadata")
    return pins


def check_window(rows, pins, seen):
    """Match the exact planned projects. The failed O window has no eligible reserve."""
    expected = {p["project"]: p for p in pins}
    require(len(rows) == len(expected) == len(pins) and {r["project"] for r in rows} == set(expected),
            "Missing or unexpected confirmation project")
    for row in rows:
        pin = expected[row["project"]]
        require(all(row[k] == pin[k] for k in ("train", "tip", "group")) and row["window"] == 200,
                "Confirmation revision or window mismatch")
    review18.check_sizes(rows, pins)
    review18.check_rows(rows, seen)
    check_order_only(rows)


def confirmation(groups, pins, seen, original_only):
    # Keep the original 23 scores intact. The supplemental reader was used
    # only for the failed project, never for a second score on a completed one.
    missing = [p for p in pins[12:24] if p["project"] == UNAVAILABLE]
    require(len(missing) == 1 and missing[0]["group"] == "mono"
            and not any(p["group"] == "mono" for p in pins[24:]), "Unexpected reserve or missing window")
    for key, planned in (("N", pins[:12]), ("O", pins[12:24])):
        rows = read(f"group-{key.lower()}-results.jsonl")
        check_window(rows, [p for p in planned if p["project"] != UNAVAILABLE], seen)
        groups[key] = rows
    groups["NO"] = sorted(groups["N"] + groups["O"], key=lambda r: r["project"].casefold())
    if not original_only:
        recovered = read("recovered-19.jsonl")
        check_window(recovered, missing, seen)
        groups["RECOVERED"] = sorted(groups["NO"] + recovered, key=lambda r: r["project"].casefold())


def datasets(*, candidate_only=False, replays_only=False, original_only=False):
    first = manifest("review-git19.json")
    confirm = [] if candidate_only or replays_only else manifest("confirm-git19.json")
    earlier = {p["project"].casefold() for p in first}
    require(not earlier.intersection(p["project"].casefold() for p in confirm),
            "Confirmation overlaps the first candidate")
    seen = exclusions(first + confirm)
    prior, _ = review18.datasets()
    groups = {}

    def replay(key, originals, baseline, suffix=""):
        rows = read(f"replay-{key.lower()}19{suffix.lower()}.jsonl")
        require(len(rows) == (12 if key == "MASS" else 24), "Incomplete replay " + key)
        check_replay(rows, originals, baseline)
        review18.check_rows(rows, set())
        check_order_only(rows)
        groups[key + suffix] = rows

    for key in ("JK", "MASS"):
        replay(key, prior[key], "regular", "RC")
    replacements = review18.holdout(groups, "LM", first, seen, "RC")
    require(not replacements, "Unexpected first-candidate substitution")
    check_order_only(groups["LMRC"])
    if candidate_only:
        return groups, replacements

    # L/M is now development evidence. Reuse its original 1.8 and reference counts.
    for key in ("JK", "MASS", "LM"):
        replay(key, groups[key + "RC"], "baseline")
    for key in ("L", "M"):
        projects = {row["project"] for row in groups[key + "RC"]}
        groups[key] = [row for row in groups["LM"] if row["project"] in projects]
    if not replays_only:
        confirmation(groups, confirm, seen, original_only)
    return groups, replacements


def first_interval(rows, trials=paired.TRIALS):
    """Same paired draws as review17.intervals, restricted to first hits vs 1.8."""
    rng = random.Random(paired.SEED)
    projects = [[(a[0], a[2] - b[2]) for a, b in zip(row["scores"]["regular"], row["scores"]["baseline"], strict=True)]
                for row in rows]
    values = []
    for _ in range(trials):
        draw = []
        for project in rng.choices(projects, k=len(projects)):
            draw.extend(rng.choices(project, k=len(project)))
        queries, hits = zip(*draw)
        values.append(100 * sum(hits) / sum(queries))
    values.sort()
    return [values[ceil(p * trials / 1000) - 1] for p in (25, 975)]


def analyze(rows, sample, full=True):
    result = review18.analyze(rows, sample, full)
    result["replay"] = sample in REPLAYS + ("JKRC", "MASSRC")
    result["supplemental"] = sample == "RECOVERED"
    result["missing_projects"] = [UNAVAILABLE] if sample in ("O", "NO") else []
    overall = result["overall"]
    modes = overall["modes"]
    hits = modes["regular"]["hit_at_1"] - modes["baseline"]["hit_at_1"]
    result["first_vs_18"] = dict(hit_delta=hits, delta_pp=100 * hits / overall["queries"])
    if full:
        result["first_vs_18"]["ci95_pp"] = first_interval(rows)
        gate = result["gate"]
        checks = gate["checks"]
        checks["fresh"] = sample in ("N", "O", "NO")
        checks["complete_cohort"] = sample == "N" and len(rows) == 12
        gate["passed"] = all(checks.values())
        # A combined sample or a replay cannot replace either independent check.
        result["superior_on_cohort"] = (sample in ("N", "O") and gate["passed"] and
                                        all(lo > 0 for lo, _ in modes["regular"]["ci95_pp"].values()))
    return result


def markdown(result, sizes):
    report = review18.markdown(result, sizes).replace("DevCore 1.8", "DevCore 1.9", 1)
    if result["supplemental"]:
        report = report.replace("RECOVERED original evaluation", "supplemental evaluation", 1)
        report += "\n\nThe recovered window used a revised Git reader. This sample cannot qualify for parity or superiority."
    if result["missing_projects"]:
        report += f"\n\nThe original O sample is incomplete. {UNAVAILABLE} failed twice and had no matching reserve."
    first = result["first_vs_18"]
    report += f"\n\nFirst hits vs 1.8 (baseline) {first['hit_delta']:+d} ({first['delta_pp']:+.2f} pp)"
    if "ci95_pp" in first:
        lo, hi = first["ci95_pp"]
        report += f", paired 95% interval [{lo:+.2f}, {hi:+.2f}] pp"
        if result["sample"] in ("N", "O"):
            report += "\n\nSuperiority check for this cohort " + (
                "passed" if result["superior_on_cohort"] else "failed")
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample", choices=("N", "O", "NO", "RECOVERED") + REPLAYS + tuple(k + "RC" for k in REPLAYS))
    parser.add_argument("--group", choices=["single", "mono"])
    parser.add_argument("--summary", action="store_true", help="Skip bootstrap")
    parser.add_argument("--by-size", action="store_true", help="Group by eligible change size, skip bootstrap")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    key = args.sample or "NO"
    groups, substitutions = datasets(candidate_only=key.endswith("RC"), replays_only=key in REPLAYS,
                                     original_only=key != "RECOVERED" and any(vars(args).values()))
    if not any(vars(args).values()):
        print("Verified both builds, 23 original N/O histories, one separate recovery, "
              "48 J/K and L/M replays and 12 enriched windows.")
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        present = {r["project"] for r in selected}
        data["holdout_replacements"] = {k: v for k, v in substitutions.items() if v in present}
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
