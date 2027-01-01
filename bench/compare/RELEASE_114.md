# DevCore 1.14 · First suggestions on large changes

On changes to **97 or more files**, DevCore 1.14 got the first suggestion
right **3,212 times in 4,771 queries** (67.32%). Version 1.13 scored
3,115 and Repowise 0.66.0 scored 2,600. The gain against 1.13 was
2.03 percentage points, with a paired 95% interval of +1.02 to +2.98.
Nine of ten eligible projects gained first hits.
In the separate stress sample, 1.14 gained 38 first hits over 1.13.

Across **20,802 queries on 48 new projects**, DevCore led Repowise
on all four estimates in each cohort. Both cleared parity. Seven of
eight lower 95% bounds were positive, one short of the requirement
for consistent superiority. In AC the top-three gap per commit was
+2.96 points, with an interval of −1.73 to +7.12.

Against 1.13, the new rule gained 86 first hits overall, 43 top-three
hits and 40 answers. It lost 15 first hits on pairs and four on groups
of 3–5. The interval for the two-file change lies entirely below zero.
That regression merits a separate follow-up.

[Protocol](PROTOCOL_114.md) · [Manifest](review-git114.json) · [Stress sample](mass-git114.json) · [Frozen source](https://github.com/beta-tom2/albert-devcore/commit/027ac17585df873c29b72daa2b3eda204e5ab617) · [Measurement](https://github.com/beta-tom2/albert-devcore/actions/runs/53208785844) · [AC](group-ac-results.jsonl) · [AD](group-ad-results.jsonl) · [MEGA](mega114.jsonl)

## Independent projects

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| ACAD | overall | 2719 | 20802 | 1.13 | 56.82% | 70.42% | 51.11% | 94.27% |
| ACAD | overall | 2719 | 20802 | 1.14 | 56.86% | 70.62% | 51.52% | 94.47% |
| ACAD | overall | 2719 | 20802 | Repowise | 52.79% | 61.16% | 44.06% | 83.91% |
| AC | overall | 1394 | 9902 | 1.13 | 56.59% | 66.22% | 46.88% | 93.68% |
| AC | overall | 1394 | 9902 | 1.14 | 56.59% | 66.22% | 47.01% | 93.68% |
| AC | overall | 1394 | 9902 | Repowise | 53.63% | 58.74% | 40.95% | 84.76% |
| AD | overall | 1325 | 10900 | 1.13 | 57.06% | 74.23% | 54.94% | 94.82% |
| AD | overall | 1325 | 10900 | 1.14 | 57.15% | 74.62% | 55.61% | 95.18% |
| AD | overall | 1325 | 10900 | Repowise | 51.91% | 63.37% | 46.88% | 83.14% |

Top three by commit gives each eligible commit equal weight. The other
columns give each query equal weight. A hit means that at least one of
the suggested files changed alongside the focus. All rates include
unanswered queries. Each group has 12 single projects and 12 monorepos.
No substitutions were needed. The offline audit enforces all twelve
stress projects, including a check for a shortened manifest.

Both versions use default history ranking. Repowise 0.66.0 GitIndexer
uses its own isolated copy of the same training prefix. Each project
contributes a withheld window of 200 first-parent steps. Only non-merge
commits modifying at least two files in a fixed JS/TS inventory qualify.
The original commits can include other paths. No expanded names, tracked
outputs, similarity matching or sparse mode were enabled.

The collector checked each prior suggestion was retained before any new
ones, with no duplicates, self suggestions or excluded paths. Both versions
kept 1,086 queries with a filtered focus and 75 with all targets
filtered as misses. The study covers Git suggestions only.

### Uncertainty

The table shows percentage point gaps against Repowise with marginal 95%
intervals. Each of 10,000 paired draws resamples projects then commits,
using seed 130. ACAD pools both groups. Only the two independent groups
can qualify. For parity each lower endpoint must be at least −2 points.
For consistent superiority all eight must exceed zero.

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| ACAD | +4.07 [+0.60, +7.07] | +9.46 [+4.52, +14.42] | +7.46 [+3.77, +10.99] | +10.56 [+4.98, +16.11] |
| AC | +2.96 [-1.73, +7.12] | +7.48 [+2.59, +12.56] | +6.06 [+1.66, +10.33] | +8.92 [+2.53, +16.06] |
| AD | +5.24 [+0.07, +9.26] | +11.26 [+2.79, +18.60] | +8.73 [+2.83, +13.70] | +12.05 [+3.08, +19.86] |

AC passed parity only. AD passed both thresholds.

## Changes to at least 97 eligible files

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| ACAD | 97+ | 19 | 4771 | 1.13 | 78.24% | 85.77% | 65.29% | 94.26% |
| ACAD | 97+ | 19 | 4771 | 1.14 | 79.11% | 86.23% | 67.32% | 94.61% |
| ACAD | 97+ | 19 | 4771 | Repowise | 71.90% | 68.29% | 54.50% | 75.46% |
| AC | 97+ | 6 | 1447 | 1.13 | 72.34% | 78.09% | 53.90% | 93.78% |
| AC | 97+ | 6 | 1447 | 1.14 | 72.34% | 78.09% | 55.98% | 93.78% |
| AC | 97+ | 6 | 1447 | Repowise | 61.20% | 61.99% | 45.27% | 75.47% |
| AD | 97+ | 13 | 3324 | 1.13 | 80.96% | 89.11% | 70.25% | 94.46% |
| AD | 97+ | 13 | 3324 | 1.14 | 82.24% | 89.77% | 72.26% | 94.98% |
| AD | 97+ | 13 | 3324 | Repowise | 76.83% | 71.03% | 58.51% | 75.45% |
| MEGA | 97+ | 25 | 6471 | 1.13 | 88.45% | 90.99% | 77.59% | 95.47% |
| MEGA | 97+ | 25 | 6471 | 1.14 | 88.45% | 91.01% | 78.18% | 95.49% |
| MEGA | 97+ | 25 | 6471 | Repowise | 58.11% | 54.01% | 46.01% | 58.99% |

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| ACAD | +7.21 [-8.05, +22.18] | +17.94 [+1.19, +29.89] | +12.83 [+0.55, +20.98] | +19.16 [-0.12, +32.33] |
| AC | +11.13 [-2.63, +30.28] | +16.10 [-0.38, +37.78] | +10.71 [-3.88, +29.96] | +18.31 [-0.25, +45.87] |
| AD | +5.41 [-14.03, +24.87] | +18.74 [-6.24, +32.79] | +13.75 [-3.48, +21.36] | +19.52 [-7.99, +33.68] |
| MEGA | +30.34 [+8.75, +45.45] | +37.00 [+12.94, +51.61] | +32.17 [+7.06, +46.55] | +36.50 [+12.72, +50.59] |

Only ten projects in ACAD have a qualifying mass change. A separate
stress test, MEGA, selects twelve additional projects because each
contains a large change. MEGA never contributes to AC, AD or their pool.
For comparison, here is the whole stress sample across all sizes.

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| MEGA | overall | 727 | 11387 | 1.13 | 57.31% | 80.17% | 63.66% | 96.14% |
| MEGA | overall | 727 | 11387 | 1.14 | 57.31% | 80.18% | 64.06% | 96.15% |
| MEGA | overall | 727 | 11387 | Repowise | 48.86% | 54.26% | 42.47% | 69.61% |

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| MEGA | +8.46 [+3.17, +13.45] | +25.92 [+9.23, +39.71] | +21.59 [+5.58, +34.70] | +26.55 [+9.20, +41.15] |

### What changed against 1.13

A gain is a first answer that became correct. A loss is the reverse.
Both can happen in one commit. Net counts subtract losses from gains.
Intervals here measure the change in first-hit rates in percentage points
against **1.13**. Size-specific draws use only eligible projects and commits.

| Sample | Files | 1.13 | 1.14 | Repowise | Gained | Lost | Net | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| ACAD | All | 10631 | 10717 | 9165 | 181 | 95 | +86 | [-0.19, +0.99] |
| ACAD | 2 | 848 | 833 | 785 | 1 | 16 | -15 | [-1.45, -0.11] |
| ACAD | 3–5 | 1251 | 1247 | 1122 | 13 | 17 | -4 | [-0.67, +0.38] |
| ACAD | 2–5 | 2099 | 2080 | 1907 | 14 | 33 | -19 | [-0.83, +0.05] |
| ACAD | 97+ | 3115 | 3212 | 2600 | 105 | 8 | +97 | [+1.02, +2.98] |
| AC | All | 4642 | 4655 | 4055 | 72 | 59 | +13 | [-0.52, +0.64] |
| AC | 2 | 439 | 435 | 415 | 1 | 5 | -4 | [-1.16, +0.21] |
| AC | 3–5 | 631 | 627 | 586 | 6 | 10 | -4 | [-1.01, +0.52] |
| AC | 2–5 | 1070 | 1062 | 1001 | 7 | 15 | -8 | [-0.93, +0.27] |
| AC | 97+ | 780 | 810 | 655 | 36 | 6 | +30 | [+1.03, +2.83] |
| AD | All | 5989 | 6062 | 5110 | 109 | 36 | +73 | [-0.26, +1.52] |
| AD | 2 | 409 | 398 | 370 | 0 | 11 | -11 | [-2.25, -0.08] |
| AD | 3–5 | 620 | 620 | 536 | 7 | 7 | +0 | [-0.76, +0.65] |
| AD | 2–5 | 1029 | 1018 | 906 | 7 | 18 | -11 | [-1.11, +0.14] |
| AD | 97+ | 2335 | 2402 | 1945 | 69 | 2 | +67 | [+0.54, +3.37] |
| MEGA | All | 7249 | 7294 | 4836 | 77 | 32 | +45 | [+0.07, +0.90] |
| MEGA | 2 | 164 | 163 | 139 | 0 | 1 | -1 | [-1.00, +0.00] |
| MEGA | 3–5 | 382 | 382 | 325 | 4 | 4 | +0 | [-0.99, +1.35] |
| MEGA | 2–5 | 546 | 545 | 464 | 4 | 5 | -1 | [-0.88, +0.90] |
| MEGA | 97+ | 5021 | 5059 | 2977 | 51 | 13 | +38 | [+0.17, +1.48] |

The next table counts projects by their net gain. The last two columns
show the range of net first hits left after removing any single eligible
project. Projects without an eligible commit in that slice are omitted.

| Sample | Files | Projects up | Down | Tied | Min net after omission | Max net after omission |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| ACAD | All | 9 | 11 | 28 | +39 | +100 |
| ACAD | 97+ | 9 | 1 | 0 | +62 | +98 |
| AC | All | 4 | 6 | 14 | -1 | +27 |
| AC | 97+ | 3 | 0 | 0 | +17 | +24 |
| AD | All | 5 | 5 | 14 | +26 | +79 |
| AD | 97+ | 6 | 1 | 0 | +32 | +68 |
| MEGA | All | 8 | 0 | 4 | +31 | +45 |
| MEGA | 97+ | 7 | 0 | 5 | +24 | +38 |

### How much can the ranking change?

A query is open if the focus and at least one changed companion are
admitted by the normal scanner. The two exclusion columns count mutually
exclusive cases. Their reference hits explain the difference between
the open gap and the full result. Counts alone say nothing about whether
a specific file would be safe to expose. Only aggregate counts go into
the archive. All queries stay in the published comparison.

| Sample | Files | Total | Focus out | All peers out | Ref hits on focus out | Ref hits on peers out | Open | 1.14 first on open | Ref first on open | Open gap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| ACAD | All | 20802 | 1086 | 75 | 503 | 13 | 19641 | 10717 | 8649 | 2068 |
| ACAD | 97+ | 4771 | 236 | 0 | 145 | 0 | 4535 | 3212 | 2455 | 757 |
| AC | All | 9902 | 615 | 38 | 289 | 8 | 9249 | 4655 | 3758 | 897 |
| AC | 97+ | 1447 | 90 | 0 | 41 | 0 | 1357 | 810 | 614 | 196 |
| AD | All | 10900 | 471 | 37 | 214 | 5 | 10392 | 6062 | 4891 | 1171 |
| AD | 97+ | 3324 | 146 | 0 | 104 | 0 | 3178 | 2402 | 1841 | 561 |
| MEGA | All | 11387 | 365 | 9 | 135 | 2 | 11013 | 7294 | 4699 | 2595 |
| MEGA | 97+ | 6471 | 232 | 0 | 92 | 0 | 6239 | 5059 | 2885 | 2174 |
| AABB | All | 17981 | 1966 | 128 | 987 | 58 | 15887 | 8730 | 7705 | 1025 |
| AABB | 97+ | 3187 | 854 | 0 | 510 | 0 | 2333 | 1835 | 1588 | 247 |

For the fresh pool, the first-hit gap on open queries was +2,068.
Repowise had 503 additional first hits where the focus was filtered
and 13 where no eligible companion remained. The full gap is +1,552.

In the earlier [1.13 study](RELEASE_113.md), AABB had a deficit of 268
first hits on 97+ files. On those exact windows 1.14 scored
1,835 vs 1,830 in 1.13
and 2,098 in Repowise. Repowise recorded
510 first hits on queries where DevCore had no eligible
focus or no eligible target. The remaining gap on open queries was
+247 for DevCore. The difference between AABB and ACAD
also reflects different project populations. Only the within-window
comparisons isolate a change in ranking.

### Sensitivity to one project

Ranges of pooled gaps against Repowise in percentage points when omitting
one project at a time. First, all sizes combined.

| Omit one project | Minimum gap | Omitted | Maximum gap | Omitted |
| --- | ---: | ---: | ---: | ---: |
| Top 3 by commit | +3.568 | livekit/client-sdk-js | +4.730 | kimmobrunfeldt/progressbar.js |
| Top 3 by query | +8.208 | capricorn86/happy-dom | +10.432 | instructure/instructure-ui |
| First by query | +6.680 | vaadin/web-components | +7.969 | instructure/instructure-ui |
| Answered | +9.406 | capricorn86/happy-dom | +11.692 | instructure/instructure-ui |

The same calculation restricted to 97+ files.

| Omit one project | Minimum gap | Omitted | Maximum gap | Omitted |
| --- | ---: | ---: | ---: | ---: |
| Top 3 by commit | +4.177 | capricorn86/happy-dom | +14.218 | instructure/instructure-ui |
| Top 3 by query | +13.989 | capricorn86/happy-dom | +22.292 | instructure/instructure-ui |
| First by query | +9.664 | vaadin/web-components | +14.765 | instructure/instructure-ui |
| Answered | +15.358 | vaadin/web-components | +24.150 | instructure/instructure-ui |

## Other sizes and rare files

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| ACAD | 2 | 1107 | 2214 | 1.13 | 50.95% | 50.95% | 38.30% | 93.54% |
| ACAD | 2 | 1107 | 2214 | 1.14 | 50.95% | 50.95% | 37.62% | 93.54% |
| ACAD | 2 | 1107 | 2214 | Repowise | 47.83% | 47.83% | 35.46% | 90.74% |
| ACAD | 3–5 | 855 | 3236 | 1.13 | 55.30% | 56.00% | 38.66% | 94.87% |
| ACAD | 3–5 | 855 | 3236 | 1.14 | 55.38% | 56.09% | 38.54% | 94.96% |
| ACAD | 3–5 | 855 | 3236 | Repowise | 51.51% | 52.19% | 34.67% | 88.75% |
| ACAD | 2–5 | 1962 | 5450 | 1.13 | 52.85% | 53.94% | 38.51% | 94.33% |
| ACAD | 2–5 | 1962 | 5450 | 1.14 | 52.88% | 54.00% | 38.17% | 94.39% |
| ACAD | 2–5 | 1962 | 5450 | Repowise | 49.43% | 50.42% | 34.99% | 89.56% |
| ACAD | 6–10 | 406 | 2998 | 1.13 | 60.72% | 61.54% | 42.73% | 91.79% |
| ACAD | 6–10 | 406 | 2998 | 1.14 | 60.76% | 61.57% | 42.53% | 91.89% |
| ACAD | 6–10 | 406 | 2998 | Repowise | 58.63% | 58.47% | 38.66% | 87.42% |
| ACAD | 11–24 | 227 | 3536 | 1.13 | 72.35% | 73.11% | 50.34% | 95.45% |
| ACAD | 11–24 | 227 | 3536 | 1.14 | 72.35% | 73.11% | 50.31% | 95.50% |
| ACAD | 11–24 | 227 | 3536 | Repowise | 62.77% | 63.29% | 43.61% | 84.56% |
| ACAD | 25–96 | 105 | 4047 | 1.13 | 78.54% | 78.72% | 58.22% | 95.03% |
| ACAD | 25–96 | 105 | 4047 | 1.14 | 78.77% | 79.15% | 58.59% | 95.40% |
| ACAD | 25–96 | 105 | 4047 | Repowise | 67.85% | 67.36% | 48.36% | 83.10% |
| ACAD | rare | — | 6305 | 1.13 | — | 71.90% | 51.50% | 98.37% |
| ACAD | rare | — | 6305 | 1.14 | — | 72.58% | 52.32% | 99.00% |
| ACAD | rare | — | 6305 | Repowise | — | 37.19% | 26.76% | 52.24% |

The 2–5 row includes two-file and 3–5 file changes. Rare focuses have
at most two ordinary training edits. This overlapping subset has only
project totals, so a commit-weighted score is unavailable.

## Historical replays

These 180 development histories contributed to the ranking choice.
We ran both references again and checked the scores, held-out commits
and rare subsets against their archives. Replays are descriptive.
Summing the seven replay samples gives 333 additional first hits
over 1.13, including 249 on large changes. Pairs lost 17 and groups
of three to five lost 13. In AABB the 97+ deficit against Repowise
narrowed from 268 to 263. Filtering still matters in that sample.

[Replay run](https://github.com/beta-tom2/albert-devcore/actions/runs/53208783827) · [AABB](replay-aabb114.jsonl) · [XY](replay-xy114.jsonl) · [VW](replay-vw114.jsonl) · [TU](replay-tu114.jsonl) · [RS](replay-rs114.jsonl) · [PQ](replay-pq114.jsonl) · [MASS](replay-mass114.jsonl)

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AABB | overall | 2535 | 17981 | 1.13 | 56.98% | 65.98% | 48.36% | 88.88% |
| AABB | overall | 2535 | 17981 | 1.14 | 56.98% | 65.99% | 48.55% | 88.88% |
| AABB | overall | 2535 | 17981 | Repowise | 55.10% | 65.15% | 48.66% | 86.24% |
| XY | overall | 1245 | 9122 | 1.13 | 61.61% | 71.89% | 56.05% | 92.60% |
| XY | overall | 1245 | 9122 | 1.14 | 61.66% | 71.93% | 56.54% | 92.62% |
| XY | overall | 1245 | 9122 | Repowise | 57.99% | 61.00% | 44.57% | 82.66% |
| VW | overall | 1766 | 12624 | 1.13 | 58.98% | 70.41% | 55.01% | 90.13% |
| VW | overall | 1766 | 12624 | 1.14 | 58.98% | 70.42% | 55.18% | 90.13% |
| VW | overall | 1766 | 12624 | Repowise | 61.84% | 68.78% | 53.20% | 87.75% |
| TU | overall | 1286 | 9431 | 1.13 | 59.72% | 73.13% | 57.47% | 93.19% |
| TU | overall | 1286 | 9431 | 1.14 | 59.72% | 73.13% | 57.51% | 93.25% |
| TU | overall | 1286 | 9431 | Repowise | 58.39% | 67.67% | 51.24% | 88.65% |
| RS | overall | 985 | 9691 | 1.13 | 57.42% | 73.84% | 56.29% | 93.10% |
| RS | overall | 985 | 9691 | 1.14 | 57.42% | 73.88% | 56.34% | 93.53% |
| RS | overall | 985 | 9691 | Repowise | 57.65% | 60.06% | 45.36% | 77.27% |
| PQ | overall | 1310 | 9443 | 1.13 | 59.19% | 68.44% | 48.63% | 91.53% |
| PQ | overall | 1310 | 9443 | 1.14 | 59.20% | 68.52% | 50.02% | 91.54% |
| PQ | overall | 1310 | 9443 | Repowise | 59.61% | 65.35% | 47.46% | 87.28% |
| MASS | overall | 781 | 11039 | 1.13 | 53.96% | 72.56% | 53.41% | 92.06% |
| MASS | overall | 781 | 11039 | 1.14 | 53.98% | 72.71% | 54.23% | 92.13% |
| MASS | overall | 781 | 11039 | Repowise | 50.70% | 57.41% | 42.55% | 73.84% |

| Sample | Files | 1.13 | 1.14 | Repowise | Gained | Lost | Net | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AABB | All | 8695 | 8730 | 8750 | 72 | 37 | +35 | — |
| AABB | 2 | 770 | 766 | 740 | 0 | 4 | -4 | — |
| AABB | 3–5 | 1203 | 1201 | 1190 | 4 | 6 | -2 | — |
| AABB | 2–5 | 1973 | 1967 | 1930 | 4 | 10 | -6 | — |
| AABB | 97+ | 1830 | 1835 | 2098 | 9 | 4 | +5 | — |
| XY | All | 5113 | 5158 | 4066 | 78 | 33 | +45 | — |
| XY | 2 | 526 | 524 | 454 | 0 | 2 | -2 | — |
| XY | 3–5 | 577 | 576 | 539 | 3 | 4 | -1 | — |
| XY | 2–5 | 1103 | 1100 | 993 | 3 | 6 | -3 | — |
| XY | 97+ | 2115 | 2155 | 1316 | 41 | 1 | +40 | — |
| VW | All | 6944 | 6966 | 6716 | 72 | 50 | +22 | — |
| VW | 2 | 539 | 535 | 593 | 3 | 7 | -4 | — |
| VW | 3–5 | 920 | 918 | 914 | 3 | 5 | -2 | — |
| VW | 2–5 | 1459 | 1453 | 1507 | 6 | 12 | -6 | — |
| VW | 97+ | 1946 | 1949 | 1653 | 10 | 7 | +3 | — |
| TU | All | 5420 | 5424 | 4832 | 35 | 31 | +4 | — |
| TU | 2 | 411 | 406 | 411 | 0 | 5 | -5 | — |
| TU | 3–5 | 669 | 666 | 629 | 1 | 4 | -3 | — |
| TU | 2–5 | 1080 | 1072 | 1040 | 1 | 9 | -8 | — |
| TU | 97+ | 1247 | 1253 | 990 | 7 | 1 | +6 | — |
| RS | All | 5455 | 5460 | 4396 | 30 | 25 | +5 | — |
| RS | 2 | 265 | 266 | 279 | 2 | 1 | +1 | — |
| RS | 3–5 | 524 | 523 | 515 | 0 | 1 | -1 | — |
| RS | 2–5 | 789 | 789 | 794 | 2 | 2 | +0 | — |
| RS | 97+ | 2942 | 2952 | 1977 | 14 | 4 | +10 | — |
| PQ | All | 4592 | 4723 | 4482 | 213 | 82 | +131 | — |
| PQ | 2 | 449 | 449 | 409 | 3 | 3 | +0 | — |
| PQ | 3–5 | 630 | 631 | 623 | 10 | 9 | +1 | — |
| PQ | 2–5 | 1079 | 1080 | 1032 | 13 | 12 | +1 | — |
| PQ | 97+ | 757 | 840 | 671 | 91 | 8 | +83 | — |
| MASS | All | 5896 | 5987 | 4697 | 159 | 68 | +91 | — |
| MASS | 2 | 237 | 234 | 223 | 2 | 5 | -3 | — |
| MASS | 3–5 | 375 | 370 | 347 | 7 | 12 | -5 | — |
| MASS | 2–5 | 612 | 604 | 570 | 9 | 17 | -8 | — |
| MASS | 97+ | 4211 | 4313 | 3130 | 126 | 24 | +102 | — |

## Reproduction

Run from the root of the tagged source tree with Python 3.12. The
following audit uses only the archived public counts and revisions.

```sh
python3 -B tests/eligibility114_test.py
python3 -B tests/review114_test.py
python3 -B bench/compare/review114.py
python3 -B bench/compare/review114.py --sample AC
python3 -B bench/compare/review114.py --sample AD
python3 -B bench/compare/review114.py --sample ACAD --json
python3 -B bench/compare/review114.py --sample MEGA
python3 -B bench/compare/review114.py --sample AABB --by-size
```

For collection in a disposable Linux environment use Git, Node 22,
Python 3.12 and `repowise==0.66.0`. Run
`python3 -B bench/compare/cohort.py --review114 0` and repeat through
index 47. Use `--mega114` for the stress sample (0–11). For older windows
use `--replay114 AABB`, `XY`, `VW`, `TU`, `RS`, `PQ` or `MASS` followed
by the index (0–47 for AABB, 0–11 for MASS, 0–23 otherwise).
Keep all measured rows and validate with the offline programs above.
