"""Audit the second 1.11 candidate. Only T and U provide fresh evidence."""
import argparse
import json
import sys
sys.dont_write_bytecode = True
import review111 as first
from review14 import require

REPLAYS = {"RS2": "RS", "PQ2": "PQ", "MASS2": "MASS"}
FRESH = ("T", "U", "TU")


def owner(pin):
    # The same organization families used by metadata-only screening.
    org = pin["project"].split("/")[0].casefold()
    if org in ("googlechrome", "firebase", "angular", "google-gemini"):
        return "google"
    if org in ("aws-amplify", "aws-powertools"):
        return "aws"
    return org


def manifest(name="confirm-git111.json", *, per_group=6):
    pins = first.review18.manifest(name)
    require(len({owner(p) for p in pins}) == len(pins), "Repeated owner in confirmation or reserves")
    planned = (["single"]*per_group + ["mono"]*per_group)*2
    require([p["group"] for p in pins[:len(planned)]] == planned, "Unexpected cohort order")
    reserves = [p["group"] for p in pins[len(planned):]]
    require(reserves == sorted(reserves, reverse=True) and
            all(reserves.count(group) <= 6 for group in ("single", "mono")), "Unexpected reserve order")
    for p in pins:
        require(all(type(p.get(k)) is int for k in ("events", "queries", "large", "mass_queries"))
                and 12 <= p["events"] <= 200 and 2*p["events"] <= p["queries"] <= 3200
                and 0 <= p["large"] <= p["events"] and 97*p["large"] <= p["mass_queries"] <= p["queries"],
                "Invalid window metadata")
    return pins


def exclusions(pins):
    seen = first.exclusions(pins)
    previous = first.manifest()
    projects = {p["project"].casefold() for p in previous}
    revisions = {p[k] for p in previous for k in ("train", "tip")}
    require(not projects.intersection(p["project"].casefold() for p in pins), "Previously selected project")
    require(not revisions.intersection(p[k] for p in pins for k in ("train", "tip")), "Previous revision")
    for group in ("r", "s"):
        for row in first.read(f"group-{group}-results.jsonl"):
            seen.update(row["commits"])
    return seen


def relative_to_first(row, previous):
    """Use the archived first candidate as a second baseline without changing either row."""
    return dict(row, **{k: dict(row[k], baseline=previous[k]["regular"])
                        for k in ("scores", "rare", "diagnostics")})


def check_recheck(rows, originals):
    require(rows and len(rows) == len(originals), "Incomplete recheck")
    relative = []
    for row, old in zip(rows, originals, strict=True):
        require(all(row[k] == old[k] for k in ("project", "group", "train", "tip", "window", "commits")),
                "Different recheck window or commit order")
        for key in ("scores", "rare", "diagnostics"):
            require(row[key]["baseline"] == old[key]["baseline"], "1.10 " + key + " differ")
            if key != "diagnostics":
                require(row[key]["repowise"] == old[key]["repowise"], "Reference " + key + " differ")
        relative.append(relative_to_first(row, old))
    # Check append-only gains over BOTH 1.10 and the first attempt for
    # every commit, the rare subset and the remaining non-rare queries.
    first.check_rows(rows, set())
    first.check_rows(relative, set())


def datasets(*, replays_only=False, prior=None):
    if prior is None:
        prior, _ = first.datasets()
    groups, replacements = {}, {}
    for key, original in REPLAYS.items():
        rows = first.read(f"recheck-{original.lower()}111.jsonl")
        check_recheck(rows, prior[original])
        groups[key] = rows
    if not replays_only:
        pins = manifest()
        seen = exclusions(pins)
        slots = [{k: p[k] for k in ("project", "group", "train", "tip")} for p in pins]
        reserves = slots[24:]
        for key, start in (("T", 0), ("U", 12)):
            rows = first.read(f"group-{key.lower()}-results.jsonl")
            first.check_rows(rows, seen)
            replacements.update(first.review17.select(rows, slots[start:start+12], reserves))
            first.review18.check_sizes(rows, pins)
            groups[key] = rows
        groups["TU"] = sorted(groups["T"] + groups["U"], key=lambda row: row["project"].casefold())
    return groups, replacements


def analyze(rows, sample, full=True, originals=None):
    require(sample in FRESH or sample in REPLAYS, "Unknown final sample")
    result = first.analyze(rows, sample, full)
    result["replay"] = sample in REPLAYS
    if result["replay"]:
        if originals is None:
            originals = first.datasets()[0][REPLAYS[sample]]
        lookup = {row["project"]: row for row in originals}
        relative = [relative_to_first(row, lookup[row["project"]]) for row in rows]
        small = first.split_sizes(relative)["2–5"]
        result["first_vs_rc1"] = first.first_gain(relative, first.describe(relative), full)
        result["small_first_vs_rc1"] = first.first_gain(small, first.describe(small) if small else None, full)
    if full:
        # Keep the original metric thresholds, minimum sample sizes and
        # estimator. Only the identities of the two independent groups change.
        gate = result["gate"]
        checks = gate["checks"]
        checks["fresh"] = sample in FRESH
        checks["complete_cohort"] = (sample in ("T", "U") and len(rows) == 12 and
                                     set(result["groups"]) == {"single", "mono"} and
                                     all(part["repositories"] == 6 for part in result["groups"].values()))
        gate["passed"] = all(checks.values())
        bounds = result["overall"]["modes"]["regular"]["ci95_pp"]
        result["superior_on_cohort"] = gate["passed"] and all(lo > 0 for lo, _ in bounds.values())
    return result


def markdown(data, sizes):
    lines = [first.markdown(data, sizes)]
    if "gate" in data and data["sample"] in ("T", "U"):
        lines.append("Superiority check for this cohort " + ("passed" if data["superior_on_cohort"] else "failed"))
    if data["replay"]:
        for label, key in (("All", "first_vs_rc1"), ("2–5", "small_first_vs_rc1")):
            gain = data[key]
            if gain:
                lines.extend(["", f"{label} first hits vs the first attempt {gain['hit_delta']:+d} "
                                  f"({gain['delta_pp']:+.2f} pp)"])
                if "ci95_pp" in gain:
                    lo, hi = gain["ci95_pp"]
                    lines[-1] += f", paired 95% interval [{lo:+.2f}, {hi:+.2f}] pp"
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample", choices=FRESH + tuple(REPLAYS))
    parser.add_argument("--group", choices=["single", "mono"])
    parser.add_argument("--summary", action="store_true", help="Skip bootstrap")
    parser.add_argument("--by-size", action="store_true", help="Group by eligible change size, skip bootstrap")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    key = args.sample or "TU"
    prior, _ = first.datasets()
    groups, substitutions = datasets(replays_only=key in REPLAYS, prior=prior)
    if not any(vars(args).values()):
        print("Verified 24 fresh histories and 60 separate rechecks against both baselines.", substitutions)
    else:
        selected = [r for r in groups[key] if not args.group or r["group"] == args.group]
        data = analyze(selected, key, not (args.summary or args.by_size), prior.get(REPLAYS.get(key)))
        present = {r["project"] for r in selected}
        data["holdout_replacements"] = {k: v for k, v in substitutions.items() if v in present}
        print(json.dumps(data, indent=2) if args.json else markdown(data, args.by_size))
