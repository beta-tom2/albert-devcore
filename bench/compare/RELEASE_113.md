# DevCore 1.13 · Git suggestions for changes of three to five files

For changes to **3–5 files**, DevCore 1.13 got the first suggestion
right on **1,203 of 3,099 queries**, up from 1,196 for 1.12. Repowise
scored 1,190. DevCore led on four pooled estimates for this size range.
It gained 17 first hits and lost 10 against 1.12. The net gain was six
in AA and one in AB. The interval for the pooled change against 1.12
includes zero.

Across **all 17,981 queries** on 48 new projects, DevCore led on three
of four estimates. Repowise led by 55 first hits. AB cleared all four
superiority thresholds. In AA, Repowise led on every point estimate.
**The study does not demonstrate a consistent lead.**

[Protocol](PROTOCOL_113.md) · [Manifest](review-git113.json) · [Frozen source](https://github.com/beta-tom2/albert-devcore/commit/ab6dd082af080ec860b8a69f22ec0a665f75d994) · [Measurement](https://github.com/beta-tom2/albert-devcore/actions/runs/53204183906) · [AA](group-aa-results.jsonl) · [AB](group-ab-results.jsonl)

## Independent projects

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AABB | overall | 2535 | 17981 | 1.12 | 56.97% | 65.96% | 48.23% | 88.88% |
| AABB | overall | 2535 | 17981 | 1.13 | 56.98% | 65.98% | 48.36% | 88.88% |
| AABB | overall | 2535 | 17981 | Repowise | 55.10% | 65.15% | 48.66% | 86.24% |
| AA | overall | 1231 | 7569 | 1.12 | 55.17% | 58.49% | 42.44% | 81.93% |
| AA | overall | 1231 | 7569 | 1.13 | 55.18% | 58.51% | 42.57% | 81.93% |
| AA | overall | 1231 | 7569 | Repowise | 60.68% | 66.96% | 49.46% | 87.20% |
| AB | overall | 1304 | 10412 | 1.12 | 58.67% | 71.39% | 52.45% | 93.93% |
| AB | overall | 1304 | 10412 | 1.13 | 58.67% | 71.40% | 52.56% | 93.93% |
| AB | overall | 1304 | 10412 | Repowise | 49.82% | 63.83% | 48.08% | 85.55% |

Top three by commit gives each eligible commit equal weight. The other
columns give each query equal weight. A hit means that at least one of
the suggested files changed alongside the focus. All rates include
unanswered queries. Each group has 12 single projects and 12 monorepos. In AB,
54 of 55 qualifying commits for stenciljs/output-targets had appeared
under ionic-team/stencil-ds-output-targets in group M. This violated
the independent-history requirement. The [excluded row](excluded-stencil113.jsonl)
had 145 first hits versus 150 for 1.12 and 132 for Repowise in 301 queries.
It is excluded from all tables. We used the [first frozen mono reserve](https://github.com/beta-tom2/albert-devcore/actions/runs/53204569102),
theatre-js/theatre (index 54), for slot 44. No other changes.

Both versions use the default history command. Repowise 0.66.0 GitIndexer
uses its own isolated copy of the same training prefix. Each project
contributes a withheld window of 200 first-parent steps. Only non-merge
commits modifying at least two files in a fixed JS/TS inventory qualify.
The original commits can include other paths. No expanded names, tracked
outputs, similarity matching or sparse mode were enabled.

The collector checked each prior suggestion was retained before any new
ones, with no duplicates, self suggestions or excluded paths. Both versions
kept 1,966 queries with a filtered focus and 128 with all targets
filtered as misses. The study covers Git suggestions only.

### How certain is the difference?

The table shows percentage point gaps against Repowise with marginal 95%
intervals. Each of 10,000 paired draws resamples projects then commits,
using seed 130. AABB pools both groups. Only the two independent groups
can qualify. For parity each lower endpoint must be at least −2 points.
For consistent superiority all eight must exceed zero.

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| AABB | +1.88 [-4.08, +7.63] | +0.83 [-7.20, +7.03] | -0.31 [-7.01, +5.12] | +2.64 [-5.88, +9.45] |
| AA | -5.50 [-14.00, +1.26] | -8.44 [-21.11, +2.21] | -6.90 [-17.82, +2.17] | -5.27 [-19.37, +7.33] |
| AB | +8.85 [+2.63, +16.05] | +7.57 [+3.29, +13.21] | +4.49 [+0.19, +10.09] | +8.38 [+3.84, +14.23] |

AA missed parity. AB passed both thresholds. The point estimates alone
cannot settle the question.

## Three to five eligible modified files

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AABB | 3–5 | 836 | 3099 | 1.12 | 55.01% | 55.60% | 38.59% | 90.51% |
| AABB | 3–5 | 836 | 3099 | 1.13 | 55.01% | 55.60% | 38.82% | 90.51% |
| AABB | 3–5 | 836 | 3099 | Repowise | 54.06% | 54.28% | 38.40% | 86.03% |
| AA | 3–5 | 425 | 1570 | 1.12 | 52.66% | 53.12% | 37.01% | 87.07% |
| AA | 3–5 | 425 | 1570 | 1.13 | 52.66% | 53.12% | 37.39% | 87.07% |
| AA | 3–5 | 425 | 1570 | Repowise | 59.66% | 59.81% | 42.80% | 88.47% |
| AB | 3–5 | 411 | 1529 | 1.12 | 57.44% | 58.14% | 40.22% | 94.05% |
| AB | 3–5 | 411 | 1529 | 1.13 | 57.44% | 58.14% | 40.29% | 94.05% |
| AB | 3–5 | 411 | 1529 | Repowise | 48.26% | 48.59% | 33.88% | 83.52% |

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| AABB | +0.95 [-7.16, +7.96] | +1.32 [-6.75, +8.51] | +0.42 [-7.25, +7.52] | +4.49 [-3.96, +11.95] |
| AA | -7.00 [-20.03, +4.24] | -6.69 [-19.64, +4.88] | -5.41 [-18.01, +5.71] | -1.40 [-16.09, +11.66] |
| AB | +9.18 [+2.97, +16.20] | +9.55 [+3.26, +16.69] | +6.41 [-0.32, +14.50] | +10.53 [+4.57, +17.18] |

### What changed against 1.12

A gain is a first answer that became correct. A loss is the reverse.
Both can happen in one commit. Net counts subtract losses from gains.
Intervals here measure the change in first-hit rates in percentage points
against **1.12**. Size-specific draws use only eligible projects and commits.

| Sample | Files | 1.12 | 1.13 | Repowise | Gained | Lost | Net | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AABB | All | 8673 | 8695 | 8750 | 62 | 40 | +22 | [-0.06, +0.32] |
| AABB | 2 | 771 | 770 | 740 | 5 | 6 | -1 | [-0.63, +0.50] |
| AABB | 3–5 | 1196 | 1203 | 1190 | 17 | 10 | +7 | [-0.26, +0.80] |
| AABB | 2–5 | 1967 | 1973 | 1930 | 22 | 16 | +6 | [-0.26, +0.53] |
| AA | All | 3212 | 3222 | 3744 | 34 | 24 | +10 | [-0.18, +0.56] |
| AA | 2 | 407 | 408 | 474 | 5 | 4 | +1 | [-0.97, +1.10] |
| AA | 3–5 | 581 | 587 | 672 | 13 | 7 | +6 | [-0.34, +1.41] |
| AA | 2–5 | 988 | 995 | 1146 | 18 | 11 | +7 | [-0.33, +0.94] |
| AB | All | 5461 | 5473 | 5006 | 28 | 16 | +12 | [-0.11, +0.32] |
| AB | 2 | 364 | 362 | 266 | 0 | 2 | -2 | [-0.71, +0.00] |
| AB | 3–5 | 615 | 616 | 518 | 4 | 3 | +1 | [-0.54, +0.64] |
| AB | 2–5 | 979 | 978 | 784 | 4 | 5 | -1 | [-0.48, +0.36] |

The next table counts projects by their net gain. The last two columns
show the range of net first hits left after removing any single eligible
project. Projects without an eligible commit in that slice are omitted.

| Sample | Files | Projects up | Down | Tied | Min net after omission | Max net after omission |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| AABB | All | 13 | 9 | 26 | +13 | +26 |
| AABB | 3–5 | 6 | 3 | 39 | +2 | +9 |
| AA | All | 4 | 4 | 16 | +1 | +13 |
| AA | 3–5 | 3 | 1 | 20 | +1 | +7 |
| AB | All | 9 | 5 | 10 | +6 | +16 |
| AB | 3–5 | 3 | 2 | 19 | -1 | +3 |

The first-hit improvement over 1.12 survives every single-project
omission on the pooled data. The comparison with Repowise is sensitive
to individual repositories. Without jimp-dev/jimp the pooled top-three
gap per commit is −0.002 points. In AA, commercetools/commercetools-sdk-typescript
accounts for 434 of the 522 net first hits behind Repowise and 846 of the
1,356 filtered focus queries. The archive cannot say how many reference
hits came specifically from those filtered queries.

The largest change sizes explain the net gap arithmetically. Sixteen
commits involving at least 97 eligible files contributed 3,187 queries.
DevCore had 1,830 first hits on them against 2,098 for Repowise, a deficit
of 268. On all smaller changes combined, DevCore had 6,865 against 6,652,
a lead of 213. This is a diagnostic split. All 16 commits count in the
official comparison.

### Sensitivity to one project

Ranges of pooled gaps against Repowise in percentage points when omitting
one project at a time. First, all sizes combined.

| Omit one project | Minimum gap | Omitted | Maximum gap | Omitted |
| --- | ---: | ---: | ---: | ---: |
| Top 3 by commit | -0.002 | jimp-dev/jimp | +3.479 | olifolkerd/tabulator |
| Top 3 by query | +0.023 | jimp-dev/jimp | +4.054 | commercetools/commercetools-sdk-typescript |
| First by query | -1.065 | jimp-dev/jimp | +2.290 | commercetools/commercetools-sdk-typescript |
| Answered | +1.914 | storyblok/monoblok | +6.181 | commercetools/commercetools-sdk-typescript |

The same calculation restricted to 3–5 files.

| Omit one project | Minimum gap | Omitted | Maximum gap | Omitted |
| --- | ---: | ---: | ---: | ---: |
| Top 3 by commit | -0.566 | jimp-dev/jimp | +3.583 | jonobr1/two.js |
| Top 3 by query | -0.169 | jimp-dev/jimp | +3.733 | jonobr1/two.js |
| First by query | -1.146 | jimp-dev/jimp | +2.767 | jonobr1/two.js |
| Answered | +3.306 | mrousavy/react-native-vision-camera | +6.889 | olifolkerd/tabulator |

## Other sizes and rare files

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AABB | 2 | 1005 | 2010 | 1.12 | 50.50% | 50.50% | 38.36% | 93.28% |
| AABB | 2 | 1005 | 2010 | 1.13 | 50.50% | 50.50% | 38.31% | 93.28% |
| AABB | 2 | 1005 | 2010 | Repowise | 49.30% | 49.30% | 36.82% | 89.10% |
| AABB | 2–5 | 1841 | 5109 | 1.12 | 52.55% | 53.59% | 38.50% | 91.60% |
| AABB | 2–5 | 1841 | 5109 | 1.13 | 52.55% | 53.59% | 38.62% | 91.60% |
| AABB | 2–5 | 1841 | 5109 | Repowise | 51.46% | 52.32% | 37.78% | 87.24% |
| AABB | 6–10 | 367 | 2768 | 1.12 | 65.50% | 65.46% | 43.10% | 93.89% |
| AABB | 6–10 | 367 | 2768 | 1.13 | 65.50% | 65.46% | 43.46% | 93.89% |
| AABB | 6–10 | 367 | 2768 | Repowise | 61.02% | 61.02% | 41.87% | 88.04% |
| AABB | 11–24 | 234 | 3570 | 1.12 | 70.99% | 70.78% | 49.80% | 92.30% |
| AABB | 11–24 | 234 | 3570 | 1.13 | 71.02% | 70.81% | 49.83% | 92.30% |
| AABB | 11–24 | 234 | 3570 | Repowise | 66.56% | 66.27% | 46.44% | 85.57% |
| AABB | 25–96 | 77 | 3347 | 1.12 | 76.04% | 76.84% | 56.92% | 91.93% |
| AABB | 25–96 | 77 | 3347 | 1.13 | 76.05% | 76.87% | 57.07% | 91.93% |
| AABB | 25–96 | 77 | 3347 | Repowise | 73.56% | 75.11% | 56.92% | 88.53% |
| AABB | 97+ | 16 | 3187 | 1.12 | 74.21% | 69.38% | 57.42% | 73.11% |
| AABB | 97+ | 16 | 3187 | 1.13 | 74.25% | 69.41% | 57.42% | 73.11% |
| AABB | 97+ | 16 | 3187 | Repowise | 80.81% | 77.57% | 65.83% | 81.42% |
| AABB | rare | — | 4163 | 1.12 | — | 65.70% | 46.79% | 99.23% |
| AABB | rare | — | 4163 | 1.13 | — | 65.77% | 46.79% | 99.23% |
| AABB | rare | — | 4163 | Repowise | — | 35.43% | 24.12% | 54.48% |

The 2–5 row includes two-file and 3–5 file changes. Rare focuses have
at most two ordinary training edits. This overlapping subset has only
project totals, so a commit-weighted score is unavailable.

## Historical replays

These 132 development histories contributed to the ranking choice.
The replay checks that the 1.12 baseline and held-out commits still
match their archives before comparing with the stored reference.
The absence of intervals below is intentional.

[Replay run](https://github.com/beta-tom2/albert-devcore/actions/runs/53204188954) · [XY](replay-xy113.jsonl) · [VW](replay-vw113.jsonl) · [TU](replay-tu113.jsonl) · [RS](replay-rs113.jsonl) · [PQ](replay-pq113.jsonl) · [MASS](replay-mass113.jsonl)

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| XY | overall | 1245 | 9122 | 1.12 | 61.61% | 71.88% | 55.93% | 92.58% |
| XY | overall | 1245 | 9122 | 1.13 | 61.61% | 71.89% | 56.05% | 92.60% |
| XY | overall | 1245 | 9122 | Repowise | 57.99% | 61.00% | 44.57% | 82.66% |
| VW | overall | 1766 | 12624 | 1.12 | 58.98% | 70.41% | 55.01% | 90.13% |
| VW | overall | 1766 | 12624 | 1.13 | 58.98% | 70.41% | 55.01% | 90.13% |
| VW | overall | 1766 | 12624 | Repowise | 61.84% | 68.78% | 53.20% | 87.75% |
| TU | overall | 1286 | 9431 | 1.12 | 59.72% | 73.13% | 57.16% | 93.19% |
| TU | overall | 1286 | 9431 | 1.13 | 59.72% | 73.13% | 57.47% | 93.19% |
| TU | overall | 1286 | 9431 | Repowise | 58.39% | 67.67% | 51.24% | 88.65% |
| RS | overall | 985 | 9691 | 1.12 | 57.42% | 73.83% | 56.12% | 93.10% |
| RS | overall | 985 | 9691 | 1.13 | 57.42% | 73.84% | 56.29% | 93.10% |
| RS | overall | 985 | 9691 | Repowise | 57.65% | 60.06% | 45.36% | 77.27% |
| PQ | overall | 1310 | 9443 | 1.12 | 59.14% | 68.41% | 48.29% | 91.52% |
| PQ | overall | 1310 | 9443 | 1.13 | 59.19% | 68.44% | 48.63% | 91.53% |
| PQ | overall | 1310 | 9443 | Repowise | 59.61% | 65.35% | 47.46% | 87.28% |
| MASS | overall | 781 | 11039 | 1.12 | 53.96% | 72.56% | 53.15% | 92.06% |
| MASS | overall | 781 | 11039 | 1.13 | 53.96% | 72.56% | 53.41% | 92.06% |
| MASS | overall | 781 | 11039 | Repowise | 50.70% | 57.41% | 42.55% | 73.84% |

| Sample | Files | 1.12 | 1.13 | Repowise | Gained | Lost | Net | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| XY | All | 5102 | 5113 | 4066 | 31 | 20 | +11 | — |
| XY | 2 | 528 | 526 | 454 | 2 | 4 | -2 | — |
| XY | 3–5 | 575 | 577 | 539 | 9 | 7 | +2 | — |
| XY | 2–5 | 1103 | 1103 | 993 | 11 | 11 | +0 | — |
| VW | All | 6944 | 6944 | 6716 | 48 | 48 | +0 | — |
| VW | 2 | 546 | 539 | 593 | 2 | 9 | -7 | — |
| VW | 3–5 | 916 | 920 | 914 | 14 | 10 | +4 | — |
| VW | 2–5 | 1462 | 1459 | 1507 | 16 | 19 | -3 | — |
| TU | All | 5391 | 5420 | 4832 | 50 | 21 | +29 | — |
| TU | 2 | 410 | 411 | 411 | 4 | 3 | +1 | — |
| TU | 3–5 | 663 | 669 | 629 | 9 | 3 | +6 | — |
| TU | 2–5 | 1073 | 1080 | 1040 | 13 | 6 | +7 | — |
| RS | All | 5439 | 5455 | 4396 | 28 | 12 | +16 | — |
| RS | 2 | 265 | 265 | 279 | 0 | 0 | +0 | — |
| RS | 3–5 | 520 | 524 | 515 | 5 | 1 | +4 | — |
| RS | 2–5 | 785 | 789 | 794 | 5 | 1 | +4 | — |
| PQ | All | 4560 | 4592 | 4482 | 51 | 19 | +32 | — |
| PQ | 2 | 448 | 449 | 409 | 3 | 2 | +1 | — |
| PQ | 3–5 | 629 | 630 | 623 | 5 | 4 | +1 | — |
| PQ | 2–5 | 1077 | 1079 | 1032 | 8 | 6 | +2 | — |
| MASS | All | 5867 | 5896 | 4697 | 44 | 15 | +29 | — |
| MASS | 2 | 239 | 237 | 223 | 2 | 4 | -2 | — |
| MASS | 3–5 | 374 | 375 | 347 | 4 | 3 | +1 | — |
| MASS | 2–5 | 613 | 612 | 570 | 6 | 7 | -1 | — |

## Reproduction

Run from the root of the tagged source tree with Python 3.12. The
following audit uses only the archived public counts and revisions.

```sh
python3 -B tests/review113_test.py
python3 -B bench/compare/review113.py
python3 -B bench/compare/review113.py --sample AA
python3 -B bench/compare/review113.py --sample AB
python3 -B bench/compare/review113.py --sample AABB --json
python3 -B bench/compare/review113.py --sample XY --by-size
```

For collection in a disposable Linux environment use Git, Node 22,
Python 3.12 and `repowise==0.66.0`. Run
`python3 -B bench/compare/cohort.py --review113 0` and repeat through
index 47. For older windows use `--replay113 XY`, `VW`, `TU`, `RS`,
`PQ` or `MASS` followed by the index (0–11 for MASS, 0–23 otherwise).
Keep all measured rows and validate with the offline programs above.
