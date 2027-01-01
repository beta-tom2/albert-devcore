"""Offline paired history comparison. The input must be an independent holdout.

One JSON object per repository. Scores for every mode follow the same commit
order, with [queries, answered, first hit, first-three hit] counts per change.
"""
import argparse
import json
from pathlib import Path
import random
import re
from math import ceil, fsum

CORE = ("regular", "baseline", "regular_sparse", "public", "public_sparse", "repowise")
ABLATIONS = ("moves", "short", "short_baseline")
MODES = CORE[:-1] + ABLATIONS + ("repowise",)
METRICS = ("top3_commit", "top1_query", "answered_query")
TRIALS, SEED = 10_000, 130
MIN_PROJECTS, MIN_COMMITS, MARGIN = 12, 300, -2


def unique_keys(items):
    result = {}
    for key, value in items:
        if key in result:
            raise ValueError(f"duplicate JSON key {key!r}")
        result[key] = value
    return result


def profile_names(row):
    if "expanded" in row["scores"]:
        names = ("regular", "baseline", "moves", "expanded", "repowise")
        if "public" in row["scores"]:
            names = CORE[:-1] + names[2:]
        return names
    return MODES if "moves" in row["scores"] else CORE


def validate(row):
    if not isinstance(row, dict):
        raise ValueError("expected repository object")
    name = row.get("project")
    if not isinstance(name, str) or not re.fullmatch(r"[\w.-]+(?:/[\w.-]+)?", name):
        raise ValueError("invalid project")
    if row.get("group") not in ("single", "mono"):
        raise ValueError("expected group single or mono")
    ids = row.get("commits")
    if not isinstance(ids, list) or not ids or not all(
        isinstance(s, str) and re.fullmatch(r"[0-9a-f]{40}(?:[0-9a-f]{24})?", s) for s in ids
    ) or len(set(ids)) != len(ids):
        raise ValueError("expected unique full commit IDs")
    scores = row.get("scores")
    if not isinstance(scores, dict) or set(scores) != set(profile_names(row)):
        raise ValueError(f"expected scores for {', '.join(CORE)} with optional {', '.join(ABLATIONS)}")
    for mode in profile_names(row):
        counts = scores[mode]
        if not isinstance(counts, list) or len(counts) != len(ids):
            raise ValueError(f"{mode}: expected one score per commit")
        for i, score in enumerate(counts):
            if not isinstance(score, list) or len(score) != 4 or any(type(x) is not int for x in score):
                raise ValueError(f"{mode} index {i}: expected four integer counts")
            n, answered, first, three = score
            if n < 2 or not 0 <= first <= three <= answered <= n:
                raise ValueError(f"{mode} index {i}: invalid counts")
            if n != scores["regular"][i][0]:
                raise ValueError(f"{mode} index {i}: query counts differ")


def read_rows(lines):
    rows = {}
    profiles = None
    for line_no, line in enumerate(lines, 1):
        try:
            row = json.loads(line, object_pairs_hook=unique_keys)
            validate(row)
            if profiles is not None and profile_names(row) != profiles:
                raise ValueError("inconsistent score profiles across projects")
            profiles = profile_names(row)
            name = row["project"].casefold()
            if name in rows:
                raise ValueError(f"duplicate project {name}")
            rows[name] = row
        except ValueError as exc:
            raise ValueError(f"line {line_no}: {exc}") from exc
    if not rows:
        raise ValueError("empty input")
    return [rows[k] for k in sorted(rows)]


def describe(rows):
    commits = sum(len(r["commits"]) for r in rows)
    queries = sum(s[0] for r in rows for s in r["scores"]["regular"])
    modes = {}
    for mode in profile_names(rows[0]):
        scores = [s for r in rows for s in r["scores"][mode]]
        _, answered, first, three = map(sum, zip(*scores))
        rates = dict(top3_commit=100 * fsum(s[3] / s[0] for s in scores) / commits,
                     top1_query=100 * first / queries, answered_query=100 * answered / queries)
        modes[mode] = dict(answered=answered, hit_at_1=first, hit_at_3=three, rates_pct=rates)
    ref = modes["repowise"]["rates_pct"]
    for entry in modes.values():
        entry["delta_pp"] = {m: entry["rates_pct"][m] - ref[m] for m in METRICS}
    return dict(repositories=len(rows), commits=commits, queries=queries, modes=modes)


def differences(row):
    # Keep every mode paired by storing all its differences on the same record.
    for i, (n, answered, first, three) in enumerate(row["scores"]["repowise"]):
        record = [n]
        for mode in profile_names(row)[:-1]:
            _, a, h1, h3 = row["scores"][mode][i]
            record.extend(((h3 - three) / n, h1 - first, a - answered))
        yield record


def intervals(rows, trials):
    rng = random.Random(SEED)
    groups = [list(differences(row)) for row in rows]
    samples = {mode: {m: [] for m in METRICS} for mode in profile_names(rows[0])[:-1]}
    for _ in range(trials):
        # Each copy of a repeated repository receives its own commit draws.
        draw = []
        for repo in rng.choices(groups, k=len(groups)):
            draw.extend(rng.choices(repo, k=len(repo)))
        columns = zip(*draw)
        queries = sum(next(columns))
        for series in samples.values():
            series["top3_commit"].append(100 * fsum(next(columns)) / len(draw))
            series["top1_query"].append(100 * sum(next(columns)) / queries)
            series["answered_query"].append(100 * sum(next(columns)) / queries)

    def percentile_range(values):
        values.sort()
        return [values[ceil(p * trials / 1000) - 1] for p in (25, 975)]

    return {mode: {m: percentile_range(v) for m, v in metrics.items()}
            for mode, metrics in samples.items()}


def analyze(rows, trials=TRIALS):
    overall = describe(rows)
    for mode, ci in intervals(rows, trials).items():
        overall["modes"][mode]["ci95_pp"] = ci
    regular = overall["modes"]["regular"]["ci95_pp"]
    checks = dict(repositories=len(rows) >= MIN_PROJECTS, commits=overall["commits"] >= MIN_COMMITS,
                  **{m: regular[m][0] >= MARGIN for m in METRICS})
    gate = dict(mode="regular", minimum_repositories=MIN_PROJECTS, minimum_commits=MIN_COMMITS,
                minimum_lower_pp=MARGIN, checks=checks, passed=all(checks.values()))
    groups = {}
    for group in ("single", "mono"):
        selected = [r for r in rows if r["group"] == group]
        if selected:
            groups[group] = describe(selected)
    projects = {r["project"]: dict(group=r["group"], **describe([r])) for r in rows}
    return dict(trials=trials, seed=SEED, gate=gate, overall=overall, groups=groups, projects=projects)


def markdown(result):
    gate = result["gate"]
    failed = [k for k, ok in gate["checks"].items() if not ok]
    status = "passed" if gate["passed"] else "not met (" + ", ".join(failed) + ")"
    lines = [
        f"Regular quantitative gate (>={MIN_PROJECTS} projects, >={MIN_COMMITS} commits, "
        f"all lower bounds >={MARGIN} pp) **{status}**",
        "",
        f"Paired bootstrap over projects then commits, {result['trials']} draws, seed {result['seed']}. "
        "Differences vs Repowise in percentage points with 95% percentile intervals.",
        "",
        "| Mode | Gap top 3 per commit | Gap top 1 per query | Gap answered per query |",
        "|---|---:|---:|---:|",
    ]
    for mode, entry in result["overall"]["modes"].items():
        if mode == "repowise":
            continue
        cells = []
        for metric, (lo, hi) in entry["ci95_pp"].items():
            cells.append(f"{entry['delta_pp'][metric]:+.2f} [{lo:+.2f}, {hi:+.2f}]")
        lines.append(f"| {mode} | " + " | ".join(cells) + " |")
    lines += ["", "| Sample | Mode | Commits | Queries | Top 3 hits | Mean top 3 per commit "
              "| Top 1 hits (%) | Answered (%) |", "|---|---|---:|---:|---:|---:|---:|---:|"]
    for label, sample in [("All", result["overall"]), *result["groups"].items(), *result["projects"].items()]:
        if "group" in sample:
            label += f" ({sample['group']})"
        for mode, entry in sample["modes"].items():
            rates = entry["rates_pct"]
            lines.append(f"| {label} | {mode} | {sample['commits']} | {sample['queries']} | "
                         f"{entry['hit_at_3']} | {rates['top3_commit']:.2f}% | "
                         f"{entry['hit_at_1']} ({rates['top1_query']:.2f}%) | "
                         f"{entry['answered']} ({rates['answered_query']:.2f}%) |")
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    try:
        with args.file.open(encoding="utf-8") as source:
            data = read_rows(source)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    result = analyze(data)
    print(json.dumps(result, indent=2) if args.json else markdown(result))
