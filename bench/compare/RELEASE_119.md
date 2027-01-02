# DevCore 1.19 · Which files belong in the top three?

On 192 fresh JS/TS projects DevCore 1.19 found a related file on **221 more
queries** than 1.18. Giving each commit equal weight, the paired change was
**+0.525 percentage points** (95% interval +0.23 to +0.85). The first pick,
list length and path filters stayed fixed.

Both cohorts led Repowise on all four estimates and passed the agreed parity
test. **The evidence falls short of a stable lead.** On changes to 3–5 files
in single projects, Repowise still led by 4.84 points per commit.

[Protocol](PROTOCOL_119.md) · [Frozen source](https://github.com/beta-tom2/albert-devcore/commit/476a9c1e633a40833b34337adc21e90927ed0f1e) · [Ranking example](../../docs/HISTORY.md) · [Interactive results](https://beta-tom2.github.io/albert-devcore/roadmap/)

## All 9,443 commits and 68,602 queries

The first measure averages the fraction of correct queries within each commit.
A change touching three files therefore weighs as much as a change touching
100. The other three measures give each query equal weight. A hit means that
another file from the same held-out change appears among the suggestions.

| Measure | 1.18 | 1.19 | Repowise 0.66.0 | 1.19 − Repowise (pp) | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Top 3 per commit | 53.98% | 54.50% | 51.97% | +2.53 | [-0.57, +5.20] |
| Top 3 per query | 64.54% | 64.87% | 58.03% | +6.83 | [+2.79, +11.22] |
| First suggestion | 46.09% | 46.09% | 40.84% | +5.24 | [+2.05, +8.60] |
| Answered | 90.17% | 90.17% | 81.85% | +8.32 | [+3.76, +13.42] |

There were 44,279 top-three hits in 1.18, 44,500 in 1.19 and 39,813 for
Repowise. Both DevCore versions got 31,618 first hits and answered 61,859
queries. Both versions already led all four pooled rates on this sample.
The improvement attributable to the new rule is the paired difference from
1.18 on identical histories. Differences are computed before rounding.

## Two independent tests

Each cohort contains 48 single projects and 48 monorepos. AM has 34,078
queries and AN has 34,524. We used the first 192 pinned projects, with
no substitutions. Each cell below shows the lead over the offline Repowise
Git index in percentage points with a paired 95% interval. The last two
columns show the smallest lead after omitting one project at a time.

| Measure | AM | AN | AM min | AN min |
| --- | ---: | ---: | ---: | ---: |
| Top 3 per commit | +2.98 [-1.91, +6.94] | +2.11 [-1.78, +5.45] | +2.29 | +1.58 |
| Top 3 per query | +9.39 [+3.02, +16.28] | +4.31 [-0.12, +8.64] | +7.01 | +3.44 |
| First suggestion | +6.85 [+1.73, +11.99] | +3.66 [+0.13, +7.38] | +5.28 | +2.91 |
| Answered | +11.46 [+4.27, +19.53] | +5.22 [+0.17, +10.28] | +8.43 | +4.13 |

All 192 omission checks kept every lead positive. Parity requires every
lower bound to reach −2 points. Stability additionally requires all four
bounds to exceed zero in each cohort. The per-commit intervals in both
cohorts and the per-query top-three interval in AN include zero. Neither
pooling the cohorts nor adding earlier projects can settle that test.

## Top three compared with 1.18

The new rule can replace one file in the second or third slot. It looks
for earlier changes where a candidate accompanied the focus without either
of the other two suggestions. Gained and lost count queries that switched
between a hit and a miss. Rows overlap.

| Cohort or files | Commits | Queries | 1.18 / commit | 1.19 / commit | Repowise / commit | Gained | Lost | Net | 1.19 − 1.18 (pp) and 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AM | 4615 | 34078 | 53.70% | 54.29% | 51.31% | 308 | 204 | +104 | +0.590 [+0.13, +1.08] |
| AN | 4828 | 34524 | 54.25% | 54.71% | 52.60% | 288 | 171 | +117 | +0.463 [+0.08, +0.87] |
| All | 9443 | 68602 | 53.98% | 54.50% | 51.97% | 596 | 375 | +221 | +0.525 [+0.23, +0.85] |
| 2 | 3327 | 6654 | 46.89% | 47.64% | 44.00% | 88 | 38 | +50 | +0.751 [+0.18, +1.34] |
| 3–5 | 3284 | 12316 | 52.39% | 52.87% | 52.99% | 148 | 97 | +51 | +0.477 [+0.06, +0.91] |
| 2–5 | 6611 | 18970 | 49.62% | 50.24% | 48.47% | 236 | 135 | +101 | +0.615 [+0.22, +1.03] |
| 97+ | 52 | 9358 | 79.24% | 79.41% | 57.56% | 36 | 16 | +20 | +0.167 [+0.02, +0.31] |

## Single projects, changes to 3–5 files

Of the 96 single projects, 95 contributed at least one such change.
The 1,524 commits produced 5,729 queries. DevCore moved from 2,897 to
2,925 top-three hits against 3,268 for Repowise. Its gain against 1.18
was positive in both cohorts, with a pooled per-commit interval that
still includes zero.

| Measure | 1.18 | 1.19 | Repowise 0.66.0 | 1.19 − Repowise (pp) | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Top 3 per commit | 50.66% | 51.23% | 56.07% | -4.84 | [-14.57, +3.38] |
| Top 3 per query | 50.57% | 51.06% | 57.04% | -5.99 | [-16.69, +3.21] |
| First suggestion | 33.76% | 33.76% | 39.33% | -5.57 | [-15.27, +2.30] |
| Answered | 84.52% | 84.52% | 89.98% | -5.46 | [-16.03, +3.98] |

| Single projects | Commits | Queries | Gained | Lost | Net | 1.19 − 1.18 per commit (pp) and 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| AM | 763 | 2888 | 37 | 28 | +9 | +0.325 [-0.56, +1.29] |
| AN | 761 | 2841 | 39 | 20 | +19 | +0.813 [+0.03, +1.69] |
| AMAN | 1524 | 5729 | 76 | 48 | +28 | +0.569 [-0.03, +1.21] |

Of these requests, 879 had a filtered focus and another 83 had no
admitted target. All 962 count in the scores. Of the 4,767 remaining
queries, 2,925 hit, 1,834 received a list that missed, and eight received
no list. The corresponding 1.18 count of answered misses was 1,862.
The stored counts split Repowise first hits by eligibility but do not
provide that split for its top-three hits. The full gap cannot be
attributed to filtering alone.

The maximum possible number of answers with the current focus filter in
this slice is 4,850. Repowise gave 5,155. Ranking alone cannot close this
coverage gap. For the two full cohorts, the hypothetical coverage ceilings
are 91.86% and 89.00%. These ceilings assume an answer for every admitted
focus and do not enter any score.

### Results by structure

All percentages below give each commit equal weight. The separate rows
explain why the pooled lead does not describe every project type.

| Projects and files | Commits | Queries | 1.18 | 1.19 | Repowise | Gained | Lost | Net |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Single · All | 4309 | 29876 | 52.31% | 52.83% | 53.50% | 271 | 175 | +96 |
| Single · 2 | 1676 | 3352 | 45.64% | 46.27% | 44.39% | 45 | 24 | +21 |
| Single · 3–5 | 1524 | 5729 | 50.66% | 51.23% | 56.07% | 76 | 48 | +28 |
| Single · 2–5 | 3200 | 9081 | 48.03% | 48.63% | 49.95% | 121 | 72 | +49 |
| Single · 97+ | 25 | 4958 | 74.59% | 74.83% | 51.99% | 23 | 9 | +14 |
| Monorepo · All | 5134 | 38726 | 55.38% | 55.91% | 50.69% | 325 | 200 | +125 |
| Monorepo · 2 | 1651 | 3302 | 48.15% | 49.03% | 43.61% | 43 | 14 | +29 |
| Monorepo · 3–5 | 1760 | 6587 | 53.89% | 54.29% | 50.32% | 72 | 49 | +23 |
| Monorepo · 2–5 | 3411 | 9889 | 51.11% | 51.74% | 47.07% | 115 | 63 | +52 |
| Monorepo · 97+ | 27 | 4400 | 83.56% | 83.65% | 62.71% | 13 | 7 | +6 |

## Earlier windows

These projects informed development. Their results are descriptive.
For each replay we checked the previous scores, Repowise scores, pins,
eligibility and counts before comparing the top three.

| Window | Projects | Commits | Queries | 1.18 / commit | 1.19 / commit | Repowise / commit | Gained | Lost | Net |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AKAL | 96 | 4962 | 33124 | 50.57% | 51.09% | 50.71% | 328 | 183 | +145 |
| AIAJ | 48 | 2742 | 18791 | 54.11% | 54.60% | 52.60% | 192 | 154 | +38 |
| AGAH | 48 | 2568 | 16883 | 59.04% | 59.61% | 58.87% | 152 | 101 | +51 |
| AEAF | 48 | 2632 | 17870 | 58.51% | 58.64% | 61.58% | 119 | 98 | +21 |
| ACAD | 48 | 2719 | 20802 | 57.83% | 58.09% | 52.79% | 180 | 131 | +49 |
| MEGA | 12 | 727 | 11387 | 57.49% | 57.91% | 48.86% | 48 | 45 | +3 |
| AABB | 48 | 2535 | 17981 | 57.83% | 58.27% | 55.10% | 184 | 100 | +84 |
| XY | 24 | 1245 | 9122 | 61.86% | 62.16% | 57.99% | 77 | 54 | +23 |
| VW | 24 | 1766 | 12624 | 59.43% | 60.34% | 61.84% | 116 | 62 | +54 |
| TU | 24 | 1286 | 9431 | 60.19% | 60.53% | 58.39% | 66 | 45 | +21 |
| RS | 24 | 985 | 9691 | 57.59% | 58.41% | 57.65% | 93 | 38 | +55 |
| PQ | 24 | 1310 | 9443 | 59.66% | 60.35% | 59.61% | 79 | 39 | +40 |
| MASS | 12 | 781 | 11039 | 54.30% | 54.63% | 50.70% | 75 | 46 | +29 |

On AK and AL the per-query trace follows the same requests through
1.17, 1.18 and 1.19. Recovery counts only queries that hit in 1.17,
missed in 1.18 and hit again in 1.19.

| Files | Lost in 1.18 | Recovered in 1.19 |
| --- | ---: | ---: |
| 2 | 3 | 0 |
| 3–5 | 20 | 0 |
| 6-96 | 49 | 4 |
| 97+ | 4 | 0 |

## Reproduce the comparison

The [manifest](review-git119.json) and decision rule were frozen before
scoring. We continued a metadata screen of public JS/TS projects. Owner
families, training boundaries and test commits were checked for overlap.
The same prefix-only checkout supplied both DevCore versions and the
Repowise 0.66.0 offline index. The collector enforced one first pick and
one list length across DevCore versions on every query. At most one new
path could enter, with an explanation. The tests use default path filters.
Excluded queries count in every overall and subgroup rate.

The paired bootstrap resamples projects and commits in two stages with
10,000 draws and seed 130. The protocol applies to these Git histories
and this release of each tool. It does not evaluate other languages,
dependency graphs or private workspaces. Timing fields are diagnostic.

[Fresh collection](https://github.com/beta-tom2/albert-devcore/actions/runs/53240487478) · [480 replays](https://github.com/beta-tom2/albert-devcore/actions/runs/53240492704) · [AM rows](group-am-results.jsonl) · [AN rows](group-an-results.jsonl) · [Analysis](review119.py)

Run from the root of the tagged checkout with Python 3.12. The commands
use the saved counts. Omit `--by-size` and use `--json` to include the
paired intervals. Replace `AMAN` with `AM`, `AN` or a replay key to
inspect a specific sample.

```sh
python -B tests/review119_test.py
python -B bench/compare/review119.py
python -B bench/compare/review119.py --decision
python -B bench/compare/review119.py --sample AMAN --by-size
python -B bench/compare/review119.py --sample AMAN --group single --json
python -B bench/compare/review119.py --ceiling
```
