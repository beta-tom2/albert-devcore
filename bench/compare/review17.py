"""Verify frozen 1.7 data offline. Use --sample FG for paired differences, --by-size for counts."""
import argparse
import json
from math import ceil, fsum
import random
import sys
sys.dont_write_bytecode = True
import paired
import review16
from review14 import HERE, read, require, source, verify

METRICS = ("top3_commit", "top3_query", "top1_query", "answered_query")
MODES = ("baseline", "regular", "moves", "expanded", "repowise")
BANDS = ((2, "2"), (5, "3–5"), (10, "6–10"), (24, "11–24"), (96, "25–96"), (None, "97+"))


def check_replay(rows, originals):
    """Both sequences are sorted by project by paired.read_rows."""
    require(len(rows) == len(originals) == 24, "Incomplete DE replay")
    for row, old in zip(rows, originals, strict=True):
        for key in ("project", "group", "train", "tip", "window", "commits"):
            require(row[key] == old[key], "Replay changed " + key)
        require(row["scores"]["baseline"] == old["scores"]["regular"], "1.6 scores differ")
        require(row["scores"]["repowise"] == old["scores"]["repowise"], "Reference differs")


def select(rows, planned, reserves):
    """Assign the first available same-category reserve to each gap in manifest order."""
    selected, replacements = [], {}
    present = {row["project"] for row in rows}
    for entry in planned:
        if entry["project"] not in present:
            replacement = next((r for r in reserves if r["group"] == entry["group"]), None)
            require(replacement and replacement["project"] in present,
                    "Expected the next eligible reserve for " + entry["project"])
            replacements[entry["project"]] = replacement["project"]
            reserves.remove(replacement)
            entry = replacement
        selected.append(entry)
    verify(rows, selected)
    return replacements


def datasets():
    original = review16.datasets()["DE"]
    groups = {"DE": read("replay-de17.jsonl")}
    check_replay(groups["DE"], original)
    seen = {row["project"].casefold() for name in ("pilot", "cohort", "forecast", "confirm", "review-git16")
            for row in source(name + ".json")}
    with (HERE / "field-results.jsonl").open(encoding="utf-8") as stream:
        seen.update(json.loads(line)["project"].casefold() for line in stream)
    manifest = source("review-git17.json")
    require(len(manifest) >= 24, "Incomplete 1.7 manifest")
    require(len({r["project"].casefold() for r in manifest}) == len(manifest), "Duplicate frozen project")
    reserves = manifest[24:]
    replacements = {}
    for name, start in (("F", 0), ("G", 12)):
        rows = read(f"group-{name.lower()}-results.jsonl")
        replacements.update(select(rows, manifest[start:start+12], reserves))
        for row in rows:
            key = row["project"].casefold()
            require(key not in seen, "Previously measured project " + key)
            seen.add(key)
            require(set(row["diagnostics"]) >= {"regular", "baseline"}, "Missing diagnostics")
        groups[name] = rows
    for name in ("DE", "F", "G"):
        for row in groups[name]:
            require(set(row["scores"]) == set(MODES), "Unexpected modes")
            for counts in row.get("diagnostics", {}).values():
                require(all(type(n) is int and n >= 0 for n in counts.values()), "Invalid diagnostic count")
        rare_summary(groups[name], name == "DE")
    groups["FG"] = sorted(groups["F"] + groups["G"], key=lambda r: r["project"].casefold())
    return groups, replacements


def describe(rows):
    sample = paired.describe(rows)
    modes = sample["modes"]
    ref_hits = modes["repowise"]["hit_at_3"]
    for entry in modes.values():
        entry["rates_pct"]["top3_query"] = 100 * entry["hit_at_3"] / sample["queries"]
        entry["delta_pp"]["top3_query"] = 100 * (entry["hit_at_3"] - ref_hits) / sample["queries"]
    return sample


def by_size(rows):
    buckets = {name: [] for _, name in BANDS}
    for row in rows:
        positions = {}
        for i, (n, *_) in enumerate(row["scores"]["regular"]):
            band = next(name for end, name in BANDS if end is None or n <= end)
            positions.setdefault(band, []).append(i)
        for band, indices in positions.items():
            buckets[band].append(dict(commits=[row["commits"][i] for i in indices],
                                      scores={k: [values[i] for i in indices] for k, values in row["scores"].items()}))
    return {k: describe(part) for k, part in buckets.items() if part}


def rare_summary(rows, replay):
    """Only per-project totals were recorded here. No per-commit rate or paired CI."""
    modes = MODES[:-1] if replay else MODES
    totals = {mode: [0] * 4 for mode in modes}
    for row in rows:
        counts = row["rare"]
        require(set(counts) == set(modes), "Unexpected rare modes")
        for mode, subset in counts.items():
            require(len(subset) == 4 and all(type(n) is int for n in subset), "Invalid rare counts")
            require(subset[0] == counts["regular"][0], "Different rare query totals")
            full = list(map(sum, zip(*row["scores"][mode])))
            for n, answered, first, three in (subset, [a-b for a, b in zip(full, subset)]):
                require(0 <= first <= three <= answered <= n, "Rare counts inconsistent with overall scores")
            totals[mode] = [a+b for a, b in zip(totals[mode], subset)]
    result = {"queries": totals["regular"][0], "modes": {}}
    for mode, (n, answered, first, three) in totals.items():
        rates = {k: 100 * v / n if n else None for k, v in zip(METRICS[1:], (three, first, answered))}
        result["modes"][mode] = dict(answered=answered, hit_at_1=first, hit_at_3=three, rates_pct=rates)
    return result


def intervals(rows, trials=paired.TRIALS):
    # One shared draw for all metrics and modes. The query-weighted rate needs
    # raw hit differences as well as the per-commit rates in the 1.6 estimator.
    rng = random.Random(paired.SEED)
    samples = {mode: {m: [] for m in METRICS} for mode in MODES[:-1]}
    projects = []
    for row in rows:
        records = []
        for i, (n, answered, first, three) in enumerate(row["scores"]["repowise"]):
            record = [n]
            for mode in samples:
                _, a, h1, h3 = row["scores"][mode][i]
                record.extend(((h3 - three) / n, h3 - three, h1 - first, a - answered))
            records.append(record)
        projects.append(records)
    for _ in range(trials):
        draw = []
        for project in rng.choices(projects, k=len(projects)):
            draw.extend(rng.choices(project, k=len(project)))
        columns = zip(*draw)
        queries = sum(next(columns))
        for series in samples.values():
            series["top3_commit"].append(100 * fsum(next(columns)) / len(draw))
            for metric in METRICS[1:]:
                series[metric].append(100 * sum(next(columns)) / queries)
    for series in samples.values():
        for key, values in series.items():
            values.sort()
            series[key] = [values[ceil(p * trials / 1000) - 1] for p in (25, 975)]
    return samples


def analyze(rows, sample, full=True):
    overall = describe(rows)
    groups = {k: describe(part) for k in ("single", "mono") if (part := [r for r in rows if r["group"] == k])}
    result = dict(sample=sample, replay=sample == "DE", overall=overall, groups=groups, by_size=by_size(rows),
                  rare=rare_summary(rows, sample == "DE"))
    if full:
        result.update(trials=paired.TRIALS, seed=paired.SEED)
        for mode, bounds in intervals(rows).items():
            overall["modes"][mode]["ci95_pp"] = bounds
        ci = overall["modes"]["regular"]["ci95_pp"]
        checks = dict(fresh=sample != "DE", repositories=len(rows) >= paired.MIN_PROJECTS,
                      commits=overall["commits"] >= paired.MIN_COMMITS,
                      **{metric: ci[metric][0] >= paired.MARGIN for metric in METRICS})
        result["gate"] = dict(mode="regular", minimum_lower_pp=paired.MARGIN, checks=checks,
                              passed=all(checks.values()))
    return result


def markdown(result, sizes):
    title = "DE training replay" if result["replay"] else "Holdout " + result["sample"]
    lines = ["## " + title, "", "| Sample | Mode | Commits | Queries | Top 3 / commit | Top 3 / query | First | Answered |",
             "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |"]
    for label, sample in [("All", result["overall"]), *result["by_size" if sizes else "groups"].items()]:
        for mode in MODES:
            entry = sample["modes"][mode]
            values = [f"{entry['rates_pct']['top3_commit']:.2f}%"]
            values.extend(f"{entry[key]} ({entry['rates_pct'][m]:.2f}%)"
                          for key, m in zip(("hit_at_3", "hit_at_1", "answered"), METRICS[1:]))
            lines.append(f"| {label} | {mode} | {sample['commits']} | {sample['queries']} | " + " | ".join(values) + " |")
    rare = result["rare"]
    if rare["queries"] and not sizes:
        lines += ["", f"Rare focus paths (0–2 observed seed commits), {rare['queries']} queries.",
                  "", "| Mode | Top 3 / query | First | Answered |", "| --- | ---: | ---: | ---: |"]
        for mode, entry in rare["modes"].items():
            rates = [f"{entry['rates_pct'][m]:.2f}%" for m in METRICS[1:]]
            lines.append(f"| {mode} | " + " | ".join(rates) + " |")
    if "gate" in result:
        lines += ["", f"Paired differences vs Repowise in pp, 95% intervals ({result['trials']} draws, seed {result['seed']}).",
                  "", "| Mode | Top 3 / commit | Top 3 / query | First | Answered |", "| --- | ---: | ---: | ---: | ---: |"]
        for mode in MODES[:-1]:
            entry = result["overall"]["modes"][mode]
            values = [f"{entry['delta_pp'][m]:+.2f} [{lo:+.2f}, {hi:+.2f}]" for m, (lo, hi) in entry["ci95_pp"].items()]
            lines.append(f"| {mode} | " + " | ".join(values) + " |")
        failed = [k for k, v in result["gate"]["checks"].items() if not v]
        lines += ["", "Default parity check " + ("failed on " + ", ".join(failed) if failed else "passed")]
    for original, reserve in result.get("holdout_replacements", {}).items():
        lines += ["", f"Holdout substitution for {original} used {reserve}."]
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample", choices=["DE", "F", "G", "FG"])
    parser.add_argument("--group", choices=["single", "mono"])
    parser.add_argument("--summary", action="store_true", help="Skip bootstrap")
    parser.add_argument("--by-size", action="store_true", help="Group by eligible files per change, skip bootstrap")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    groups, substitutions = datasets()
    if not any(vars(args).values()):
        print("Verified 24 training replays and 24 independent histories.", substitutions)
    else:
        key = args.sample or "FG"
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        data["holdout_replacements"] = substitutions
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
