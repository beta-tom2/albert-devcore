"""Audit 1.10 Git results offline. Compare P and Q separately before drawing conclusions."""
import argparse
import json
from math import ceil, fsum
import random
import sys
sys.dont_write_bytecode = True
import paired
import review17
import review18
import review19
from review14 import HERE, require
from review17 import METRICS
from review19 import first_interval

MODES = ("baseline", "regular", "moves", "expanded", "outputs", "repowise")
REPLAYS = ("NO", "MASS")
DIAGNOSTICS = {"filtered-focus", "filtered-targets", "hit", "no-listed-match", "recurring-outside-top3",
               "empty-no-history", "empty-no-seed-edits", "empty-solo", "empty-no-partners",
               "empty-no-repeat", "empty-few", "empty-ready"}


def manifest():
    pins = review18.manifest("review-git110.json")
    require(len(pins) >= 24 and all(sum(p["group"] == "mono" for p in pins[i:i+12]) == 6
                                    for i in (0, 12)), "Expected two balanced samples")
    for p in pins:
        require(all(type(p.get(k)) is int for k in ("events", "queries", "large", "mass_queries"))
                and 12 <= p["events"] <= 200 and 2*p["events"] <= p["queries"] <= 3200
                and 0 <= p["large"] <= p["events"] and 97*p["large"] <= p["mass_queries"] <= p["queries"],
                "Invalid window metadata")
    return pins


def exclusions(pins):
    seen = review19.exclusions(pins)
    previous = review19.manifest("review-git19.json") + review19.manifest("confirm-git19.json")
    projects = {p["project"].casefold() for p in previous}
    revisions = {p[k] for p in previous for k in ("train", "tip")}
    require(not projects.intersection(p["project"].casefold() for p in pins), "Previously selected project")
    require(not revisions.intersection(p[k] for p in pins for k in ("train", "tip")), "Previous revision")
    for file in ("group-l-results", "group-m-results", "group-n-results", "group-o-results", "recovered-19"):
        for row in review19.read(file + ".jsonl"):
            seen.update(row["commits"])
    return seen


def check_replay(rows, originals):
    require(rows and len(rows) == len(originals), "Incomplete replay")
    for row, original in zip(rows, originals, strict=True):
        require(all(row[k] == original[k] for k in ("project", "group", "train", "tip", "window", "commits")),
                "Different replay window or sequence")
        require(row["diagnostics"]["baseline"] == original["diagnostics"]["regular"],
                "1.9 diagnostics differ")
        for key in ("scores", "rare"):
            require(row[key]["baseline"] == original[key]["regular"], "1.9 " + key + " differ")
            require(row[key]["repowise"] == original[key]["repowise"], "Reference " + key + " differ")


def read(name):
    with (HERE / name).open(encoding="utf-8") as stream:
        return sorted((json.loads(line, object_pairs_hook=paired.unique_keys) for line in stream),
                      key=lambda row: row["project"].casefold())


def valid_counts(values):
    if not isinstance(values, list) or len(values) != 4 or any(type(n) is not int for n in values):
        return False
    queries, answered, first, three = values
    return 0 <= first <= three <= answered <= queries


def check_shortlist(before, after):
    # The collector checks actual path membership. Also audit the saved
    # per-commit and rare totals after the per-query paths are discarded.
    require(after[1] >= before[1] and after[3] >= before[3], "Shortlist regression")


def check_rows(rows, seen):
    require(rows and len({r["project"].casefold() for r in rows}) == len(rows), "Empty or duplicate projects")
    for row in rows:
        scores, rare, diagnostics = row["scores"], row["rare"], row["diagnostics"]
        require(set(scores) == set(rare) == set(MODES), "Unexpected profiles")
        # Retain the established row checks, then validate the added output profile.
        paired.validate(dict(row, scores={k: scores[k] for k in review17.MODES}))
        require(isinstance(scores["outputs"], list) and len(scores["outputs"]) == len(row["commits"]) and
                all(valid_counts(v) and v[0] == base[0]
                    for v, base in zip(scores["outputs"], scores["regular"])), "Invalid output scores")
        require(not seen.intersection(row["commits"]), "Repeated test commit")
        seen.update(row["commits"])
        require(set(diagnostics) == {"regular", "baseline"}, "Unexpected diagnostics")
        for reason in ("filtered-focus", "filtered-targets"):
            require(diagnostics["baseline"].get(reason, 0) == diagnostics["regular"].get(reason, 0),
                    "Default inventory changed")
        for mode, counts in diagnostics.items():
            require(set(counts) <= DIAGNOSTICS and all(type(n) is int and n >= 0 for n in counts.values())
                    and sum(counts.values()) == sum(v[0] for v in scores[mode])
                    and counts.get("hit", 0) == sum(v[3] for v in scores[mode]), "Inconsistent diagnostics")
        for mode, subset in rare.items():
            require(valid_counts(subset) and valid_counts(rare["regular"]) and subset[0] == rare["regular"][0],
                    "Invalid rare counts")
            totals = map(sum, zip(*scores[mode]))
            require(valid_counts([n - s for n, s in zip(totals, subset)]), "Invalid non-rare counts")
        for before, after in zip(scores["baseline"], scores["regular"], strict=True):
            check_shortlist(before, after)
        check_shortlist(rare["baseline"], rare["regular"])


def datasets(*, replays_only=False):
    prior, _ = review19.datasets()
    groups, replacements = {}, {}
    for key, source in (("NO", "RECOVERED"), ("MASS", "MASS")):
        rows = read(f"replay-{key.lower()}110.jsonl")
        check_rows(rows, set())
        check_replay(rows, prior[source])
        groups[key] = rows
    if not replays_only:
        pins = manifest()
        seen = exclusions(pins)
        slots = [{k: p[k] for k in ("project", "group", "train", "tip")} for p in pins]
        reserves = slots[24:]
        for key, start in (("P", 0), ("Q", 12)):
            rows = read(f"group-{key.lower()}-results.jsonl")
            check_rows(rows, seen)
            replacements.update(review17.select(rows, slots[start:start+12], reserves))
            review18.check_sizes(rows, pins)
            groups[key] = rows
        groups["PQ"] = sorted(groups["P"] + groups["Q"], key=lambda row: row["project"].casefold())
    return groups, replacements


def summarize(scores):
    n, answered, first, three = map(sum, zip(*scores))
    rates = {k: 100 * v / n if n else None for k, v in zip(METRICS[1:], (three, first, answered))}
    return dict(answered=answered, hit_at_1=first, hit_at_3=three, rates_pct=rates)


def rare_summary(rows):
    # The rare subset is archived only as project totals. No per-commit rates.
    return dict(queries=sum(r["rare"]["regular"][0] for r in rows),
                modes={m: summarize([r["rare"][m] for r in rows]) for m in MODES})


def describe(rows):
    result = review17.describe(rows)
    scores = [v for row in rows for v in row["scores"]["outputs"]]
    entry = summarize(scores)
    rates = entry["rates_pct"]
    rates["top3_commit"] = 100 * fsum(v[3] / v[0] for v in scores) / len(scores)
    ref = result["modes"]["repowise"]
    entry["delta_pp"] = {k: rates[k] - ref["rates_pct"][k] for k in METRICS}
    entry["delta_pp"]["top3_query"] = 100 * (entry["hit_at_3"] - ref["hit_at_3"]) / result["queries"]
    result["modes"]["outputs"] = entry
    result["modes"] = {mode: result["modes"][mode] for mode in MODES}
    return result


def by_size(rows):
    bands = {name: [] for _, name in review17.BANDS}
    bands["2–5"] = []
    for row in rows:
        positions = {}
        for i, (n, *_) in enumerate(row["scores"]["regular"]):
            band = next(name for end, name in review17.BANDS if end is None or n <= end)
            positions.setdefault(band, []).append(i)
            if n <= 5:
                positions.setdefault("2–5", []).append(i)
        for key, indices in positions.items():
            bands[key].append(dict(commits=[row["commits"][i] for i in indices],
                                   scores={k: [values[i] for i in indices] for k, values in row["scores"].items()}))
    return {k: describe(part) for k, part in bands.items() if part}


def intervals(rows, trials=paired.TRIALS):
    # One paired project/commit draw per trial keeps all five profiles aligned.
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
    require(rows, "No projects in the selected sample")
    overall = describe(rows)
    groups = {k: describe(part) for k in ("single", "mono") if (part := [r for r in rows if r["group"] == k])}
    sizes = by_size(rows)
    slices = {"2–5": sizes.pop("2–5", None), "97+": sizes.get("97+")}
    modes = overall["modes"]
    hits = modes["regular"]["hit_at_1"] - modes["baseline"]["hit_at_1"]
    first = dict(hit_delta=hits, delta_pp=100 * hits / overall["queries"])
    data = dict(sample=sample, replay=sample in REPLAYS, overall=overall, groups=groups,
                by_size=sizes, slices=slices, rare=rare_summary(rows), first_vs_19=first)
    if full:
        data.update(trials=paired.TRIALS, seed=paired.SEED)
        first["ci95_pp"] = first_interval(rows)
        for mode, bounds in intervals(rows).items():
            modes[mode]["ci95_pp"] = bounds
        ci = modes["regular"]["ci95_pp"]
        checks = dict(fresh=sample in ("P", "Q", "PQ"),
                      complete_cohort=sample in ("P", "Q") and len(rows) == 12 and
                      all(part["repositories"] == 6 for part in groups.values()),
                      repositories=len(rows) >= paired.MIN_PROJECTS, commits=overall["commits"] >= paired.MIN_COMMITS,
                      **{metric: ci[metric][0] >= paired.MARGIN for metric in METRICS})
        data["gate"] = dict(mode="regular", minimum_lower_pp=paired.MARGIN, checks=checks, passed=all(checks.values()))
        data["superior_on_cohort"] = data["gate"]["passed"] and all(lo > 0 for lo, _ in ci.values())
    return data


def markdown(data, sizes):
    label = "replay" if data["replay"] else "holdout"
    lines = [f"## DevCore 1.10 · {data['sample']} {label}", "",
             "The baseline is 1.9. Only the default regular profile determines parity.",
             "The outputs profile enables --tracked-outputs separately.", "",
             "| Sample | Mode | Commits | Queries | Top 3 / commit | Top 3 / query | First | Answered |",
             "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |"]
    parts = data["groups"]
    if sizes:
        parts = {"2–5 combined": data["slices"]["2–5"], **data["by_size"]}
    if data["rare"]["queries"]:
        parts = {**parts, "Rare": data["rare"]}
    for key, part in [("All", data["overall"]), *parts.items()]:
        if not part:
            continue
        for mode in MODES:
            entry = part["modes"][mode]
            rates = entry["rates_pct"]
            values = [f"{rates['top3_commit']:.2f}%" if "top3_commit" in rates else "—"]
            values.extend(f"{entry[k]} ({rates[m]:.2f}%)"
                          for k, m in zip(("hit_at_3", "hit_at_1", "answered"), METRICS[1:]))
            lines.append(f"| {key} | {mode} | {part.get('commits','—')} | {part['queries']} | " + " | ".join(values) + " |")
    first = data["first_vs_19"]
    lines.extend(["", f"First hits vs 1.9 {first['hit_delta']:+d} ({first['delta_pp']:+.2f} pp)"])
    if "gate" in data:
        lo, hi = first["ci95_pp"]
        lines[-1] += f", paired 95% interval [{lo:+.2f}, {hi:+.2f}] pp"
        lines.extend(["", f"Paired gaps vs Repowise in pp ({data['trials']} draws, seed {data['seed']}).", "",
                      "| Mode | Top 3 / commit | Top 3 / query | First | Answered |", "| --- | ---: | ---: | ---: | ---: |"])
        for mode in MODES[:-1]:
            entry = data["overall"]["modes"][mode]
            values = [f"{entry['delta_pp'][m]:+.2f} [{lo:+.2f}, {hi:+.2f}]"
                      for m, (lo, hi) in entry["ci95_pp"].items()]
            lines.append(f"| {mode} | " + " | ".join(values) + " |")
        failed = [k for k, v in data["gate"]["checks"].items() if not v]
        lines.extend(["", "Default parity check " + ("failed on " + ", ".join(failed) if failed else "passed")])
        if data["sample"] in ("P", "Q"):
            lines.append("Superiority check for this cohort " + ("passed" if data["superior_on_cohort"] else "failed"))
    for name, substitute in data.get("holdout_replacements", {}).items():
        lines.extend(["", f"Holdout substitution for {name} used {substitute}."])
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample", choices=("P", "Q", "PQ") + REPLAYS)
    parser.add_argument("--group", choices=["single", "mono"])
    parser.add_argument("--summary", action="store_true", help="Skip bootstrap")
    parser.add_argument("--by-size", action="store_true", help="Group by eligible change size, skip bootstrap")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    key = args.sample or "PQ"
    groups, substitutions = datasets(replays_only=key in REPLAYS)
    if not any(vars(args).values()):
        print("Verified 24 fresh histories, 24 previous windows and 12 enriched mass windows.", substitutions)
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        present = {r["project"] for r in selected}
        data["holdout_replacements"] = {k: v for k, v in substitutions.items() if v in present}
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
