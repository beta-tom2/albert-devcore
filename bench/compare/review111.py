"""Audit default Git suggestions offline. Judge R and S independently."""
import argparse
import json
from math import ceil, fsum
import random
import re
import sys
sys.dont_write_bytecode = True
import paired
import review17
import review18
import review110
from review14 import require
from review17 import METRICS
from review19 import first_interval
from review110 import DIAGNOSTICS, check_shortlist, read, summarize, valid_counts

MODES = ("baseline", "regular", "repowise")
REPLAYS = ("PQ", "MASS")


def manifest():
    pins = review18.manifest("review-git111.json")
    require(len(pins) >= 24 and all(sum(p["group"] == "mono" for p in pins[i:i+12]) == 6
                                    for i in (0, 12)), "Expected two balanced samples")
    for p in pins:
        require(all(type(p.get(k)) is int for k in ("events", "queries", "large", "mass_queries"))
                and 12 <= p["events"] <= 200 and 2*p["events"] <= p["queries"] <= 3200
                and 0 <= p["large"] <= p["events"] and 97*p["large"] <= p["mass_queries"] <= p["queries"],
                "Invalid window metadata")
    return pins


def exclusions(pins):
    seen = review110.exclusions(pins)
    previous = review110.manifest()
    projects = {p["project"].casefold() for p in previous}
    revisions = {p[k] for p in previous for k in ("train", "tip")}
    require(not projects.intersection(p["project"].casefold() for p in pins), "Previously selected project")
    require(not revisions.intersection(p[k] for p in pins for k in ("train", "tip")), "Previous revision")
    for group in ("p", "q"):
        for row in review110.read(f"group-{group}-results.jsonl"):
            seen.update(row["commits"])
    return seen


def check_replay(rows, originals, *, version="1.10"):
    require(rows and len(rows) == len(originals), "Incomplete replay")
    for row, original in zip(rows, originals, strict=True):
        require(all(row[k] == original[k] for k in ("project", "group", "train", "tip", "window", "commits")),
                "Different replay window or sequence")
        require(row["diagnostics"]["baseline"] == original["diagnostics"]["regular"],
                version + " diagnostics differ")
        for key in ("scores", "rare"):
            require(row[key]["baseline"] == original[key]["regular"], version + " " + key + " differ")
            require(row[key]["repowise"] == original[key]["repowise"], "Reference " + key + " differ")


def check_append(before, after):
    """The live collector checks each path prefix before discarding names."""
    check_shortlist(before, after)
    # First hits can only be gained on previously unanswered queries. Each
    # such gain is also a new top-three hit, including in the rare subset.
    require(0 <= after[2] - before[2] <= min(after[1] - before[1], after[3] - before[3]),
            "First hits contradict append-only suggestions")


def check_rows(rows, seen, *, compare=check_append):
    require(rows and len({r["project"].casefold() for r in rows}) == len(rows), "Empty or duplicate projects")
    for row in rows:
        scores, rare, diagnostics = row["scores"], row["rare"], row["diagnostics"]
        require(set(scores) == set(rare) == set(MODES), "Unexpected profiles")
        commits = row["commits"]
        require(row["group"] in ("single", "mono") and re.fullmatch(r"[\w.-]+/[\w.-]+", row["project"]),
                "Invalid project")
        require(isinstance(commits, list) and commits and all(isinstance(c, str) and
                re.fullmatch("[0-9a-f]{40}", c) for c in commits), "Invalid test commits")
        require(len(commits) == len(set(commits)) and not seen.intersection(commits), "Repeated test commit")
        for values in scores.values():
            require(isinstance(values, list) and len(values) == len(commits)
                    and all(valid_counts(v) and v[0] >= 2 for v in values), "Invalid scores")
        for values in zip(*(scores[m] for m in MODES), strict=True):
            require(len({v[0] for v in values}) == 1, "Query counts differ")
            compare(values[0], values[1])
        require(set(diagnostics) == {"regular", "baseline"}, "Unexpected diagnostics")
        for reason in ("filtered-focus", "filtered-targets"):
            require(diagnostics["baseline"].get(reason, 0) == diagnostics["regular"].get(reason, 0),
                    "Default inventory changed")
        for mode, counts in diagnostics.items():
            require(set(counts) <= DIAGNOSTICS and all(type(n) is int and n >= 0 for n in counts.values())
                    and sum(counts.values()) == sum(v[0] for v in scores[mode])
                    and counts.get("hit", 0) == sum(v[3] for v in scores[mode]), "Inconsistent diagnostics")
            # A filtered focus never produces an answer. Filtered targets
            # allow a suggestion but cannot produce a hit.
            unanswered = sum(n - a for n, a, _, _ in scores[mode])
            missing = counts.get("filtered-focus", 0) + sum(v for k, v in counts.items() if k.startswith("empty-"))
            require(missing <= unanswered <= missing + counts.get("filtered-targets", 0),
                    "Unanswered queries contradict filter diagnostics")
        ordinary = {}
        for mode, subset in rare.items():
            require(valid_counts(subset) and valid_counts(rare["regular"]) and subset[0] == rare["regular"][0],
                    "Invalid rare counts")
            totals = map(sum, zip(*scores[mode]))
            ordinary[mode] = [n - s for n, s in zip(totals, subset)]
            require(valid_counts(ordinary[mode]), "Invalid non-rare counts")
        for subset in (rare, ordinary):
            compare(subset["baseline"], subset["regular"])
        seen.update(commits)


def datasets(*, replays_only=False):
    prior, _ = review110.datasets()
    groups, replacements = {}, {}
    for key in REPLAYS:
        rows = read(f"replay-{key.lower()}111.jsonl")
        check_rows(rows, set())
        check_replay(rows, prior[key])
        groups[key] = rows
    if not replays_only:
        pins = manifest()
        seen = exclusions(pins)
        slots = [{k: p[k] for k in ("project", "group", "train", "tip")} for p in pins]
        reserves = slots[24:]
        for key, start in (("R", 0), ("S", 12)):
            rows = read(f"group-{key.lower()}-results.jsonl")
            check_rows(rows, seen)
            replacements.update(review17.select(rows, slots[start:start+12], reserves))
            review18.check_sizes(rows, pins)
            groups[key] = rows
        groups["RS"] = sorted(groups["R"] + groups["S"], key=lambda row: row["project"].casefold())
    return groups, replacements


def rare_summary(rows):
    # The rare subset is archived only as project totals. No per-commit rates.
    return dict(queries=sum(r["rare"]["regular"][0] for r in rows),
                modes={m: summarize([r["rare"][m] for r in rows]) for m in MODES})


def describe(rows):
    sample = dict(repositories=len(rows), commits=sum(len(r["commits"]) for r in rows),
                  queries=sum(v[0] for r in rows for v in r["scores"]["regular"]), modes={})
    for mode in MODES:
        scores = [v for row in rows for v in row["scores"][mode]]
        entry = summarize(scores)
        entry["rates_pct"]["top3_commit"] = 100 * fsum(v[3] / v[0] for v in scores) / len(scores)
        sample["modes"][mode] = entry
    ref = sample["modes"]["repowise"]
    for entry in sample["modes"].values():
        entry["delta_pp"] = {k: entry["rates_pct"][k] - ref["rates_pct"][k] for k in METRICS}
        entry["delta_pp"]["top3_query"] = 100 * (entry["hit_at_3"] - ref["hit_at_3"]) / sample["queries"]
    return sample


def leave_one_out(rows):
    """Sensitivity to individual projects. The gates always use all projects."""
    results = {}
    if len(rows) > 1:
        for i, row in enumerate(rows):
            subset = describe(rows[:i] + rows[i+1:])
            modes = subset["modes"]
            results[row["project"]] = dict(queries=subset["queries"], commits=subset["commits"],
                                           delta_pp=modes["regular"]["delta_pp"],
                                           first_gain=modes["regular"]["hit_at_1"] - modes["baseline"]["hit_at_1"])
    return results


def split_sizes(rows):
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
            bands[key].append(dict(project=row["project"], commits=[row["commits"][i] for i in indices],
                                   scores={k: [values[i] for i in indices] for k, values in row["scores"].items()}))
    return bands


def intervals(rows, trials=paired.TRIALS):
    # One paired project/commit draw per trial keeps both releases aligned.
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


def first_gain(rows, summary, full):
    if not rows:
        return None
    modes = summary["modes"]
    hits = modes["regular"]["hit_at_1"] - modes["baseline"]["hit_at_1"]
    result = dict(hit_delta=hits, delta_pp=100 * hits / summary["queries"])
    if full:
        result["ci95_pp"] = first_interval(rows)
    return result


def analyze(rows, sample, full=True, *, cohorts=("R", "S"), baseline="110", per_group=6):
    require(rows, "No projects in the selected sample")
    overall = describe(rows)
    groups = {k: describe(part) for k in ("single", "mono") if (part := [r for r in rows if r["group"] == k])}
    parts = split_sizes(rows)
    small = parts.pop("2–5")
    sizes = {k: describe(part) for k, part in parts.items() if part}
    slices = {"2–5": describe(small) if small else None, "97+": sizes.get("97+")}
    # Condition the small-change bootstrap on projects with at least one such commit.
    data = dict(sample=sample, replay=sample in REPLAYS, overall=overall, groups=groups,
                by_size=sizes, slices=slices, rare=rare_summary(rows), leave_one_out=leave_one_out(rows))
    data["first_vs_" + baseline] = first_gain(rows, overall, full)
    data["small_first_vs_" + baseline] = first_gain(small, slices["2–5"], full)
    if full:
        modes = overall["modes"]
        data.update(trials=paired.TRIALS, seed=paired.SEED)
        for mode, bounds in intervals(rows).items():
            modes[mode]["ci95_pp"] = bounds
        ci = modes["regular"]["ci95_pp"]
        checks = dict(fresh=sample in cohorts or sample == "".join(cohorts),
                      complete_cohort=sample in cohorts and len(rows) == 2*per_group and
                      set(groups) == {"single", "mono"} and
                      all(part["repositories"] == per_group for part in groups.values()),
                      repositories=len(rows) >= max(paired.MIN_PROJECTS, 2*per_group),
                      commits=overall["commits"] >= paired.MIN_COMMITS,
                      **{metric: ci[metric][0] >= paired.MARGIN for metric in METRICS})
        data["gate"] = dict(mode="regular", minimum_lower_pp=paired.MARGIN, checks=checks, passed=all(checks.values()))
        data["superior_on_cohort"] = data["gate"]["passed"] and all(lo > 0 for lo, _ in ci.values())
    return data


def markdown(data, sizes, *, version="1.11", baseline="1.10", cohorts=("R", "S")):
    label = "replay" if data["replay"] else "holdout"
    lines = [f"## DevCore {version} · {data['sample']} {label}", "",
             f"The baseline is {baseline}. Both versions use default privacy settings.", "",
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
    for label, prefix in (("All", ""), ("2", "two_"), ("3–5", "three_five_"), ("2–5", "small_")):
        first = data.get(prefix + "first_vs_" + baseline.replace(".", ""))
        if first:
            lines.extend(["", f"{label} first hits vs {baseline} {first['hit_delta']:+d} ({first['delta_pp']:+.2f} pp)"])
            if "ci95_pp" in first:
                lo, hi = first["ci95_pp"]
                lines[-1] += f", paired 95% interval [{lo:+.2f}, {hi:+.2f}] pp"
    if data["leave_one_out"]:
        gaps = [entry["delta_pp"] for entry in data["leave_one_out"].values()]
        lines.extend(["", "Range of differences vs Repowise when omitting one project at a time (pp)", ""])
        for name in METRICS:
            values = [gap[name] for gap in gaps]
            lines.append(f"- {name} {min(values):+.2f} to {max(values):+.2f}")
    if "gate" in data:
        lines.extend(["", f"Paired gaps vs Repowise in pp ({data['trials']} draws, seed {data['seed']}).", "",
                      "| Mode | Top 3 / commit | Top 3 / query | First | Answered |", "| --- | ---: | ---: | ---: | ---: |"])
        for mode in MODES[:-1]:
            entry = data["overall"]["modes"][mode]
            values = [f"{entry['delta_pp'][m]:+.2f} [{lo:+.2f}, {hi:+.2f}]"
                      for m, (lo, hi) in entry["ci95_pp"].items()]
            lines.append(f"| {mode} | " + " | ".join(values) + " |")
        failed = [k for k, v in data["gate"]["checks"].items() if not v]
        lines.extend(["", "Default parity check " + ("failed on " + ", ".join(failed) if failed else "passed")])
        if data["sample"] in cohorts:
            lines.append("Superiority check for this cohort " + ("passed" if data["superior_on_cohort"] else "failed"))
    for name, substitute in data.get("holdout_replacements", {}).items():
        lines.extend(["", f"Holdout substitution for {name} used {substitute}."])
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample", choices=("R", "S", "RS") + REPLAYS)
    parser.add_argument("--group", choices=["single", "mono"])
    parser.add_argument("--summary", action="store_true", help="Skip bootstrap")
    parser.add_argument("--by-size", action="store_true", help="Group by eligible change size, skip bootstrap")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    key = args.sample or "RS"
    groups, substitutions = datasets(replays_only=key in REPLAYS)
    if not any(vars(args).values()):
        print("Verified 24 fresh histories, 24 previous windows and 12 enriched mass windows.", substitutions)
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size))
        present = {r["project"] for r in selected}
        data["holdout_replacements"] = {k: v for k, v in substitutions.items() if v in present}
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
