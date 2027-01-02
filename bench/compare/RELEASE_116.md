# DevCore 1.16 · Source and test pairs in Git history

Across **16,883 queries in 48 new projects**, DevCore 1.16 returned
8,537 correct first suggestions. That is seven more than 1.15 and 272
more than Repowise 0.66.0. DevCore also led on top-three hits per query
and coverage. Repowise led by 0.43 percentage points on the primary
metric, top-three hits per commit. **Neither cohort established parity.**

The target was better suggestions in single projects. There, first hits
fell by three against 1.15 and top-three accuracy stayed flat. All four
pooled estimates favored Repowise in single projects and DevCore in
monorepos. First hits on 2–5 files fell in both cohorts against 1.15.
A single large contributor explains the overall first-hit gain.

[Protocol](PROTOCOL_116.md) · [Manifest](review-git116.json) · [Frozen source](https://github.com/beta-tom2/albert-devcore/commit/83783ab53cd22ad73e5a9cc815583c772cadc7de) · [Measurement](https://github.com/beta-tom2/albert-devcore/actions/runs/53222768926) · [AG](group-ag-results.jsonl) · [AH](group-ah-results.jsonl) · [How ranking works](../../docs/HISTORY.md)

## Two independent groups

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AGAH | overall | 2568 | 16883 | 1.15 | 58.44% | 70.56% | 50.52% | 94.72% |
| AGAH | overall | 2568 | 16883 | 1.16 | 58.44% | 70.73% | 50.57% | 94.89% |
| AGAH | overall | 2568 | 16883 | Repowise | 58.87% | 66.64% | 48.95% | 90.23% |
| AG | overall | 1302 | 7212 | 1.15 | 56.51% | 67.64% | 48.23% | 94.98% |
| AG | overall | 1302 | 7212 | 1.16 | 56.51% | 67.65% | 48.06% | 94.98% |
| AG | overall | 1302 | 7212 | Repowise | 61.30% | 66.89% | 48.13% | 91.68% |
| AH | overall | 1266 | 9671 | 1.15 | 60.42% | 72.73% | 52.24% | 94.52% |
| AH | overall | 1266 | 9671 | 1.16 | 60.43% | 73.03% | 52.44% | 94.83% |
| AH | overall | 1266 | 9671 | Repowise | 56.37% | 66.46% | 49.57% | 89.15% |

Each cohort includes 12 single projects and 12 monorepos. All 48
windows succeeded without replacements. Within each 200-step first-parent
window we kept non-merge commits modifying at least two files in a fixed
JS/TS inventory. The 2,568 qualifying commits each count once in the
first metric. All other columns give each query equal weight. A hit is
a suggestion of another file modified in the same commit. A commit
can include paths outside this inventory. Each engine saw an isolated
copy of the same training prefix. The comparison covers default Git
history suggestions and Repowise 0.66.0 GitIndexer.

Differences below are 1.16 minus Repowise in percentage points with
paired 95% intervals. We resampled projects and then their commits
10,000 times with seed 130. Each cohort needs four lower bounds at
least −2 for parity and strictly above zero for superiority. One bound
in AG and three in AH cleared −2. **None of eight cleared zero.** Pooling
both groups cannot meet either criterion in place of separate tests.

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| AG | -4.79 [-14.28, +2.29] | +0.76 [-4.98, +5.04] | -0.07 [-6.02, +4.52] | +3.30 [-0.65, +6.14] |
| AH | +4.06 [-0.16, +8.75] | +6.58 [-0.10, +12.01] | +2.86 [-3.13, +8.13] | +5.68 [-0.69, +10.54] |
| AGAH | -0.43 [-6.02, +4.15] | +4.09 [-0.44, +8.47] | +1.61 [-2.57, +5.55] | +4.66 [+0.79, +8.09] |

## Where the first suggestion fails

For single projects, DevCore got 3,153 first hits against 3,367 for
Repowise. Of 6,392 queries, 502 had a filtered focus and another 73
had no eligible correct peer. Repowise got 272 and 37 first hits on
those two subsets. Of the 5,817 remaining queries DevCore got 95 more
first hits. That leaves a full gap of 95 − 309 = −214. Keeping all
queries in the denominator reflects what a user would see.

On 2–5 files in single projects, the gap was −65 even on open queries.
Another 147 reference hits were on excluded queries. Against 1.15,
11 first hits were gained and 27 lost, a net loss of 16. The decline
persists after removing any single project. No additional queries were
answered in single projects and no top-three outcomes changed there.

| Type | Files | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| single | All | 1313 | 6392 | 1.15 | 59.36% | 66.49% | 49.37% | 92.12% |
| single | All | 1313 | 6392 | 1.16 | 59.36% | 66.49% | 49.33% | 92.12% |
| single | All | 1313 | 6392 | Repowise | 64.30% | 68.93% | 52.68% | 94.67% |
| single | 2–5 | 1041 | 2905 | 1.15 | 56.26% | 59.28% | 44.75% | 92.15% |
| single | 2–5 | 1041 | 2905 | 1.16 | 56.26% | 59.28% | 44.20% | 92.15% |
| single | 2–5 | 1041 | 2905 | Repowise | 62.31% | 64.68% | 51.50% | 95.70% |
| single | 97+ | 0 | 0 | — | — | — | — | — |
| mono | All | 1255 | 10491 | 1.15 | 57.48% | 73.03% | 51.22% | 96.30% |
| mono | All | 1255 | 10491 | 1.16 | 57.49% | 73.32% | 51.32% | 96.59% |
| mono | All | 1255 | 10491 | Repowise | 53.20% | 65.25% | 46.69% | 87.53% |
| mono | 2–5 | 904 | 2668 | 1.15 | 52.57% | 55.58% | 38.83% | 95.84% |
| mono | 2–5 | 904 | 2668 | 1.16 | 52.57% | 55.58% | 38.79% | 95.88% |
| mono | 2–5 | 904 | 2668 | Repowise | 49.29% | 52.21% | 37.78% | 88.19% |
| mono | 97+ | 14 | 2813 | 1.15 | 90.61% | 91.25% | 64.31% | 98.65% |
| mono | 97+ | 14 | 2813 | 1.16 | 91.11% | 92.21% | 64.91% | 99.54% |
| mono | 97+ | 14 | 2813 | Repowise | 80.03% | 79.06% | 56.99% | 87.77% |

The structure labels use package manifests on the training tree as
a proxy. The protocol gives the rule. A dash means no eligible data.
In the next table the open and full gaps count first hits against
Repowise. The last three columns use DevCore 1.15 as the reference.
The omission range drops one eligible project within the row.

| Sample | Type | Files | Open | Open gap | Ref hits excluded | Full gap | First vs 1.15 | Omit one vs 1.15 | Top 3 by commit vs 1.15 (pp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AG | single | All | 2561 | +83 | 161 | -78 | -5 | -11 to +2 | +0.000 |
| AG | single | 2–5 | 1339 | -19 | 132 | -151 | -13 | -13 to -6 | +0.000 |
| AG | mono | All | 4245 | +109 | 36 | +73 | -7 | -7 to -3 | +0.002 |
| AG | mono | 2–5 | 1371 | -32 | 7 | -39 | +1 | +0 to +1 | +0.000 |
| AG | mono | 97+ | 370 | +20 | 0 | +20 | +0 | — | +0.000 |
| AH | single | All | 3256 | +12 | 148 | -136 | +2 | -1 to +6 | +0.000 |
| AH | single | 2–5 | 1267 | -46 | 15 | -61 | -3 | -4 to +0 | +0.000 |
| AH | mono | All | 5882 | +459 | 46 | +413 | +17 | -7 to +21 | +0.021 |
| AH | mono | 2–5 | 1172 | +71 | 5 | +66 | -2 | -2 to -1 | +0.000 |
| AH | mono | 97+ | 2430 | +208 | 5 | +203 | +17 | -5 to +22 | +0.577 |
| AGAH | single | All | 5817 | +95 | 309 | -214 | -3 | -9 to +4 | +0.000 |
| AGAH | single | 2–5 | 2606 | -65 | 147 | -212 | -16 | -17 to -9 | +0.000 |
| AGAH | mono | All | 10127 | +568 | 82 | +486 | +10 | -14 to +14 | +0.011 |
| AGAH | mono | 2–5 | 2543 | +39 | 12 | +27 | -1 | -2 to +0 | +0.000 |
| AGAH | mono | 97+ | 2800 | +228 | 5 | +223 | +17 | -5 to +22 | +0.495 |

## Privacy and coverage

Both versions kept the default path filters. No expanded names, tracked
outputs, edited moves or sparse leads were enabled. An exact training
pair requires two paths before filtering. The collector rejected
displaced prior suggestions, duplicates, the focus itself, excluded
paths and lost top-three hits. Testing only filtered queries would
miss selection errors, so the open subset is purely diagnostic.

| Sample | Files | Total | Focus out | All peers out | Ref hits on focus out | Ref hits on peers out | Open | 1.16 first on open | Ref first on open | Open gap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AG | All | 7212 | 349 | 57 | 161 | 36 | 6806 | 3466 | 3274 | 192 |
| AG | 2–5 | 2952 | 185 | 57 | 103 | 36 | 2710 | 1181 | 1232 | -51 |
| AG | 97+ | 370 | 0 | 0 | 0 | 0 | 370 | 226 | 206 | 20 |
| AH | All | 9671 | 491 | 42 | 193 | 1 | 9138 | 5071 | 4600 | 471 |
| AH | 2–5 | 2621 | 142 | 40 | 19 | 1 | 2439 | 1138 | 1113 | 25 |
| AH | 97+ | 2443 | 13 | 0 | 5 | 0 | 2430 | 1600 | 1392 | 208 |
| AGAH | All | 16883 | 840 | 99 | 354 | 37 | 15944 | 8537 | 7874 | 663 |
| AGAH | 2–5 | 5573 | 327 | 97 | 122 | 37 | 5149 | 2319 | 2345 | -26 |
| AGAH | 97+ | 2813 | 13 | 0 | 5 | 0 | 2800 | 1826 | 1598 | 228 |

Of 16,883 queries, 840 had an excluded focus and 99 had no eligible
correct peer. A suggestion can still appear in the latter case. Of
862 unanswered queries, 840 had a filtered focus, 11 had no seed edits,
six had no repeat and five had no partners. In total 11,942 lists
contained a correct file and 3,980 answered queries had no listed match,
in addition to the 99 with all peers excluded.

## Changes relative to 1.15

Each gain or loss counts an individual query. The intervals in these
tables compare 1.16 with 1.15. The 2–5 rows overlap the two preceding
sizes. On 6–96 files the net first-hit gain was seven. First-hit
intervals include zero. All 30 new top-three hits were in the rare
subset. There were 30 additional answers.

| Sample | Files | 1.15 | 1.16 | Repowise | Gained | Lost | Net | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AG | All | 3478 | 3466 | 3471 | 31 | 43 | -12 | [-0.58, +0.22] |
| AG | 2 | 356 | 349 | 434 | 5 | 12 | -7 | [-1.82, +0.23] |
| AG | 3–5 | 837 | 832 | 937 | 5 | 10 | -5 | [-1.00, +0.19] |
| AG | 2–5 | 1193 | 1181 | 1371 | 10 | 22 | -12 | [-1.10, +0.13] |
| AG | 97+ | 226 | 226 | 206 | 2 | 2 | +0 | [-0.91, +1.32] |
| AH | All | 5052 | 5071 | 4794 | 44 | 25 | +19 | [-0.26, +0.88] |
| AH | 2 | 311 | 312 | 297 | 2 | 1 | +1 | [-0.30, +0.60] |
| AH | 3–5 | 832 | 826 | 836 | 0 | 6 | -6 | [-0.91, +0.00] |
| AH | 2–5 | 1143 | 1138 | 1133 | 2 | 7 | -5 | [-0.59, +0.08] |
| AH | 97+ | 1583 | 1600 | 1397 | 27 | 10 | +17 | [-0.69, +2.60] |
| AGAH | All | 8530 | 8537 | 8265 | 75 | 68 | +7 | [-0.30, +0.52] |
| AGAH | 2 | 667 | 661 | 731 | 7 | 13 | -6 | [-1.00, +0.24] |
| AGAH | 3–5 | 1669 | 1658 | 1773 | 5 | 16 | -11 | [-0.73, +0.00] |
| AGAH | 2–5 | 2336 | 2319 | 2504 | 12 | 29 | -17 | [-0.74, +0.02] |
| AGAH | 97+ | 1809 | 1826 | 1603 | 29 | 12 | +17 | [-0.66, +2.32] |

| Sample | Files | Gained | Lost | Top three by commit (pp) |
| --- | ---: | ---: | ---: | ---: |
| AG | All | 1 | 0 | +0.001 [+0.000, +0.004] |
| AG | 2 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AG | 3–5 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AG | 2–5 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AG | 97+ | 0 | 0 | +0.000 [+0.000, +0.000] |
| AH | All | 29 | 0 | +0.010 [+0.000, +0.039] |
| AH | 2 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AH | 3–5 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AH | 2–5 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AH | 97+ | 27 | 0 | +0.577 [+0.000, +1.846] |
| AGAH | All | 30 | 0 | +0.005 [+0.000, +0.021] |
| AGAH | 2 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AGAH | 3–5 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AGAH | 2–5 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AGAH | 97+ | 27 | 0 | +0.495 [+0.000, +1.629] |

For the project counts below, a tie means equal first-hit totals.
DevExpress/devextreme-reactive contributed 24 extra first hits, 29
extra top-three hits and all 30 extra answers. Removing it turns the
overall first-hit change from +7 to −17 and the 97+ change from +17
to −5. The 2–5 change stays negative under every single omission.

| Sample | Files | Projects up | Down | Tied | Min net after omission | Max net after omission |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| AG | All | 2 | 6 | 16 | -18 | -5 |
| AG | 2–5 | 1 | 2 | 21 | -13 | -5 |
| AG | 97+ | 0 | 0 | 1 | — | — |
| AH | All | 4 | 5 | 15 | -5 | +23 |
| AH | 2–5 | 1 | 4 | 19 | -6 | -2 |
| AH | 97+ | 1 | 1 | 1 | -5 | +22 |
| AGAH | All | 6 | 11 | 31 | -17 | +14 |
| AGAH | 2–5 | 2 | 6 | 40 | -18 | -10 |
| AGAH | 97+ | 1 | 1 | 2 | -5 | +22 |

## Sensitivity against Repowise

The following three tables show the range of percentage point gaps
after dropping one eligible project from the pool. The first table
includes all sizes.

| Omit one project | Minimum gap | Omitted | Maximum gap | Omitted |
| --- | ---: | ---: | ---: | ---: |
| Top 3 by commit | -1.168 | searchkit/searchkit | +1.683 | techfort/LokiJS |
| Top 3 by query | +2.326 | DevExpress/devextreme-reactive | +4.940 | SheetJS/sheetjs |
| First by query | +0.108 | DevExpress/devextreme-reactive | +2.445 | techfort/LokiJS |
| Answered | +3.243 | DevExpress/devextreme-reactive | +5.487 | SheetJS/sheetjs |

### Changes to 2–5 files

| Omit one project | Minimum gap | Omitted | Maximum gap | Omitted |
| --- | ---: | ---: | ---: | ---: |
| Top 3 by commit | -2.545 | searchkit/searchkit | +1.043 | techfort/LokiJS |
| Top 3 by query | -2.049 | searchkit/searchkit | +1.190 | techfort/LokiJS |
| First by query | -3.860 | searchkit/searchkit | -0.948 | techfort/LokiJS |
| Answered | +1.171 | searchkit/searchkit | +3.011 | techfort/LokiJS |

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| AG | -6.95 [-18.07, +1.51] | -6.03 [-15.76, +1.59] | -6.44 [-16.34, +0.98] | -0.34 [-5.97, +4.31] |
| AH | +4.26 [-0.05, +9.21] | +4.24 [+0.08, +9.24] | +0.19 [-6.33, +5.53] | +4.27 [-0.11, +9.04] |
| AGAH | -1.71 [-8.20, +3.68] | -1.20 [-6.97, +3.72] | -3.32 [-9.47, +1.67] | +1.83 [-1.77, +5.30] |

### Changes to 97 or more files

All 14 commits came from four monorepos. Two commits in AG came from
dsherret/ts-morph alone. Omitting that project leaves no AG observations.
The other 12 commits came from three AH projects. One contributed
1,477 of 2,813 pooled queries. All four pooled margins against Repowise
remain positive under any one omission, but this sample cannot establish
a result for single projects.

| Omit one project | Minimum gap | Omitted | Maximum gap | Omitted |
| --- | ---: | ---: | ---: | ---: |
| Top 3 by commit | +5.533 | DevExpress/devextreme-reactive | +14.027 | remeda/remeda |
| Top 3 by query | +6.587 | DevExpress/devextreme-reactive | +16.159 | remeda/remeda |
| First by query | +2.545 | DevExpress/devextreme-reactive | +11.346 | remeda/remeda |
| Answered | +7.710 | DevExpress/devextreme-reactive | +14.244 | remeda/remeda |

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| AG | +2.97 [+0.00, +5.94] | +3.51 [+0.00, +5.94] | +5.41 [+1.99, +7.76] | +6.22 [+5.96, +6.39] |
| AH | +12.43 [+3.28, +19.05] | +14.61 [+4.42, +20.82] | +8.31 [-0.98, +16.05] | +12.61 [+4.66, +20.63] |
| AGAH | +11.08 [+2.96, +17.51] | +13.15 [+3.81, +19.45] | +7.93 [-0.07, +14.58] | +11.77 [+5.23, +17.12] |

## Size and frequency

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AGAH | 2 | 976 | 1952 | 1.15 | 47.90% | 47.90% | 34.17% | 94.16% |
| AGAH | 2 | 976 | 1952 | 1.16 | 47.90% | 47.90% | 33.86% | 94.16% |
| AGAH | 2 | 976 | 1952 | Repowise | 49.90% | 49.90% | 37.45% | 92.37% |
| AGAH | 3–5 | 969 | 3621 | 1.15 | 61.23% | 62.69% | 46.09% | 93.79% |
| AGAH | 3–5 | 969 | 3621 | 1.16 | 61.23% | 62.69% | 45.79% | 93.81% |
| AGAH | 3–5 | 969 | 3621 | Repowise | 62.66% | 63.46% | 48.96% | 91.96% |
| AGAH | 2–5 | 1945 | 5573 | 1.15 | 54.54% | 57.51% | 41.92% | 93.92% |
| AGAH | 2–5 | 1945 | 5573 | 1.16 | 54.54% | 57.51% | 41.61% | 93.94% |
| AGAH | 2–5 | 1945 | 5573 | Repowise | 56.26% | 58.71% | 44.93% | 92.10% |
| AGAH | 6–10 | 367 | 2742 | 1.15 | 69.85% | 69.91% | 50.55% | 94.46% |
| AGAH | 6–10 | 367 | 2742 | 1.16 | 69.85% | 69.91% | 50.73% | 94.57% |
| AGAH | 6–10 | 367 | 2742 | Repowise | 66.87% | 67.03% | 48.87% | 92.20% |
| AGAH | 11–24 | 165 | 2547 | 1.15 | 67.75% | 67.88% | 48.29% | 92.23% |
| AGAH | 11–24 | 165 | 2547 | 1.16 | 67.75% | 67.88% | 48.33% | 92.23% |
| AGAH | 11–24 | 165 | 2547 | Repowise | 65.85% | 66.08% | 48.33% | 89.36% |
| AGAH | 25–96 | 77 | 3208 | 1.15 | 76.61% | 77.74% | 55.14% | 94.86% |
| AGAH | 25–96 | 77 | 3208 | 1.16 | 76.70% | 77.84% | 55.17% | 94.89% |
| AGAH | 25–96 | 77 | 3208 | Repowise | 68.06% | 69.64% | 49.47% | 88.15% |
| AGAH | 97+ | 14 | 2813 | 1.15 | 90.61% | 91.25% | 64.31% | 98.65% |
| AGAH | 97+ | 14 | 2813 | 1.16 | 91.11% | 92.21% | 64.91% | 99.54% |
| AGAH | 97+ | 14 | 2813 | Repowise | 80.03% | 79.06% | 56.99% | 87.77% |
| AGAH | rare | — | 4629 | 1.15 | — | 70.94% | 46.45% | 98.96% |
| AGAH | rare | — | 4629 | 1.16 | — | 71.59% | 46.96% | 99.61% |
| AGAH | rare | — | 4629 | Repowise | — | 47.94% | 34.61% | 69.17% |

Rare focuses have at most two ordinary training edits. This overlapping
subset has only project totals, so a commit-weighted score is unavailable.
The 97+ size is measured on the fixed test inventory. Sweep evidence
in training is based on Git change size before filtering.

## Following the same earlier misses

The [four-version trace](https://github.com/beta-tom2/albert-devcore/actions/runs/53222809589)
uses the same focus in the same withheld commit across AC and AD.
The [trace code](https://github.com/beta-tom2/albert-devcore/blob/f3d804ee43ab45dc77d6fa9754006e4e5fc9e6f5/trace116.py)
checks earlier scores before counting hit patterns. The last columns
follow first hits that 1.13 got right and 1.14 got wrong.

| Files | Queries | 1.13 | 1.14 | 1.15 | 1.16 | Lost in 1.14 | Back in 1.15 | Back in 1.16 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 2214 | 848 | 833 | 835 | 837 | 16 | 0 | 0 |
| 3–5 | 3236 | 1251 | 1247 | 1245 | 1253 | 17 | 0 | 2 |
| 2–5 | 5450 | 2099 | 2080 | 2080 | 2090 | 33 | 0 | 2 |
| 97+ | 4771 | 3115 | 3212 | 3210 | 3225 | 8 | 0 | 0 |

On small edits only two of 33 individual misses returned. There were
13 other new first hits and five losses relative to 1.15. The remaining
net deficit against 1.13 is nine. The 97+ net gain against 1.13 is 110.

## Historical replays

We ran both references again and verified their scores, revisions,
withheld commits, rare subsets and eligibility counts. The 288 windows
influenced selection of the ranking rules. Their 129,390 queries are
descriptive only. The first five numeric columns after queries give net
changes in first hits relative to 1.15. Size slices overlap.

[Replay run](https://github.com/beta-tom2/albert-devcore/actions/runs/53222773322) · [AEAF](replay-aeaf116.jsonl) · [ACAD](replay-acad116.jsonl) · [MEGA](replay-mega116.jsonl) · [AABB](replay-aabb116.jsonl) · [XY](replay-xy116.jsonl) · [VW](replay-vw116.jsonl) · [TU](replay-tu116.jsonl) · [RS](replay-rs116.jsonl) · [PQ](replay-pq116.jsonl) · [MASS](replay-mass116.jsonl)

| Sample | Queries | First | 2 | 3–5 | 2–5 | 97+ | Top 3 gained | Lost | Net answers |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AEAF | 17870 | 19 | 5 | 2 | 7 | 5 | 2 | 0 | 1 |
| ACAD | 20802 | 40 | 2 | 8 | 10 | 15 | 6 | 0 | 8 |
| MEGA | 11387 | 34 | 0 | 2 | 2 | 12 | 1 | 0 | 3 |
| AABB | 17981 | 6 | 8 | -2 | 6 | -2 | 2 | 0 | 1 |
| XY | 9122 | 25 | -1 | -4 | -5 | 21 | 23 | 0 | 26 |
| VW | 12624 | -2 | 2 | 0 | 2 | -2 | 4 | 0 | 4 |
| TU | 9431 | 15 | 3 | 1 | 4 | 1 | 2 | 0 | 3 |
| RS | 9691 | 12 | 1 | 0 | 1 | -1 | 49 | 0 | 11 |
| PQ | 9443 | 45 | 10 | 8 | 18 | 14 | 20 | 0 | 18 |
| MASS | 11039 | 9 | 0 | -2 | -2 | 8 | 3 | 0 | 1 |
| Total | 129390 | 203 | 30 | 13 | 43 | 71 | 112 | 0 | 76 |

Only the older windows can illustrate 97+ edits in single projects.
They retain their original structure labels. They cannot fill the
empty cell in the fresh comparison.

| Engine | Windows | Commits | Queries | First hits | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.15 | 19 | 39 | 8083 | 6517 | 87.53% | 90.92% | 80.63% | 96.54% |
| 1.16 | 19 | 39 | 8083 | 6540 | 87.53% | 90.92% | 80.91% | 96.54% |
| Repowise | 19 | 39 | 8083 | 4250 | 64.39% | 59.78% | 52.58% | 63.12% |

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AEAF | overall | 2632 | 17870 | 1.15 | 58.32% | 69.31% | 52.42% | 91.49% |
| AEAF | overall | 2632 | 17870 | 1.16 | 58.33% | 69.32% | 52.52% | 91.49% |
| AEAF | overall | 2632 | 17870 | Repowise | 61.58% | 68.61% | 52.62% | 89.88% |
| ACAD | overall | 2719 | 20802 | 1.15 | 56.87% | 70.66% | 51.55% | 94.49% |
| ACAD | overall | 2719 | 20802 | 1.16 | 56.88% | 70.69% | 51.75% | 94.53% |
| ACAD | overall | 2719 | 20802 | Repowise | 52.79% | 61.16% | 44.06% | 83.91% |
| MEGA | overall | 727 | 11387 | 1.15 | 57.33% | 80.28% | 64.16% | 96.21% |
| MEGA | overall | 727 | 11387 | 1.16 | 57.35% | 80.29% | 64.46% | 96.23% |
| MEGA | overall | 727 | 11387 | Repowise | 48.86% | 54.26% | 42.47% | 69.61% |
| AABB | overall | 2535 | 17981 | 1.15 | 57.02% | 66.02% | 48.67% | 88.93% |
| AABB | overall | 2535 | 17981 | 1.16 | 57.02% | 66.03% | 48.70% | 88.93% |
| AABB | overall | 2535 | 17981 | Repowise | 55.10% | 65.15% | 48.66% | 86.24% |
| XY | overall | 1245 | 9122 | 1.15 | 61.67% | 72.00% | 56.61% | 92.67% |
| XY | overall | 1245 | 9122 | 1.16 | 61.67% | 72.25% | 56.88% | 92.95% |
| XY | overall | 1245 | 9122 | Repowise | 57.99% | 61.00% | 44.57% | 82.66% |
| VW | overall | 1766 | 12624 | 1.15 | 59.02% | 70.48% | 55.21% | 90.16% |
| VW | overall | 1766 | 12624 | 1.16 | 59.02% | 70.51% | 55.20% | 90.19% |
| VW | overall | 1766 | 12624 | Repowise | 61.84% | 68.78% | 53.20% | 87.75% |
| TU | overall | 1286 | 9431 | 1.15 | 59.73% | 73.14% | 57.49% | 93.26% |
| TU | overall | 1286 | 9431 | 1.16 | 59.75% | 73.16% | 57.65% | 93.29% |
| TU | overall | 1286 | 9431 | Repowise | 58.39% | 67.67% | 51.24% | 88.65% |
| RS | overall | 985 | 9691 | 1.15 | 57.42% | 73.90% | 56.44% | 93.56% |
| RS | overall | 985 | 9691 | 1.16 | 57.48% | 74.41% | 56.57% | 93.67% |
| RS | overall | 985 | 9691 | Repowise | 57.65% | 60.06% | 45.36% | 77.27% |
| PQ | overall | 1310 | 9443 | 1.15 | 59.24% | 68.55% | 50.09% | 91.60% |
| PQ | overall | 1310 | 9443 | 1.16 | 59.27% | 68.76% | 50.57% | 91.79% |
| PQ | overall | 1310 | 9443 | Repowise | 59.61% | 65.35% | 47.46% | 87.28% |
| MASS | overall | 781 | 11039 | 1.15 | 53.98% | 72.75% | 54.23% | 92.16% |
| MASS | overall | 781 | 11039 | 1.16 | 53.98% | 72.78% | 54.32% | 92.16% |
| MASS | overall | 781 | 11039 | Repowise | 50.70% | 57.41% | 42.55% | 73.84% |

## Reproduction

From the tagged source tree with Python 3.12, audit the archived
counts and regenerate the intervals without network access.

```sh
python3 -B tests/review116_test.py
python3 -B bench/compare/review116.py
python3 -B bench/compare/review116.py --sample AG
python3 -B bench/compare/review116.py --sample AH
python3 -B bench/compare/review116.py --sample AGAH --json
python3 -B bench/compare/review116.py --sample AGAH --group single --summary
python3 -B bench/compare/review116.py --sample AEAF --by-size
```

For collection in a disposable Linux environment use Git, Node 22,
Python 3.12 and `repowise==0.66.0`. Run
`python3 -B bench/compare/cohort.py --review116 0` for indices 0–47.
To repeat an archive use `--replay116 AEAF 0` and replace the sample
and index as needed. AEAF, ACAD and AABB use 0–47, MEGA and MASS use
0–11 and other archives use 0–23. The trace runs separately in disposable
copies of the frozen source tree. No project code needs to run.
