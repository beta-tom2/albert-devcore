# Which file will change with this one?

**DevCore 1.3.0 and Repowise 0.66.0** · [Interactive results](https://beta-tom2.github.io/albert-devcore/roadmap/) · [По-русски](../../docs/ROADMAP_RU.md)

The released shortlist found another edited path on **2,498 of 5,621 queries**.
The recurring-only baseline found 2,439 and Repowise found 3,930. DevCore
added 59 hits without displacing a recurring path. The default has
**not** established parity. These results cover the standalone history
command on selected JS/TS paths in 12 projects. They do not measure other
languages, real test execution, the planner or an editor workflow.

## Confirmation on fresh projects

Each query supplies one path. Finding any other path from that same later
commit counts as a hit. Unanswered queries stay in the denominator. The main
metric averages the hit fraction within each commit, giving small and large
changes equal weight. The count columns sum across queries instead.

**688 commits, 5,621 queries** · [Pinned inputs](cohort.json) · [Per-commit scores](cohort-results.jsonl)

| Mode | Top 3 hits | Mean top 3 per commit | First hits | Answered |
| --- | ---: | ---: | ---: | ---: |
| regular | 2498 | 51.75% | 1919 | 3596 |
| baseline | 2439 | 50.51% | 1868 | 3449 |
| regular_sparse | 2516 | 52.03% | 1937 | 3622 |
| public | 2511 | 51.91% | 1928 | 3633 |
| public_sparse | 2529 | 52.20% | 1946 | 3659 |
| moves | 2706 | 54.37% | 2056 | 3733 |
| short | 1114 | 32.21% | 855 | 1897 |
| short_baseline | 876 | 23.98% | 626 | 1371 |
| repowise | 3930 | 59.80% | 2922 | 4998 |

- `regular` uses the shipped `suggestions` shortlist. `baseline` is the same
  inventory and search with only recurring `matches`, the ranking from 1.2.
  All recurring positions are preserved. Empty slots may receive a matching
  test or an indirect neighbor. These are hypotheses based on names or Git.
- `public` admits config and settings names. Suffix `_sparse` permits
  tentative two-file leads. `moves` opts into Git's 80% similarity check.
  No opt-in score counts towards the default threshold.
- `short` and `short_baseline` both cap DevCore at 100 non-merge commits.
  This simulates a short window on the same checkout. A real shallow clone
  has a different boundary. The Repowise reference keeps its normal window.
- `repowise` uses stored Git co-change partners after offline initialization.
  No code graph, model, or project tests supply the reference order.

| Project layout | Commits | Queries | Baseline hits | DevCore hits | Repowise hits |
| --- | ---: | ---: | ---: | ---: | ---: |
| single | 317 | 3896 | 1504 | 1545 | 2854 |
| mono | 371 | 1725 | 935 | 953 | 1076 |

Group labels describe the project layout at the training revision. A
multi-package workspace is counted as a monorepo. The groups are illustrative,
not a representative sample of all projects.

## Uncertainty and decision

Regular quantitative gate (>=12 projects, >=300 commits, all lower bounds >=-2 pp) **not met (top3_commit, top1_query, answered_query)**

Paired bootstrap over projects then commits, 10000 draws, seed 130. Differences vs Repowise in percentage points with 95% percentile intervals.

| Mode | Gap top 3 per commit | Gap top 1 per query | Gap answered per query |
|---|---:|---:|---:|
| regular | -8.05 [-14.83, -3.40] | -17.84 [-33.07, +0.98] | -24.94 [-38.24, -3.98] |
| baseline | -9.29 [-15.99, -4.28] | -18.75 [-33.34, -0.34] | -27.56 [-39.14, -7.59] |
| regular_sparse | -7.77 [-14.58, -3.05] | -17.52 [-32.66, +1.09] | -24.48 [-37.67, -3.57] |
| public | -7.89 [-14.64, -3.21] | -17.68 [-32.97, +1.24] | -24.28 [-37.93, -2.74] |
| public_sparse | -7.60 [-14.40, -2.92] | -17.36 [-32.56, +1.33] | -23.82 [-37.33, -2.33] |
| moves | -5.43 [-11.45, -1.69] | -15.41 [-30.00, +2.57] | -22.50 [-35.02, -2.47] |
| short | -27.59 [-40.53, -15.41] | -36.77 [-56.21, -9.60] | -55.17 [-71.61, -26.17] |
| short_baseline | -35.82 [-49.11, -21.59] | -40.85 [-57.54, -16.49] | -64.53 [-77.05, -42.11] |

The threshold applies to the lower bound for each of the three metrics
in regular mode. The bounds are marginal. Bootstrap samples draw projects,
then commits within each drawn project, keeping all modes and file queries
for that commit together. With twelve projects the intervals remain sensitive
to individual repositories. Repeated paths across related commits and
nonrandom project choice limit generalization.

## Where the shortlist missed

| Classification | Queries |
| --- | ---: |
| hit | 2498 |
| empty-no-repeat | 1244 |
| empty-no-seed-edits | 615 |
| no-listed-match | 576 |
| recurring-outside-top3 | 519 |
| filtered-focus | 145 |
| empty-no-partners | 13 |
| empty-solo | 6 |
| filtered-targets | 5 |

Each query has one label. A filter may remove the focus or every possible
target. Empty lists carry the observed Git state. A recurring file outside
the first three appears lower in the stored list, which is capped at 64.
`no-listed-match` means a nonempty answer with no expected file in that
list or the shortlist. These retrospective categories require knowing
the actual edit. The live `--explain` command can only show observed
history and aggregate inventory counts.

## What we tried first

The [initial run](https://github.com/beta-tom2/albert-devcore/actions/runs/53087522355) used a
[frozen alternative](https://github.com/beta-tom2/albert-devcore/commit/932bebf3c6046d68195ec1d9893ec598366d0b12)
that reweighted broad commits and frequent partners and favored matching tests.
In the [two development examples](training-results.jsonl), Commander.js had
17 queries with no repeated pair and 11 recurring targets outside the first
three. Size Limit had 21 filtered focus queries and four with no eligible
target. These cases are excluded from both new samples.

On [12 pilot projects](pilot.json), the alternative raised query hits from
2,907 to 2,951 out of 4,806 over 934 commits. Repowise had 3,268.
Mean top-three rates per commit were 60.95%, 61.47% and 65.87%, respectively.
Got lost 40 hits while Axios gained 12. The shipped code keeps recurring
positions and only fills empty slots. [Pilot scores](pilot-results.jsonl)
belong to the discarded ranking and must not be pooled with confirmation.

We [froze the final code](https://github.com/beta-tom2/albert-devcore/commit/ddea86eaae3aad835483662f21f42986086c2748)
before [running on different projects](https://github.com/beta-tom2/albert-devcore/actions/runs/53087863596).
The Reselect window from `7cab533a2045089623f925bbb158ffc80f6127be`
to `9bb024cb2b4a8fe15ba27df47e87cb17d0398005` had **zero** eligible
changes. After that failure, we added Joi and ran the pending Changesets
case in a [separate job](https://github.com/beta-tom2/albert-devcore/actions/runs/53088120135). The manifest
changed once after the freeze. All scorable projects were retained.
The ranking, 200-commit window, filters and thresholds stayed fixed.

## Exploratory check after seeing the results

The date-fns project accounts for 2,439 queries and 1,129 of the 1,432 net
hit gap. We inspected [one missed change](https://github.com/date-fns/date-fns/commit/1ef3036dfd7d821bbb92cead7904bb417a4c62c1)
and added an opt-in suggestion for a unique index and test in one directory.
This is a **replay on seen data**. All 497 additional hits from the new
flag alone came from date-fns. It has not been validated independently.

| Setting | Top 3 hits of 5,621 | Mean top 3 per commit | First hits | Answered |
| --- | ---: | ---: | ---: | ---: |
| Shipped default, replay | 2,498 | 51.75% | 1,919 | 3,596 |
| Add `--module-tests` | 2,995 | 54.35% | 2,407 | 4,286 |
| Add `--module-tests --follow-edits` | 3,150 | 56.75% | 2,493 | 4,345 |

[Per-change replay](modules-results.jsonl) · [Run](https://github.com/beta-tom2/albert-devcore/actions/runs/53088356209).
Use `python -B bench/compare/cohort.py --extra` for these three settings
without initializing Repowise again. The test suite verifies that each
commit and all default counts match the original run.

## Reproduce

For each project the input is the 200th first-parent ancestor of the tip.
The scorer retains non-merge commits that modified at least two supported
paths from that ancestor. It omits additions, deletions and rename detection.
See [the exact path and mode filter](history.py). Each engine gets a separate
Git repository with only the training history and the same tracked regular
JS/TS files restored. No retraining on later edits. No dependency installs
or scripts from the measured projects. A full checkout can differ because
other file types and configuration are absent from this inventory.

Offline, run from the release root with Python 3.12. Remove `--json` for
a Markdown table by project.

```sh
python -B tests/paired_test.py
python -B bench/compare/paired.py bench/compare/cohort-results.jsonl --json
python -B bench/compare/paired.py bench/compare/pilot-results.jsonl
```

For a new measurement, use a disposable Linux environment with Git, Node 22,
Python 3.12, no credentials and public network access. The dependency
installation and public Git fetches need network access. The engines
use the offline settings in [history.py](history.py). The runner prints
one prefixed row per project. Check for twelve rows before interpreting it.

```sh
set -e
python -m pip install repowise==0.66.0
python -B bench/compare/cohort.py > run.log
sed -n 's/^ROW //p' run.log > replay.jsonl
test "$(wc -l < replay.jsonl)" -eq 12
python -B bench/compare/paired.py replay.jsonl
```

To reproduce the earlier pilot, use its frozen commit above and the same
commands. At that commit `--training` runs only the two development examples.
The external package version is pinned. Its dependencies and runner images
can change.
