# DevCore 1.11 · Default Git history on small changes

On 24 new JS/TS projects DevCore led Repowise 0.66.0 on all four
pooled point estimates with default settings. The lead survived every
single-project omission. The two cohorts differed, and the intervals
do not establish consistent superiority. **The 1.10 baseline also led
on all four pooled metrics on this sample.** Version 1.11 added 55
correct first suggestions and 100 top-three hits in 9,431 queries.
Only two of the extra first hits came from changes of 2–5 files.

[Final protocol](FINAL_111.md) · [Manifest](confirm-git111.json) · [Frozen candidate](https://github.com/beta-tom2/albert-devcore/commit/8e06c38b4eb5836b79883700554bd3c79818d00d) · [New measurement](https://github.com/beta-tom2/albert-devcore/actions/runs/53195470392) · [T](group-t-results.jsonl) · [U](group-u-results.jsonl)

## What the rates mean

Both DevCore versions used the same default filters and path inventory.
The [history command](../../docs/HISTORY.md) did not enable tracked outputs,
public names, edited moves or sparse leads. It keeps existing suggestions
in order and fills only empty slots. The collector verifies this for each
query, rejects self-links and duplicates and checks that every returned
path was admitted. It saves counts and commit IDs without recording query
or suggestion paths.

The reference is the same Repowise 0.66.0 GitIndexer used in the 1.10
study. Each tool works on an isolated checkout of the training prefix.
Only files available at that boundary can qualify. For each non-merge
change to two or more eligible JS/TS paths in the next 200 first-parent
steps, each modified path is one query. A hit means that another file
modified in that commit appears among the suggestions. Filtered queries
and missing answers count as misses.

**Top three by commit** is the primary metric. It gives each commit equal
weight, so changing 200 files has the same influence as changing two.
Other metrics give every query equal weight. Answered measures coverage
only. A suggestion can be wrong.

## Final comparison on new projects

T and U each contain six single projects and six monorepos. All
original windows completed with no substitutions. The 24 owners were
distinct under the screening rules. There were 1,286 eligible commits.
We kept 625 filtered starting queries and 35 queries with no admitted
target in the denominator as misses for DevCore in both versions.

| Sample | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| TU | 1286 | 9431 | 1.10 | 59.47% | 72.07% | 56.49% | 91.94% |
| TU | 1286 | 9431 | 1.11 | 59.72% | 73.13% | 57.08% | 93.17% |
| TU | 1286 | 9431 | Repowise | 58.39% | 67.67% | 51.24% | 88.65% |
| T | 755 | 5073 | 1.10 | 60.61% | 68.99% | 53.30% | 89.85% |
| T | 755 | 5073 | 1.11 | 60.82% | 69.84% | 53.85% | 90.97% |
| T | 755 | 5073 | Repowise | 62.26% | 66.86% | 50.23% | 87.21% |
| U | 531 | 4358 | 1.10 | 57.83% | 75.65% | 60.21% | 94.38% |
| U | 531 | 4358 | 1.11 | 58.14% | 76.96% | 60.83% | 95.73% |
| U | 531 | 4358 | Repowise | 52.89% | 68.61% | 52.41% | 90.34% |

## Changes to two through five files

Of 2,636 small-change queries there were
1,066 correct first suggestions (1.10 had 1,064, Repowise had 1,040) and 1,485 correct top-three results (1.10 had 1,481, Repowise had 1,437).

| Sample | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| TU | 915 | 2636 | 1.10 | 55.00% | 56.18% | 40.36% | 89.19% |
| TU | 915 | 2636 | 1.11 | 55.12% | 56.34% | 40.44% | 89.91% |
| TU | 915 | 2636 | Repowise | 54.96% | 54.51% | 39.45% | 89.91% |
| T | 549 | 1592 | 1.10 | 58.14% | 59.86% | 45.29% | 87.88% |
| T | 549 | 1592 | 1.11 | 58.20% | 59.92% | 45.29% | 88.44% |
| T | 549 | 1592 | Repowise | 61.13% | 59.80% | 45.54% | 88.19% |
| U | 366 | 1044 | 1.10 | 50.29% | 50.57% | 32.85% | 91.19% |
| U | 366 | 1044 | 1.11 | 50.49% | 50.86% | 33.05% | 92.15% |
| U | 366 | 1044 | Repowise | 45.70% | 46.46% | 30.17% | 92.53% |

### Which answers changed?

The first position changed only where the previous version returned
nothing. Of 116 new answers, 55 hit on the first suggestion.
On small changes the corresponding numbers are 2 out of 19.
The total increase in top-three hits includes additions to partially
filled lists. The rare slice overlaps the size groups. It includes
admitted files with at most two ordinary training edits.

| Sample | Subset | Queries | First 1.10 | First 1.11 | First Repowise | Extra top 3 vs 1.10 | First hits / new answers |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| TU | All | 9431 | 5328 | 5383 | 4832 | +100 | 55/116 (47.41%) |
| TU | 2–5 | 2636 | 1064 | 1066 | 1040 | +4 | 2/19 (10.53%) |
| TU | 2 | 968 | 404 | 404 | 411 | +0 | 0/6 (0.00%) |
| TU | 3–5 | 1668 | 660 | 662 | 629 | +4 | 2/13 (15.38%) |
| TU | Large | 1509 | 1214 | 1247 | 990 | +61 | 33/46 (71.74%) |
| TU | Rare | 2538 | 1394 | 1448 | 798 | +98 | 54/111 (48.65%) |
| T | All | 5073 | 2704 | 2732 | 2548 | +43 | 28/57 (49.12%) |
| T | 2–5 | 1592 | 721 | 721 | 725 | +1 | 0/9 (0.00%) |
| T | 2 | 604 | 269 | 269 | 294 | +0 | 0/1 (0.00%) |
| T | 3–5 | 988 | 452 | 452 | 431 | +1 | 0/8 (0.00%) |
| T | Large | 507 | 394 | 408 | 362 | +17 | 14/16 (87.50%) |
| T | Rare | 1450 | 695 | 723 | 394 | +43 | 28/56 (50.00%) |
| U | All | 4358 | 2624 | 2651 | 2284 | +57 | 27/59 (45.76%) |
| U | 2–5 | 1044 | 343 | 345 | 315 | +3 | 2/10 (20.00%) |
| U | 2 | 364 | 135 | 135 | 117 | +0 | 0/5 (0.00%) |
| U | 3–5 | 680 | 208 | 210 | 198 | +3 | 2/5 (40.00%) |
| U | Large | 1002 | 820 | 839 | 628 | +44 | 19/30 (63.33%) |
| U | Rare | 1088 | 699 | 725 | 404 | +55 | 26/55 (47.27%) |

For exactly two files, the six new answers yielded zero extra hits.
The 404 first hits remain behind Repowise's 411. For 3–5 files the
counts were 662 versus 629. Across 2–5 files coverage tied at 2,370.
Rarely changed files accounted for 54 of 55 additional first hits.
Large changes involve at least 97 eligible files and contributed just
seven commits. Do not extrapolate their rate to routine small edits.

## How much uncertainty remains?

Paired differences are in percentage points with marginal 95% intervals
in brackets. Positive values favor DevCore 1.11. The analysis uses 10,000
paired resamples of projects and then commits (seed 130). Small-change
intervals condition on projects and commits containing those changes.

### Against Repowise

| Sample | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | ---: | ---: |
| T | -1.44 [-17.75, +7.22] | +2.98 [-7.00, +8.46] | +3.63 [-3.41, +8.18] | +3.77 [-6.40, +9.77] |
| U | +5.26 [+1.08, +10.41] | +8.35 [+3.96, +13.37] | +8.42 [+3.15, +14.15] | +5.39 [-0.83, +11.59] |
| TU | +1.32 [-7.85, +7.07] | +5.46 [+0.30, +9.30] | +5.84 [+1.40, +9.84] | +4.52 [-1.12, +9.01] |

### First hits against 1.10

| Sample | Extra first hits | All queries, pp | Extra first hits on 2–5 | 2–5 files, pp |
| --- | ---: | ---: | ---: | ---: |
| T | +28 | +0.55 [+0.00, +1.44] | +0 | +0.00 [+0.00, +0.00] |
| U | +27 | +0.62 [+0.10, +1.20] | +2 | +0.19 [+0.00, +0.63] |
| TU | +55 | +0.58 [+0.12, +1.13] | +2 | +0.08 [+0.00, +0.27] |

To establish consistent superiority all four lower bounds must exceed zero
in T and U separately. For parity they must reach −2 points. Both groups
also require 12 projects and at least 300 commits. Pooled point estimates
cannot override these rules. U passed parity.
Its answer-rate interval included zero. T missed parity and trailed
on the primary point estimate. The improvement in first hits versus
1.10 was +0.58 percentage points overall, but the small-change interval
includes zero.

### Effect of removing a single project from T/U

These ranges show how the point estimates against Repowise vary when
each project is omitted in turn. All projects stay in the reported totals.
In zenorocha/clipboard.js, the default filtered the starting file on
94 of 128 queries and all targets on three more. The other 31 queries
were top-three hits. We retained the privacy filters and the project.

| Metric | Lowest gap | Project omitted | Highest gap | Project omitted |
| --- | ---: | --- | ---: | --- |
| Top three by commit | +0.54 | checkly/checkly-cli | +5.00 | zenorocha/clipboard.js |
| Top three by query | +4.63 | checkly/checkly-cli | +6.57 | zenorocha/clipboard.js |
| First hits | +5.12 | vue-macros/vue-macros | +6.66 | slackapi/node-slack-sdk |
| Answers | +3.30 | checkly/checkly-cli | +5.59 | zenorocha/clipboard.js |

## What happened on the first attempt?

[First protocol](PROTOCOL_111.md) · [Measurement](https://github.com/beta-tom2/albert-devcore/actions/runs/53194517143) · [R](group-r-results.jsonl) · [S](group-s-results.jsonl) · [Earlier replays](https://github.com/beta-tom2/albert-devcore/actions/runs/53194541127)

The first candidate (RC1) filled vacancies using independent activity and
shared filename words. All original projects completed. It gained 164
first hits over 1.10, including only three on 2–5 file changes. The
commit-weighted gap against Repowise was −0.35 points. With exactly two
files it scored 261 first hits against 279 out of 758. S contained four
plugins under one owner. For the final confirmation we chose separate
owners and new projects. The final candidate can also use an exact two-file
change via a recurring partner and independent activity after a shared
sweep. The original R/S results remain below.

| Sample | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| RS | 985 | 9691 | 1.10 | 56.41% | 70.82% | 54.29% | 90.06% |
| RS | 985 | 9691 | 1.11 RC1 | 57.30% | 73.56% | 55.98% | 92.98% |
| RS | 985 | 9691 | Repowise | 57.65% | 60.06% | 45.36% | 77.27% |
| R | 450 | 4946 | 1.10 | 55.43% | 74.52% | 64.27% | 87.95% |
| R | 450 | 4946 | 1.11 RC1 | 56.28% | 77.23% | 65.95% | 90.72% |
| R | 450 | 4946 | Repowise | 58.35% | 55.80% | 45.07% | 68.14% |
| S | 535 | 4745 | 1.10 | 57.24% | 66.95% | 43.88% | 92.27% |
| S | 535 | 4745 | 1.11 RC1 | 58.17% | 69.74% | 45.58% | 95.34% |
| S | 535 | 4745 | Repowise | 57.06% | 64.49% | 45.67% | 86.79% |

| Sample | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | ---: | ---: |
| R | -2.08 [-14.57, +6.92] | +21.43 [-4.65, +51.24] | +20.89 [-4.71, +49.98] | +22.58 [-4.05, +53.31] |
| S | +1.11 [-4.57, +5.76] | +5.25 [+0.60, +8.49] | -0.08 [-4.90, +5.12] | +8.56 [+4.53, +11.32] |
| RS | -0.35 [-6.72, +4.77] | +13.51 [+0.72, +32.75] | +10.62 [-2.72, +30.76] | +15.72 [+3.23, +35.23] |

| Sample | Subset | Queries | First 1.10 | First 1.11 | First Repowise | Extra top 3 vs 1.10 | First hits / new answers |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| RS | All | 9691 | 5261 | 5425 | 4396 | +266 | 164/283 (57.95%) |
| RS | 2–5 | 2060 | 777 | 780 | 794 | +11 | 3/37 (8.11%) |
| RS | Large | 3909 | 2840 | 2944 | 1977 | +151 | 104/140 (74.29%) |
| RS | Rare | 4135 | 2420 | 2571 | 1333 | +236 | 151/264 (57.20%) |

## Regression checks only

[Final replays](https://github.com/beta-tom2/albert-devcore/actions/runs/53195479269) · [R/S](recheck-rs111.jsonl) · [P/Q](recheck-pq111.jsonl) · [MASS](recheck-mass111.jsonl) · [RC1 P/Q](replay-pq111.jsonl) · [RC1 MASS](replay-mass111.jsonl)

RS2 denotes the final candidate on R/S. PQ2 covers the 24 previous
P/Q projects. MASS2 covers 12 histories selected for large changes.
Each replay checks the original commit sequence, 1.10 scores, rare counts
and diagnostic totals and reuses the archived reference. The final version
still trails Repowise by commit on R/S and P/Q. On P/Q small changes
it recovered two of the five first hits lost in aggregate in 1.10.
Neither replay contributes to T/U.

| Sample | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| RS2 | 985 | 9691 | 1.10 | 56.41% | 70.82% | 54.29% | 90.06% |
| RS2 | 985 | 9691 | 1.11 | 57.42% | 73.83% | 56.03% | 93.10% |
| RS2 | 985 | 9691 | Repowise | 57.65% | 60.06% | 45.36% | 77.27% |
| PQ2 | 1310 | 9443 | 1.10 | 58.41% | 67.26% | 47.59% | 89.79% |
| PQ2 | 1310 | 9443 | 1.11 | 59.14% | 68.41% | 48.13% | 91.52% |
| PQ2 | 1310 | 9443 | Repowise | 59.61% | 65.35% | 47.46% | 87.28% |
| MASS2 | 781 | 11039 | 1.10 | 53.48% | 70.83% | 52.78% | 91.04% |
| MASS2 | 781 | 11039 | 1.11 | 53.96% | 72.56% | 53.13% | 92.06% |
| MASS2 | 781 | 11039 | Repowise | 50.70% | 57.41% | 42.55% | 73.84% |

| Sample | Subset | Queries | First 1.10 | First 1.11 | First Repowise | Extra top 3 vs 1.10 | First hits / new answers |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| RS2 | All | 9691 | 5261 | 5430 | 4396 | +292 | 169/294 (57.48%) |
| RS2 | 2–5 | 2060 | 777 | 780 | 794 | +12 | 3/38 (7.89%) |
| RS2 | Large | 3909 | 2840 | 2947 | 1977 | +167 | 107/144 (74.31%) |
| RS2 | Rare | 4135 | 2420 | 2575 | 1333 | +260 | 155/272 (56.99%) |
| PQ2 | All | 9443 | 4494 | 4545 | 4482 | +109 | 51/163 (31.29%) |
| PQ2 | 2–5 | 2576 | 1070 | 1072 | 1032 | +13 | 2/35 (5.71%) |
| PQ2 | Large | 1278 | 736 | 746 | 671 | +16 | 10/15 (66.67%) |
| PQ2 | Rare | 2680 | 1241 | 1290 | 800 | +104 | 49/157 (31.21%) |
| MASS2 | All | 11039 | 5826 | 5865 | 4697 | +191 | 39/113 (34.51%) |
| MASS2 | 2–5 | 1551 | 613 | 614 | 570 | +5 | 1/17 (5.88%) |
| MASS2 | Large | 6804 | 4168 | 4201 | 3130 | +151 | 33/68 (48.53%) |
| MASS2 | Rare | 4760 | 2675 | 2710 | 1311 | +176 | 35/106 (33.02%) |

## Reproduction

Run offline from the repository root. Add `--json` for underlying
figures or `--summary` to skip bootstrap intervals.

```sh
python3 -B tests/review111_test.py
python3 -B tests/final111_test.py
python3 -B bench/compare/review111.py
python3 -B bench/compare/final111.py
python3 -B bench/compare/final111.py --sample T
python3 -B bench/compare/final111.py --sample U
python3 -B bench/compare/final111.py --sample TU --by-size
python3 -B bench/compare/final111.py --sample RS2 --summary
python3 -B bench/compare/review111.py --sample RS --summary
```

For collection in a disposable credential-free Linux job use Git,
Node 22, Python 3.12 and `repowise==0.66.0`. Run
`python3 -B bench/compare/cohort.py --final111 0` for the first new window
and repeat through index 23. Use `--recheck111` and `--prior111` for R/S
and P/Q, then `--stress111` for MASS indices 0–11. RC1 uses
`--review111`, `--replay111` and `--mass111`. This study covers Git
suggestions only and cannot establish general superiority in code analysis.
