"""Audit the final 1.12 rankings. Only X and Y provide fresh evidence."""
import sys

sys.dont_write_bytecode = True
import review112 as first
from review110 import read

FRESH = ("X", "Y", "XY")
REPLAYS = ("VW", *first.REPLAYS)


def manifest():
    return first.final111.manifest("confirm-git112.json")


def exclusions(pins):
    return first.exclude_previous(pins, first.exclusions(pins), first.manifest(), first.FRESH[:2])


def check_recheck(rows, originals):
    # Both attempts compare against 1.11. Project the original baseline
    # into the replay validator's expected column without modifying it.
    baseline = [dict(old, **{key: dict(old[key], regular=old[key]["baseline"])
                             for key in ("scores", "rare", "diagnostics")}) for old in originals]
    first.audit.check_replay(rows, baseline, version="1.11")
    first.check_rows(rows, set())


def datasets(*, replays_only=False):
    prior, _ = first.datasets()
    groups, replacements = {}, {}
    for key in REPLAYS:
        rows = read(f"recheck-{key.lower()}112.jsonl")
        check_recheck(rows, prior[key])
        groups[key] = rows
    if not replays_only:
        pins = manifest()
        replacements = first.holdout(groups, pins, exclusions(pins), FRESH)
    return groups, replacements


def analyze(rows, sample, full=True):
    return first.analyze(rows, sample, full, fresh=FRESH, replays=REPLAYS)


def markdown(data, sizes):
    return first.markdown(data, sizes, fresh=FRESH)


if __name__ == "__main__":
    first.main(__doc__, FRESH, REPLAYS, datasets)
