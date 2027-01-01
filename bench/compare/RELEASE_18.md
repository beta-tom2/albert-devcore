# DevCore 1.8 · Which file should I check first?

[Interactive explorer](https://beta-tom2.github.io/albert-devcore/roadmap/) · [Protocol and amendment](PROTOCOL_18.md) · [Command reference](../../docs/HISTORY.md) · [Русская инструкция](../../docs/PORTABLE_RU.md)

## What the results support

In 24 new JavaScript and TypeScript projects, DevCore 1.8 returned a
correct first suggestion for 3,128 of 7,374 queries. The previous version
got 3,123 and Repowise 0.66.0 got 2,728. The improvement over 1.7 is small.
The primary metric, top-three hit rate averaged by commit, increased by
+0.35 percentage points compared with 1.7.

In the pooled confirmation set, all four paired 95% intervals against
Repowise were positive. In J and K separately, first-hit intervals included
zero. K missed the parity threshold for first hits. The prespecified
requirement for consistent superiority on all four measures remains open.
These findings only cover Git suggestions in the sampled repositories.

## J and K · final confirmation

Each new group contained six designated single projects and six
monorepos. All 24 original projects completed without substitutions.
Every engine received only the earlier Git history. Starting with one
eligible path in a held-out change, a hit means suggesting another file
modified in that same change. The shortlist contains at most three paths.
Missing answers count as misses. The first column of percentages gives
each commit equal weight. The others give each query equal weight.

| Sample | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| J | 682 | 4047 | 1.7 | 57.92% | 66.15% | 43.91% | 93.82% |
| J | 682 | 4047 | 1.8 | 58.19% | 66.32% | 44.11% | 93.85% |
| J | 682 | 4047 | 1.8 moves | 59.37% | 68.62% | 44.35% | 94.19% |
| J | 682 | 4047 | 1.8 expanded | 59.44% | 69.09% | 44.85% | 95.85% |
| J | 682 | 4047 | Repowise | 52.96% | 60.64% | 40.10% | 88.14% |
| K | 513 | 3327 | 1.7 | 55.23% | 61.98% | 40.46% | 88.85% |
| K | 513 | 3327 | 1.8 | 55.69% | 62.16% | 40.37% | 88.97% |
| K | 513 | 3327 | 1.8 moves | 56.33% | 62.73% | 41.00% | 89.51% |
| K | 513 | 3327 | 1.8 expanded | 59.25% | 64.86% | 42.86% | 92.46% |
| K | 513 | 3327 | Repowise | 47.55% | 47.04% | 33.21% | 70.69% |
| JK | 1195 | 7374 | 1.7 | 56.77% | 64.27% | 42.35% | 91.58% |
| JK | 1195 | 7374 | 1.8 | 57.12% | 64.44% | 42.42% | 91.65% |
| JK | 1195 | 7374 | 1.8 moves | 58.07% | 65.96% | 42.84% | 92.08% |
| JK | 1195 | 7374 | 1.8 expanded | 59.36% | 67.18% | 43.95% | 94.32% |
| JK | 1195 | 7374 | Repowise | 50.64% | 54.50% | 36.99% | 80.27% |

Regular settings use only admitted names and Git metadata. Moves permits
Git to compare local blobs to follow edited renames. Expanded also enables
configuration names and one-off leads. Those profiles have different
privacy and evidence tradeoffs. The reference uses the pinned Python
GitIndexer directly.

### Uncertainty

Differences are 1.8 default minus Repowise in percentage points, computed
before rounding. We sampled projects and then commits with replacement
using the same draws for each engine. Marginal 95% intervals use 10,000
draws with seed 130 and no multiple-comparison adjustment. A lower bound of
−2 points or better is required on all four measures for parity. J and the
pooled set passed. K missed by 0.07 points on the first suggestion.

| Set | Metric | Difference | 95% interval |
| --- | --- | ---: | ---: |
| J | Top three by commit | +5.23 | +0.21 to +9.78 |
| J | Top three by query | +5.68 | +0.49 to +12.37 |
| J | First suggestion | +4.00 | -0.74 to +8.96 |
| J | Answered | +5.71 | +0.72 to +11.90 |
| K | Top three by commit | +8.14 | +0.16 to +14.00 |
| K | Top three by query | +15.12 | +4.23 to +27.99 |
| K | First suggestion | +7.15 | -2.07 to +19.99 |
| K | Answered | +18.27 | +3.41 to +37.65 |
| JK | Top three by commit | +6.48 | +2.29 to +10.30 |
| JK | Top three by query | +9.94 | +3.79 to +18.01 |
| JK | First suggestion | +5.42 | +0.26 to +12.62 |
| JK | Answered | +11.38 | +3.82 to +22.72 |

### Small changes · 2–5 eligible files

| Sample | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| JK | 947 | 2607 | 1.7 | 55.20% | 54.55% | 38.63% | 91.75% |
| JK | 947 | 2607 | 1.8 | 55.66% | 54.97% | 38.51% | 91.79% |
| JK | 947 | 2607 | Repowise | 48.96% | 48.33% | 33.45% | 86.27% |
| FG | 1132 | 2944 | 1.7 | 60.37% | 60.16% | 46.54% | 91.92% |
| FG | 1132 | 2944 | 1.8 | 60.48% | 60.19% | 46.81% | 91.92% |
| FG | 1132 | 2944 | Repowise | 61.16% | 60.84% | 47.69% | 89.50% |
| HI | 974 | 2726 | 1.7 | 54.16% | 56.90% | 44.13% | 89.66% |
| HI | 974 | 2726 | 1.8 | 54.61% | 57.30% | 44.28% | 89.73% |
| HI | 974 | 2726 | Repowise | 56.81% | 58.77% | 44.17% | 90.46% |

On fresh small changes, 1.8 put the correct file first 1,004 times out
of 2,607, three fewer than 1.7. Its top-three shortlist recovered
11 more partners. The same change can help the shortlist and hurt
the first suggestion. FG and HI are development replays.

### Rare starting files

The same 2,413 J/K queries were used for each engine. Eligible files had
zero to two ordinary training edits in the default window. A file can
also have appeared in larger changes. Targets are unchanged.

| Engine | First | Top 3 | Answered |
| --- | ---: | ---: | ---: |
| 1.7 | 36.59% | 55.41% | 86.12% |
| 1.8 | 37.01% | 55.86% | 86.32% |
| Repowise | 22.67% | 29.55% | 44.88% |

### Large changes · 97 or more eligible files

| Sample | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| JK | 8 | 1495 | 1.7 | 77.82% | 76.19% | 45.28% | 93.24% |
| JK | 8 | 1495 | 1.8 | 78.25% | 76.45% | 45.48% | 93.24% |
| JK | 8 | 1495 | Repowise | 60.66% | 56.59% | 34.58% | 64.88% |
| MASS | 32 | 6804 | 1.7 | 72.28% | 74.00% | 54.38% | 87.33% |
| MASS | 32 | 6804 | 1.8 | 72.51% | 74.19% | 54.53% | 87.54% |
| MASS | 32 | 6804 | Repowise | 67.30% | 59.07% | 46.00% | 65.68% |
| HIRC | 7 | 1272 | 1.7 | 64.12% | 66.67% | 40.64% | 74.92% |
| HIRC | 7 | 1272 | Candidate 1 | 63.27% | 66.04% | 33.65% | 75.00% |
| HIRC | 7 | 1272 | Repowise | 71.03% | 70.75% | 53.14% | 77.44% |
| HI | 7 | 1272 | 1.7 | 64.12% | 66.67% | 40.64% | 74.92% |
| HI | 7 | 1272 | 1.8 | 64.12% | 66.67% | 40.57% | 75.00% |
| HI | 7 | 1272 | Repowise | 71.03% | 70.75% | 53.14% | 77.44% |

The eight J/K changes are included in the main result. The separate
[MASS sample](mass-git18.json) was selected for high counts of large
changes. It provided 32 such commits in 12 projects. The correct file was
first for 3,710 of 6,804 queries, up ten from 1.7. Repowise got 3,130.
These are descriptive slices. The 6,804 queries are clustered in only
32 commits. Avoid generalizing to arbitrary repositories.

## Why the first candidate changed

The [initial candidate](https://github.com/beta-tom2/albert-devcore/commit/e76c42a2f166671a6641ed3f5c91b96af1e042aa)
used recent activity even when the focus mainly occurred in sweeps.
On its H/I test the 2–5 first-hit rate rose from 44.13% to 44.68%,
but overall first hits fell from 43.49% to 42.59%. On large changes
the loss was 89 first hits, 80 from react-syntax-highlighter alone.
That is why H/I became development data.

The release requires at least two edits touching up to five paths each
for the focus before adjusting the order for recent activity. No future
change size is used in ranking. On the same seven large H/I changes the
revised order recovered 88 of the 89 lost first hits in aggregate. The
reference still led on that slice. The fresh J/K confirmation used an
independent list and the [revised frozen code](https://github.com/beta-tom2/albert-devcore/commit/c4651b5bc5308359e232b3e9740df90a393d8a91).
No results were used to adjust the release after that freeze.

### Development histories · entire windows

| Sample | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| HIRC | 1230 | 7245 | 1.7 | 55.79% | 62.15% | 43.49% | 86.64% |
| HIRC | 1230 | 7245 | Candidate 1 | 56.63% | 62.58% | 42.59% | 86.76% |
| HIRC | 1230 | 7245 | Repowise | 57.89% | 62.76% | 45.09% | 86.72% |
| HI | 1230 | 7245 | 1.7 | 55.79% | 62.15% | 43.49% | 86.64% |
| HI | 1230 | 7245 | 1.8 | 56.16% | 62.37% | 43.69% | 86.76% |
| HI | 1230 | 7245 | Repowise | 57.89% | 62.76% | 45.09% | 86.72% |
| FG | 1346 | 6457 | 1.7 | 62.13% | 70.19% | 52.08% | 93.26% |
| FG | 1346 | 6457 | 1.8 | 62.25% | 70.28% | 51.97% | 93.26% |
| FG | 1346 | 6457 | Repowise | 61.57% | 63.95% | 47.11% | 86.56% |
| MASS | 781 | 11039 | 1.7 | 52.83% | 67.26% | 48.11% | 87.63% |
| MASS | 781 | 11039 | 1.8 | 53.26% | 67.47% | 48.39% | 87.77% |
| MASS | 781 | 11039 | Repowise | 50.70% | 57.41% | 42.55% | 73.84% |

HIRC is the original candidate. HI, FG and MASS refer to the final replay.
Earlier reference counts were reused only after checking revisions,
held-out commits, 1.7 scores and rare totals. No replay or enriched
window is included in J/K. Different repository mixes across versions
make comparisons of headline percentages from separate reports misleading.

## Reproduce

- [First candidate H/I and MASS](https://github.com/beta-tom2/albert-devcore/actions/runs/53143535739) · [F/G replay](https://github.com/beta-tom2/albert-devcore/actions/runs/53143554270)
- [Final J/K run](https://github.com/beta-tom2/albert-devcore/actions/runs/53144199256) · [60 replay windows](https://github.com/beta-tom2/albert-devcore/actions/runs/53144221295)
- [Manifest](confirm-git18.json) · [J](group-j-results.jsonl) · [K](group-k-results.jsonl) · [MASS](mass-results.jsonl) · [HI](replay-hi18.jsonl) · [FG](replay-fg18.jsonl)
- [Original H](group-h-results.jsonl) · [Original I](group-i-results.jsonl) · [Original MASS](mass-rc-results.jsonl) · [Original FG](replay-fg18rc.jsonl)

Run the offline audit from the repository root with Python 3.12.

```sh
python3 -B tests/review18_test.py
python3 -B bench/compare/review18.py
python3 -B bench/compare/review18.py --sample JK --json
python3 -B bench/compare/review18.py --sample J
python3 -B bench/compare/review18.py --sample K
python3 -B bench/compare/review18.py --sample MASS --by-size
python3 -B bench/compare/review18.py --sample HIRC --by-size
python3 -B bench/compare/review18.py --sample HI --by-size
```

For collection in a disposable Linux environment, use Git, Node 22,
Python 3.12, repowise==0.66.0 and public GitHub access. Ranges can run
in parallel. The scripts never run code from the measured projects.
The last three commands validate against archived reference results.

```sh
python3 -B bench/compare/cohort.py --review18 $(seq 0 23)
python3 -B bench/compare/cohort.py --replay18 $(seq 0 23)
python3 -B bench/compare/cohort.py --replay-hi18 $(seq 0 23)
python3 -B bench/compare/cohort.py --mass18 $(seq 0 11)
```
