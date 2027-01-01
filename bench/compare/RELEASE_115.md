# DevCore 1.15 · Short edits and the first suggestion

DevCore 1.15 returned **9,367 correct first suggestions in 17,870
queries** across 48 new projects. That is eight more than 1.14 and
36 fewer than Repowise 0.66.0. Compared with 1.14, 27 first suggestions
became correct and 19 became incorrect. Four lists gained a correct
answer and none lost one. Two additional queries received suggestions.

DevCore led Repowise by 0.70 percentage points on top-three hits per
query and 1.61 points on answers. Repowise led by 3.26 points on
top-three hits per commit and 0.20 points on first hits. Neither
independent cohort cleared parity. **Zero of eight** lower 95% bounds
were positive. All eight intervals included zero.

On edits of 2–5 files, first hits rose by four compared with 1.14.
Pairs gained five and groups of three to five lost one. On 97+ files
DevCore gained one first hit. The paired intervals for each of these
gains include zero. The earlier losses on small edits remain.

[Protocol](PROTOCOL_115.md) · [Manifest](review-git115.json) · [Frozen source](https://github.com/beta-tom2/albert-devcore/commit/1fb026e3717b8d444388565adad381b3b06850f0) · [Measurement](https://github.com/beta-tom2/albert-devcore/actions/runs/53218149687) · [AE](group-ae-results.jsonl) · [AF](group-af-results.jsonl)

## Independent projects

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AEAF | overall | 2632 | 17870 | 1.14 | 58.30% | 69.29% | 52.37% | 91.48% |
| AEAF | overall | 2632 | 17870 | 1.15 | 58.32% | 69.31% | 52.42% | 91.49% |
| AEAF | overall | 2632 | 17870 | Repowise | 61.58% | 68.61% | 52.62% | 89.88% |
| AE | overall | 1434 | 8403 | 1.14 | 56.53% | 63.72% | 44.77% | 89.15% |
| AE | overall | 1434 | 8403 | 1.15 | 56.54% | 63.74% | 44.88% | 89.17% |
| AE | overall | 1434 | 8403 | Repowise | 58.05% | 63.70% | 45.36% | 89.77% |
| AF | overall | 1198 | 9467 | 1.14 | 60.40% | 74.24% | 59.12% | 93.55% |
| AF | overall | 1198 | 9467 | 1.15 | 60.45% | 74.26% | 59.11% | 93.55% |
| AF | overall | 1198 | 9467 | Repowise | 65.80% | 72.97% | 59.06% | 89.99% |

Top three by commit gives each eligible commit equal weight. The other
columns give each query equal weight. A hit means that at least one of
the suggested files changed alongside the focus. All rates include
unanswered queries. Each group has 12 single projects and 12 monorepos.
No substitutions were needed. All 2,632 qualifying commits were retained.

Both versions use default history ranking. Repowise 0.66.0 GitIndexer
uses its own isolated copy of the same training prefix. Each project
contributes a withheld window of 200 first-parent steps. Only non-merge
commits modifying at least two files in a fixed JS/TS inventory qualify.
The original commits can include other paths. No expanded names, tracked
outputs, similarity matching or sparse mode were enabled.

The collector checked each prior suggestion was retained before any new
ones, with no duplicates, self suggestions or excluded paths. Both versions
kept 1,489 queries with a filtered focus and 74 with all targets
filtered as misses. The study covers Git suggestions only.

### Project structure

Among 24 monorepos, DevCore led on all four estimates and had 532
more first hits. Among 24 single projects, Repowise led on all four
and had 568 more first hits. These are exploratory breakdowns of the
same 48 projects. They do not establish which project properties
caused the differences.

| Structure | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| single | 7664 | 1.15 | 53.11% | 60.91% | 42.68% | 87.24% |
| single | 7664 | Repowise | 63.42% | 68.03% | 50.09% | 90.63% |
| mono | 10206 | 1.15 | 63.64% | 75.62% | 59.73% | 94.68% |
| mono | 10206 | Repowise | 59.70% | 69.05% | 54.52% | 89.32% |

### Uncertainty

The table shows percentage point gaps against Repowise with marginal 95%
intervals. Each of 10,000 paired draws resamples projects then commits,
using seed 130. AEAF pools both groups. Only the two independent groups
can qualify. For parity each lower endpoint must be at least −2 points.
For consistent superiority all eight must exceed zero.

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| AEAF | -3.26 [-10.58, +2.69] | +0.70 [-5.13, +4.90] | -0.20 [-5.28, +3.75] | +1.61 [-5.49, +6.60] |
| AE | -1.52 [-9.91, +4.85] | +0.04 [-10.24, +7.60] | -0.49 [-9.19, +5.82] | -0.60 [-11.32, +7.04] |
| AF | -5.34 [-18.86, +4.18] | +1.29 [-5.52, +5.37] | +0.05 [-6.16, +4.59] | +3.56 [-6.05, +9.09] |

AE missed parity. AF missed parity.

## The size of an edit

On edits to two through five files Repowise led on all four estimates.
Removing any single project leaves all four pooled gaps negative.

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AEAF | 2–5 | 1951 | 5215 | 1.14 | 54.57% | 54.78% | 39.31% | 88.44% |
| AEAF | 2–5 | 1951 | 5215 | 1.15 | 54.59% | 54.80% | 39.39% | 88.44% |
| AEAF | 2–5 | 1951 | 5215 | Repowise | 58.73% | 58.49% | 44.26% | 93.29% |
| AE | 2–5 | 1080 | 2939 | 1.14 | 54.87% | 53.86% | 39.09% | 90.23% |
| AE | 2–5 | 1080 | 2939 | 1.15 | 54.87% | 53.86% | 39.30% | 90.23% |
| AE | 2–5 | 1080 | 2939 | Repowise | 55.84% | 56.28% | 41.75% | 93.64% |
| AF | 2–5 | 871 | 2276 | 1.14 | 54.19% | 55.98% | 39.59% | 86.12% |
| AF | 2–5 | 871 | 2276 | 1.15 | 54.25% | 56.02% | 39.50% | 86.12% |
| AF | 2–5 | 871 | 2276 | Repowise | 62.32% | 61.34% | 47.50% | 92.84% |

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| AEAF | -4.14 [-12.81, +2.57] | -3.68 [-11.57, +2.71] | -4.87 [-11.91, +0.67] | -4.85 [-12.77, +1.53] |
| AE | -0.97 [-7.79, +4.61] | -2.42 [-11.54, +4.52] | -2.45 [-10.52, +3.51] | -3.40 [-12.40, +3.59] |
| AF | -8.07 [-24.78, +5.02] | -5.32 [-19.21, +5.33] | -8.00 [-20.61, +1.12] | -6.72 [-20.57, +3.71] |

On changes to 97 or more files DevCore led on all four pooled estimates.
The first-hit lead of 123 becomes a deficit of 1.35 points if polkadot-js/api
is omitted. Only six projects and 14 commits qualify. Eight of these commits
come from stripe/stripe-node. Only the interval for answers excludes zero
in this pooled slice.

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AEAF | 97+ | 14 | 2774 | 1.14 | 78.07% | 85.15% | 71.56% | 97.08% |
| AEAF | 97+ | 14 | 2774 | 1.15 | 78.10% | 85.18% | 71.59% | 97.12% |
| AEAF | 97+ | 14 | 2774 | Repowise | 74.45% | 77.29% | 67.16% | 81.98% |
| AE | 97+ | 4 | 652 | 1.14 | 89.87% | 90.18% | 67.64% | 94.17% |
| AE | 97+ | 4 | 652 | 1.15 | 89.99% | 90.34% | 67.94% | 94.33% |
| AE | 97+ | 4 | 652 | Repowise | 75.06% | 74.08% | 63.80% | 77.91% |
| AF | 97+ | 10 | 2122 | 1.14 | 73.35% | 83.60% | 72.76% | 97.97% |
| AF | 97+ | 10 | 2122 | 1.15 | 73.35% | 83.60% | 72.71% | 97.97% |
| AF | 97+ | 10 | 2122 | Repowise | 74.20% | 78.28% | 68.19% | 83.22% |

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| AEAF | +3.65 [-3.17, +18.18] | +7.89 [-1.24, +18.00] | +4.43 [-4.58, +14.96] | +15.14 [+8.65, +20.21] |
| AE | +14.93 [-5.00, +25.63] | +16.26 [-5.00, +25.63] | +4.14 [-3.19, +19.10] | +16.41 [-7.86, +28.14] |
| AF | -0.86 [-6.03, +15.08] | +5.33 [-4.82, +15.08] | +4.52 [-6.48, +16.05] | +14.75 [+1.89, +19.60] |

### What changed against 1.14

A gain is a first answer that became correct. A loss is the reverse.
Both can happen in one commit. Net counts subtract losses from gains.
Intervals here measure the change in first-hit rates in percentage points
against **1.14**. Size-specific draws use only eligible projects and commits.

| Sample | Files | 1.14 | 1.15 | Repowise | Gained | Lost | Net | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AEAF | All | 9359 | 9367 | 9403 | 27 | 19 | +8 | [-0.09, +0.21] |
| AEAF | 2 | 1009 | 1014 | 1187 | 5 | 0 | +5 | [+0.00, +0.77] |
| AEAF | 3–5 | 1041 | 1040 | 1121 | 3 | 4 | -1 | [-0.30, +0.21] |
| AEAF | 2–5 | 2050 | 2054 | 2308 | 8 | 4 | +4 | [-0.13, +0.39] |
| AEAF | 97+ | 1985 | 1986 | 1863 | 3 | 2 | +1 | [-0.25, +0.45] |
| AE | All | 3762 | 3771 | 3812 | 18 | 9 | +9 | [-0.15, +0.43] |
| AE | 2 | 588 | 593 | 573 | 5 | 0 | +5 | [+0.00, +1.43] |
| AE | 3–5 | 561 | 562 | 654 | 3 | 2 | +1 | [-0.31, +0.47] |
| AE | 2–5 | 1149 | 1155 | 1227 | 8 | 2 | +6 | [-0.12, +0.79] |
| AE | 97+ | 441 | 443 | 416 | 3 | 1 | +2 | [-0.38, +1.51] |
| AF | All | 5597 | 5596 | 5591 | 9 | 10 | -1 | [-0.15, +0.10] |
| AF | 2 | 421 | 421 | 614 | 0 | 0 | +0 | [+0.00, +0.00] |
| AF | 3–5 | 480 | 478 | 467 | 0 | 2 | -2 | [-0.61, +0.00] |
| AF | 2–5 | 901 | 899 | 1081 | 0 | 2 | -2 | [-0.33, +0.00] |
| AF | 97+ | 1544 | 1543 | 1447 | 0 | 1 | -1 | [-0.94, +0.00] |

The next table counts projects by their net gain. The last two columns
show the range of net first hits left after removing any single eligible
project. Projects without an eligible commit in that slice are omitted.

| Sample | Files | Projects up | Down | Tied | Min net after omission | Max net after omission |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| AEAF | All | 8 | 6 | 34 | +1 | +13 |
| AEAF | 2–5 | 4 | 4 | 40 | -1 | +5 |
| AEAF | 97+ | 1 | 2 | 3 | -2 | +2 |
| AE | All | 6 | 4 | 14 | +2 | +14 |
| AE | 2–5 | 4 | 2 | 18 | +1 | +7 |
| AE | 97+ | 1 | 1 | 1 | -1 | +3 |
| AF | All | 2 | 2 | 20 | -2 | +1 |
| AF | 2–5 | 0 | 2 | 22 | -2 | -1 |
| AF | 97+ | 0 | 1 | 2 | -1 | +0 |

Across 48 projects, the pooled first-hit gain vs 1.14 stays positive
after omitting any one project. For 2–5 files, four projects gained and
four lost. The first-hit interval spans zero. On 97+ files one project
gained, two lost and three tied.

### Top-three gains against 1.14

These counts track correct lists independently of changes in the first
position. New hits in previously empty lists can also count as first hits.
A change in the first position of a full list cannot add a top-three hit.
The last column reports the change per commit and its paired 95% interval.

| Sample | Files | Gained | Lost | Top three by commit (pp) |
| --- | ---: | ---: | ---: | ---: |
| AEAF | All | 4 | 0 | +0.024 [+0.000, +0.099] |
| AEAF | 2 | 1 | 0 | +0.042 [+0.000, +0.209] |
| AEAF | 3–5 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AEAF | 2–5 | 1 | 0 | +0.026 [+0.000, +0.126] |
| AEAF | 97+ | 1 | 0 | +0.036 [+0.000, +0.215] |
| AE | All | 2 | 0 | +0.002 [+0.000, +0.007] |
| AE | 2 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AE | 3–5 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AE | 2–5 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AE | 97+ | 1 | 0 | +0.126 [+0.000, +0.503] |
| AF | All | 2 | 0 | +0.051 [+0.000, +0.221] |
| AF | 2 | 1 | 0 | +0.090 [+0.000, +0.467] |
| AF | 3–5 | 0 | 0 | +0.000 [+0.000, +0.000] |
| AF | 2–5 | 1 | 0 | +0.057 [+0.000, +0.282] |
| AF | 97+ | 0 | 0 | +0.000 [+0.000, +0.000] |

### How much can the ranking change?

A query is open if the focus and at least one changed companion are
admitted by the normal scanner. The two exclusion columns count mutually
exclusive cases. Their reference hits explain the difference between
the open gap and the full result. Counts alone say nothing about whether
a specific file would be safe to expose. Only aggregate counts go into
the archive. All queries stay in the published comparison.

| Sample | Files | Total | Focus out | All peers out | Ref hits on focus out | Ref hits on peers out | Open | 1.15 first on open | Ref first on open | Open gap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AEAF | All | 17870 | 1489 | 74 | 838 | 9 | 16307 | 9367 | 8556 | 811 |
| AEAF | 2–5 | 5215 | 601 | 70 | 378 | 9 | 4544 | 2054 | 1921 | 133 |
| AEAF | 97+ | 2774 | 79 | 0 | 48 | 0 | 2695 | 1986 | 1815 | 171 |
| AE | All | 8403 | 900 | 40 | 516 | 7 | 7463 | 3771 | 3289 | 482 |
| AE | 2–5 | 2939 | 285 | 37 | 163 | 7 | 2617 | 1155 | 1057 | 98 |
| AE | 97+ | 652 | 36 | 0 | 19 | 0 | 616 | 443 | 397 | 46 |
| AF | All | 9467 | 589 | 34 | 322 | 2 | 8844 | 5596 | 5267 | 329 |
| AF | 2–5 | 2276 | 316 | 33 | 215 | 2 | 1927 | 899 | 864 | 35 |
| AF | 97+ | 2122 | 43 | 0 | 29 | 0 | 2079 | 1543 | 1418 | 125 |

On queries with an eligible focus and at least one eligible target,
DevCore had 811 more first hits than Repowise. Repowise scored 838
first hits when DevCore excluded the focus and nine when it excluded
every target. The difference on all queries was −36. On small edits
the same calculation gives +133 − 378 − 9 = −254. Filtering explains
the difference between these denominators. It does not show how either
ranker would perform under a different policy.

A [separate diagnostic run](https://github.com/beta-tom2/albert-devcore/actions/runs/53218651765)
counted the scanner's first reason for each filtered focus without
printing names or changing eligibility. Of 1,489 such queries, 604
involved tracked build outputs, 433 configuration and 452 other policy
rules. On 2–5 files these counts were 319, 157 and 125 respectively.
This run also compared the final query-local name cache with the frozen
AE and AF results. Per-commit scores and both kinds of hit transitions
were identical on every project.

### Did the old misses recover?

A [three-version follow-up](https://github.com/beta-tom2/albert-devcore/actions/runs/53218377047)
tracked first hits on individual AC and AD queries. It checked the
1.13 and 1.14 results against their archives before counting transitions.
These are the old projects, separate from the independent comparison.

| Files | 1.13 hits | 1.14 hits | 1.15 hits | 1.14 gained | 1.14 lost | Of those losses recovered in 1.15 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 848 | 833 | 835 | 1 | 16 | 0 |
| 3–5 | 1,251 | 1,247 | 1,245 | 13 | 17 | 0 |
| 97+ | 3,115 | 3,212 | 3,210 | 105 | 8 | 0 |

On small edits 1.14 gained 14 and lost 33, a net loss of 19. The
seven gains in 1.15 were all new hits, offset by seven other losses.
The original 33 misses remain. On large edits 1.15 kept a net gain of
95 against 1.13. The full historical comparison is below.

### Sensitivity to one project

Ranges of pooled gaps against Repowise in percentage points when omitting
one project at a time. First, all sizes combined.

| Omit one project | Minimum gap | Omitted | Maximum gap | Omitted |
| --- | ---: | ---: | ---: | ---: |
| Top 3 by commit | -4.122 | stripe/stripe-node | -1.167 | webtorrent/webtorrent |
| Top 3 by query | -0.184 | polkadot-js/api | +2.520 | systemjs/systemjs |
| First by query | -1.150 | polkadot-js/api | +1.323 | systemjs/systemjs |
| Answered | -0.265 | stripe/stripe-node | +3.549 | systemjs/systemjs |

For changes to 2–5 files.

| Omit one project | Minimum gap | Omitted | Maximum gap | Omitted |
| --- | ---: | ---: | ---: | ---: |
| Top 3 by commit | -5.225 | stripe/stripe-node | -1.323 | webtorrent/webtorrent |
| Top 3 by query | -4.716 | stripe/stripe-node | -1.600 | webtorrent/webtorrent |
| First by query | -5.460 | reown-com/appkit | -2.863 | webtorrent/webtorrent |
| Answered | -5.980 | stripe/stripe-node | -2.759 | systemjs/systemjs |

For changes to 97+ files.

| Omit one project | Minimum gap | Omitted | Maximum gap | Omitted |
| --- | ---: | ---: | ---: | ---: |
| Top 3 by commit | +1.005 | rainbow-me/rainbowkit | +12.783 | stripe/stripe-node |
| Top 3 by query | +4.320 | polkadot-js/api | +14.702 | stripe/stripe-node |
| First by query | -1.350 | polkadot-js/api | +10.595 | stripe/stripe-node |
| Answered | +13.810 | stripe/stripe-node | +16.363 | avajs/ava |

## Other sizes and rare files

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AEAF | 2 | 1185 | 2370 | 1.14 | 55.49% | 55.49% | 42.57% | 87.64% |
| AEAF | 2 | 1185 | 2370 | 1.15 | 55.53% | 55.53% | 42.78% | 87.64% |
| AEAF | 2 | 1185 | 2370 | Repowise | 60.97% | 60.97% | 50.08% | 94.09% |
| AEAF | 3–5 | 766 | 2845 | 1.14 | 53.14% | 54.20% | 36.59% | 89.10% |
| AEAF | 3–5 | 766 | 2845 | 1.15 | 53.14% | 54.20% | 36.56% | 89.10% |
| AEAF | 3–5 | 766 | 2845 | Repowise | 55.27% | 56.41% | 39.40% | 92.62% |
| AEAF | 2–5 | 1951 | 5215 | 1.14 | 54.57% | 54.78% | 39.31% | 88.44% |
| AEAF | 2–5 | 1951 | 5215 | 1.15 | 54.59% | 54.80% | 39.39% | 88.44% |
| AEAF | 2–5 | 1951 | 5215 | Repowise | 58.73% | 58.49% | 44.26% | 93.29% |
| AEAF | 6–10 | 308 | 2317 | 1.14 | 60.15% | 60.55% | 40.01% | 88.74% |
| AEAF | 6–10 | 308 | 2317 | 1.15 | 60.18% | 60.60% | 39.92% | 88.74% |
| AEAF | 6–10 | 308 | 2317 | Repowise | 62.63% | 62.62% | 42.81% | 91.67% |
| AEAF | 11–24 | 284 | 4289 | 1.14 | 77.02% | 77.24% | 62.00% | 91.63% |
| AEAF | 11–24 | 284 | 4289 | 1.15 | 77.02% | 77.24% | 61.88% | 91.63% |
| AEAF | 11–24 | 284 | 4289 | Repowise | 77.40% | 77.27% | 62.21% | 91.98% |
| AEAF | 25–96 | 75 | 3275 | 1.14 | 73.09% | 74.72% | 53.07% | 93.31% |
| AEAF | 25–96 | 75 | 3275 | 1.15 | 73.11% | 74.75% | 53.37% | 93.34% |
| AEAF | 25–96 | 75 | 3275 | Repowise | 69.03% | 70.29% | 48.00% | 87.15% |
| AEAF | rare | — | 4497 | 1.14 | — | 67.91% | 47.25% | 99.29% |
| AEAF | rare | — | 4497 | 1.15 | — | 67.96% | 47.25% | 99.31% |
| AEAF | rare | — | 4497 | Repowise | — | 48.21% | 34.02% | 66.73% |

The 2–5 row includes two-file and 3–5 file changes. Rare focuses have
at most two ordinary training edits. This overlapping subset has only
project totals, so a commit-weighted score is unavailable.

## Historical replays

These 240 development histories contributed to the ranking choice.
We ran both references again and checked the scores, held-out commits
and rare subsets against their archives. Across 111,520 queries,
1.15 gained 65 first hits over 1.14, including 11 on pairs, eight
on 3–5 files and 27 on 97+ files. The net gain of 19 on small edits
across this entire archive comes from outside AC and AD. These
development results are descriptive.

[Replay run](https://github.com/beta-tom2/albert-devcore/actions/runs/53218153561) · [ACAD](replay-acad115.jsonl) · [MEGA](replay-mega115.jsonl) · [AABB](replay-aabb115.jsonl) · [XY](replay-xy115.jsonl) · [VW](replay-vw115.jsonl) · [TU](replay-tu115.jsonl) · [RS](replay-rs115.jsonl) · [PQ](replay-pq115.jsonl) · [MASS](replay-mass115.jsonl)

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| ACAD | overall | 2719 | 20802 | 1.14 | 56.86% | 70.62% | 51.52% | 94.47% |
| ACAD | overall | 2719 | 20802 | 1.15 | 56.87% | 70.66% | 51.55% | 94.49% |
| ACAD | overall | 2719 | 20802 | Repowise | 52.79% | 61.16% | 44.06% | 83.91% |
| MEGA | overall | 727 | 11387 | 1.14 | 57.31% | 80.18% | 64.06% | 96.15% |
| MEGA | overall | 727 | 11387 | 1.15 | 57.33% | 80.28% | 64.16% | 96.21% |
| MEGA | overall | 727 | 11387 | Repowise | 48.86% | 54.26% | 42.47% | 69.61% |
| AABB | overall | 2535 | 17981 | 1.14 | 56.98% | 65.99% | 48.55% | 88.88% |
| AABB | overall | 2535 | 17981 | 1.15 | 57.02% | 66.02% | 48.67% | 88.93% |
| AABB | overall | 2535 | 17981 | Repowise | 55.10% | 65.15% | 48.66% | 86.24% |
| XY | overall | 1245 | 9122 | 1.14 | 61.66% | 71.93% | 56.54% | 92.62% |
| XY | overall | 1245 | 9122 | 1.15 | 61.67% | 72.00% | 56.61% | 92.67% |
| XY | overall | 1245 | 9122 | Repowise | 57.99% | 61.00% | 44.57% | 82.66% |
| VW | overall | 1766 | 12624 | 1.14 | 58.98% | 70.42% | 55.18% | 90.13% |
| VW | overall | 1766 | 12624 | 1.15 | 59.02% | 70.48% | 55.21% | 90.16% |
| VW | overall | 1766 | 12624 | Repowise | 61.84% | 68.78% | 53.20% | 87.75% |
| TU | overall | 1286 | 9431 | 1.14 | 59.72% | 73.13% | 57.51% | 93.25% |
| TU | overall | 1286 | 9431 | 1.15 | 59.73% | 73.14% | 57.49% | 93.26% |
| TU | overall | 1286 | 9431 | Repowise | 58.39% | 67.67% | 51.24% | 88.65% |
| RS | overall | 985 | 9691 | 1.14 | 57.42% | 73.88% | 56.34% | 93.53% |
| RS | overall | 985 | 9691 | 1.15 | 57.42% | 73.90% | 56.44% | 93.56% |
| RS | overall | 985 | 9691 | Repowise | 57.65% | 60.06% | 45.36% | 77.27% |
| PQ | overall | 1310 | 9443 | 1.14 | 59.20% | 68.52% | 50.02% | 91.54% |
| PQ | overall | 1310 | 9443 | 1.15 | 59.24% | 68.55% | 50.09% | 91.60% |
| PQ | overall | 1310 | 9443 | Repowise | 59.61% | 65.35% | 47.46% | 87.28% |
| MASS | overall | 781 | 11039 | 1.14 | 53.98% | 72.71% | 54.23% | 92.13% |
| MASS | overall | 781 | 11039 | 1.15 | 53.98% | 72.75% | 54.23% | 92.16% |
| MASS | overall | 781 | 11039 | Repowise | 50.70% | 57.41% | 42.55% | 73.84% |

| Sample | Files | 1.14 | 1.15 | Repowise | Gained | Lost | Net | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| ACAD | All | 10717 | 10724 | 9165 | 28 | 21 | +7 | — |
| ACAD | 2 | 833 | 835 | 785 | 4 | 2 | +2 | — |
| ACAD | 3–5 | 1247 | 1245 | 1122 | 3 | 5 | -2 | — |
| ACAD | 2–5 | 2080 | 2080 | 1907 | 7 | 7 | +0 | — |
| ACAD | 97+ | 3212 | 3210 | 2600 | 1 | 3 | -2 | — |
| MEGA | All | 7294 | 7306 | 4836 | 14 | 2 | +12 | — |
| MEGA | 2 | 163 | 163 | 139 | 0 | 0 | +0 | — |
| MEGA | 3–5 | 382 | 383 | 325 | 1 | 0 | +1 | — |
| MEGA | 2–5 | 545 | 546 | 464 | 1 | 0 | +1 | — |
| MEGA | 97+ | 5059 | 5069 | 2977 | 10 | 0 | +10 | — |
| AABB | All | 8730 | 8751 | 8750 | 35 | 14 | +21 | — |
| AABB | 2 | 766 | 769 | 740 | 3 | 0 | +3 | — |
| AABB | 3–5 | 1201 | 1205 | 1190 | 7 | 3 | +4 | — |
| AABB | 2–5 | 1967 | 1974 | 1930 | 10 | 3 | +7 | — |
| AABB | 97+ | 1835 | 1840 | 2098 | 6 | 1 | +5 | — |
| XY | All | 5158 | 5164 | 4066 | 7 | 1 | +6 | — |
| XY | 2 | 524 | 524 | 454 | 0 | 0 | +0 | — |
| XY | 3–5 | 576 | 577 | 539 | 1 | 0 | +1 | — |
| XY | 2–5 | 1100 | 1101 | 993 | 1 | 0 | +1 | — |
| XY | 97+ | 2155 | 2159 | 1316 | 4 | 0 | +4 | — |
| VW | All | 6966 | 6970 | 6716 | 20 | 16 | +4 | — |
| VW | 2 | 535 | 538 | 593 | 3 | 0 | +3 | — |
| VW | 3–5 | 918 | 920 | 914 | 5 | 3 | +2 | — |
| VW | 2–5 | 1453 | 1458 | 1507 | 8 | 3 | +5 | — |
| VW | 97+ | 1949 | 1952 | 1653 | 4 | 1 | +3 | — |
| TU | All | 5424 | 5422 | 4832 | 4 | 6 | -2 | — |
| TU | 2 | 406 | 406 | 411 | 0 | 0 | +0 | — |
| TU | 3–5 | 666 | 667 | 629 | 1 | 0 | +1 | — |
| TU | 2–5 | 1072 | 1073 | 1040 | 1 | 0 | +1 | — |
| TU | 97+ | 1253 | 1253 | 990 | 0 | 0 | +0 | — |
| RS | All | 5460 | 5470 | 4396 | 14 | 4 | +10 | — |
| RS | 2 | 266 | 267 | 279 | 1 | 0 | +1 | — |
| RS | 3–5 | 523 | 523 | 515 | 0 | 0 | +0 | — |
| RS | 2–5 | 789 | 790 | 794 | 1 | 0 | +1 | — |
| RS | 97+ | 2952 | 2956 | 1977 | 7 | 3 | +4 | — |
| PQ | All | 4723 | 4730 | 4482 | 10 | 3 | +7 | — |
| PQ | 2 | 449 | 451 | 409 | 2 | 0 | +2 | — |
| PQ | 3–5 | 631 | 632 | 623 | 2 | 1 | +1 | — |
| PQ | 2–5 | 1080 | 1083 | 1032 | 4 | 1 | +3 | — |
| PQ | 97+ | 840 | 841 | 671 | 1 | 0 | +1 | — |
| MASS | All | 5987 | 5987 | 4697 | 4 | 4 | +0 | — |
| MASS | 2 | 234 | 234 | 223 | 0 | 0 | +0 | — |
| MASS | 3–5 | 370 | 370 | 347 | 0 | 0 | +0 | — |
| MASS | 2–5 | 604 | 604 | 570 | 0 | 0 | +0 | — |
| MASS | 97+ | 4313 | 4315 | 3130 | 2 | 0 | +2 | — |

| Sample | Queries | Top three gained | Lost | Net answers |
| --- | ---: | ---: | ---: | ---: |
| ACAD | 20802 | 7 | 0 | 5 |
| MEGA | 11387 | 12 | 0 | 6 |
| AABB | 17981 | 6 | 0 | 8 |
| XY | 9122 | 7 | 0 | 4 |
| VW | 12624 | 7 | 0 | 4 |
| TU | 9431 | 1 | 0 | 1 |
| RS | 9691 | 2 | 0 | 3 |
| PQ | 9443 | 3 | 0 | 6 |
| MASS | 11039 | 4 | 0 | 3 |
| Total | 111520 | 49 | 0 | 40 |

## Reproduction

Run from the root of the tagged source tree with Python 3.12. The
following audit uses only the archived public counts and revisions.

```sh
python3 -B tests/switches115_test.py
python3 -B tests/review115_test.py
python3 -B bench/compare/review115.py
python3 -B bench/compare/review115.py --sample AE
python3 -B bench/compare/review115.py --sample AF
python3 -B bench/compare/review115.py --sample AEAF --json
python3 -B bench/compare/review115.py --sample ACAD --summary
python3 -B bench/compare/review115.py --sample AABB --by-size
```

For collection in a disposable Linux environment use Git, Node 22,
Python 3.12 and `repowise==0.66.0`. Run
`python3 -B bench/compare/cohort.py --review115 0` and repeat through
index 47. For older windows use `--replay115 ACAD`, `MEGA`, `AABB`, `XY`,
`VW`, `TU`, `RS`, `PQ` or `MASS` followed by the index (0–47 for ACAD and
AABB, 0–11 for MASS and MEGA, 0–23 otherwise).
Keep all measured rows and validate with the offline programs above.
