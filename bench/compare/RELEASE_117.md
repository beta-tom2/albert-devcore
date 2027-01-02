# DevCore 1.17 · Recent co-edits and small changes

**DevCore led Repowise 0.66.0 on all four pooled estimates. Only AJ
passed the independent stability test.** On changes to 2–5 files, the
first suggestion found a correct companion 2,053 times in 5,771 queries.
Version 1.16 had 2,038 hits and Repowise had 1,977. Splitting the changes
by size reveals a 112-hit deficit on pairs and a 188-hit lead on 3–5 files.

[Protocol](PROTOCOL_117.md) · [Frozen ranking](https://github.com/beta-tom2/albert-devcore/commit/c2afc1d227619250758c2684ad2224e3e7f3ee03) · [Projects](review-git117.json) · [Collection](https://github.com/beta-tom2/albert-devcore/actions/runs/53227490491) · [AI](group-ai-results.jsonl) · [AJ](group-aj-results.jsonl) · [How to read the output](../../docs/HISTORY.md)

## Two independent groups

Each group contains 12 single projects and 12 monorepos, classified
from the training tree. No reserve was used. We withheld 200 first-parent
steps per repository. Each tool saw a separate copy of the training prefix.
We queried every modified file in each qualifying non-merge commit with
at least two modified paths in the fixed JS/TS inventory. A hit means
finding another file in that same change. The primary metric averages
each commit's top-three hit rate equally. The other rates give every
query the same weight. Filtered requests and missing answers count as
misses. This measures default Git suggestions against GitIndexer only.

| Sample | Version | Commits | Queries | Top 3 / commit | Top 3 / query | First | Answered |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| AIAJ | 1.16 | 2742 | 18791 | 53.73% | 69.43% | 50.86% | 93.57% |
| AIAJ | 1.17 | 2742 | 18791 | 54.11% | 69.57% | 51.00% | 93.57% |
| AIAJ | Repowise | 2742 | 18791 | 52.60% | 63.63% | 45.59% | 87.60% |
| AI | 1.16 | 1298 | 10573 | 50.05% | 69.22% | 50.70% | 91.41% |
| AI | 1.17 | 1298 | 10573 | 50.68% | 69.34% | 50.68% | 91.41% |
| AI | Repowise | 1298 | 10573 | 53.63% | 64.44% | 46.36% | 86.82% |
| AJ | 1.16 | 1444 | 8218 | 57.04% | 69.70% | 51.08% | 96.35% |
| AJ | 1.17 | 1444 | 8218 | 57.20% | 69.87% | 51.42% | 96.35% |
| AJ | Repowise | 1444 | 8218 | 51.67% | 62.58% | 44.59% | 88.59% |

Differences in percentage points below are DevCore 1.17 minus Repowise,
with paired 95% intervals. We resampled projects and then their commits
10,000 times with seed 130. Parity requires all four lower bounds to
reach −2 in each group. Stable superiority requires all eight above zero
and positive differences after each single-project omission in both groups.
Each group must include 24 projects and at least 300 commits.

| Sample | Top 3 / commit | Top 3 / query | First | Answered |
| --- | ---: | ---: | ---: | ---: |
| AI | -2.95 [-18.06, +7.84] | +4.90 [-3.72, +11.90] | +4.31 [-3.54, +10.41] | +4.59 [-4.62, +13.43] |
| AJ | +5.53 [+2.79, +8.36] | +7.29 [+4.62, +9.71] | +6.84 [+3.62, +9.84] | +7.76 [+4.71, +10.87] |
| AIAJ | +1.51 [-6.13, +6.86] | +5.94 [+1.38, +10.11] | +5.42 [+1.22, +9.11] | +5.98 [+0.76, +11.16] |

Smallest difference after leaving out one project at a time, in percentage points.

| Sample | Top 3 / commit | Top 3 / query | First | Answered |
| --- | ---: | ---: | ---: | ---: |
| AI | -5.68 | +1.34 | +1.44 | +0.80 |
| AJ | +4.89 | +6.88 | +6.28 | +7.27 |
| AIAJ | +0.60 | +4.24 | +4.07 | +4.19 |

All four pooled estimates stayed positive under every omission. AI
missed parity, with a 2.95-point deficit on the primary metric and
zero inside all four intervals. AJ passed every test. Pooling does
not change that decision.

## Why small changes in single projects still matter

In 24 single projects, the first hit count rose by eight overall.
On 2–5 files it rose by four, from 910 to 914. Top-three hits on these
small edits rose by 22, from 1,418 to 1,440. Of 2,763 queries with
an eligible focus and at least one eligible peer, 1,320 got an answer
without a top-three hit and three got no answer. This leaves ample room
to improve ranking within the existing filters.

| Sample | Version | Commits | Queries | Top 3 / commit | Top 3 / query | First | Answered |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| single · AIAJ | 1.16 | 1456 | 11079 | 50.09% | 69.46% | 49.00% | 93.74% |
| single · AIAJ | 1.17 | 1456 | 11079 | 50.67% | 69.60% | 49.07% | 93.74% |
| single · AIAJ | Repowise | 1456 | 11079 | 53.32% | 64.55% | 45.36% | 88.81% |
| mono · AIAJ | 1.16 | 1286 | 7712 | 57.85% | 69.40% | 53.54% | 93.32% |
| mono · AIAJ | 1.17 | 1286 | 7712 | 58.01% | 69.53% | 53.77% | 93.32% |
| mono · AIAJ | Repowise | 1286 | 7712 | 51.78% | 62.31% | 45.92% | 85.85% |
| single · 2–5 | 1.16 | 1089 | 3035 | 44.47% | 46.72% | 29.98% | 91.50% |
| single · 2–5 | 1.17 | 1089 | 3035 | 45.20% | 47.45% | 30.12% | 91.50% |
| single · 2–5 | Repowise | 1089 | 3035 | 49.84% | 49.19% | 33.48% | 89.52% |
| mono · 2–5 | 1.16 | 977 | 2736 | 54.01% | 56.83% | 41.23% | 93.86% |
| mono · 2–5 | 1.17 | 977 | 2736 | 54.17% | 56.98% | 41.63% | 93.86% |
| mono · 2–5 | Repowise | 977 | 2736 | 48.47% | 50.84% | 35.12% | 86.92% |

In single projects on 2–5 files, DevCore had 93 more first hits than
Repowise on the open queries. Repowise had 192 first hits when the
focus was excluded and three when every correct peer was excluded.
The full difference was 93 − 195 = −102. In AI, one project,
`bigcommerce/checkout-js`, accounted for 176 of those 195 hits.
We kept it in all primary results.

The following checks use only changes to 2–5 files. The two ranges
compare 1.17 with 1.16 after omitting one eligible project of that
type at a time. Open and excluded counts refer to first hits against
Repowise. The full gap is the open gap less excluded Repowise hits.

| Group | Layout | Queries | Open | Open gap | Excluded hits | First vs 1.16 | First after omission | Top 3 / commit after omission (pp) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AI | single | 1653 | 1445 | +69 | 181 | -3 | -8 to -1 | +0.709 to +1.561 |
| AI | mono | 934 | 797 | +56 | 41 | +2 | +1 to +3 | -0.313 to +0.203 |
| AJ | single | 1382 | 1318 | +24 | 14 | +7 | +4 to +8 | +0.056 to +0.143 |
| AJ | mono | 1802 | 1737 | +182 | 19 | +9 | +3 to +12 | +0.114 to +0.294 |
| AIAJ | single | 3035 | 2763 | +93 | 195 | +4 | -1 to +6 | +0.433 to +0.847 |
| AIAJ | mono | 2736 | 2534 | +238 | 60 | +11 | +5 to +14 | +0.063 to +0.218 |

Removing `lovell/sharp` turned the four additional first hits in single
projects into a loss of one. Removing `transloadit/uppy` left the smallest
gain in the primary metric, +0.433 points. The direction of that gain
survived every omission.

### Coverage under unchanged exclusions

In AI, DevCore answered 9,665 of 10,573 requests. With the starting file
filtered on 887 queries, even answering every admitted request could raise
that count only to 9,686. An additional diagnostic applies the identical
paired bootstrap to this best case. Its coverage gap against Repowise
has a 95% interval of **−4.30 to +13.58 points**. Every possible ranking
under this fixed inventory answers at most this many requests on every
resampled draw. Changing the order alone therefore cannot pass the AI
coverage criterion. This calculation is an upper bound only. No imputed
answers enter any reported score or release decision.

## Change sizes and infrequently edited files

A rare focus file has zero to two edits within the ordinary 96-path cap.
Only query counts are available for this slice. The 97+ slice includes
19 commits. Interpret the large-edit results accordingly.

| Sample | Version | Commits | Queries | Top 3 / commit | Top 3 / query | First | Answered |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2–5 | 1.16 | 2066 | 5771 | 48.98% | 51.52% | 35.31% | 92.62% |
| 2–5 | 1.17 | 2066 | 5771 | 49.44% | 51.97% | 35.57% | 92.62% |
| 2–5 | Repowise | 2066 | 5771 | 49.19% | 49.97% | 34.26% | 88.29% |
| 2 | 1.16 | 1107 | 2214 | 43.41% | 43.41% | 29.31% | 88.12% |
| 2 | 1.17 | 1107 | 2214 | 43.90% | 43.90% | 29.54% | 88.12% |
| 2 | Repowise | 1107 | 2214 | 47.88% | 47.88% | 34.60% | 88.26% |
| 3–5 | 1.16 | 959 | 3557 | 55.41% | 56.56% | 39.05% | 95.42% |
| 3–5 | 1.17 | 959 | 3557 | 55.84% | 56.99% | 39.33% | 95.42% |
| 3–5 | Repowise | 959 | 3557 | 50.71% | 51.28% | 34.05% | 88.30% |
| 6–10 | 1.16 | 394 | 2908 | 63.94% | 64.61% | 44.33% | 94.67% |
| 6–10 | 1.17 | 394 | 2908 | 64.13% | 64.86% | 44.43% | 94.67% |
| 6–10 | Repowise | 394 | 2908 | 57.65% | 58.12% | 38.03% | 86.24% |
| 11–24 | 1.16 | 193 | 2943 | 71.28% | 72.65% | 52.57% | 91.06% |
| 11–24 | 1.17 | 193 | 2943 | 71.39% | 72.78% | 52.94% | 91.06% |
| 11–24 | Repowise | 193 | 2943 | 69.53% | 69.28% | 48.52% | 88.38% |
| 25–96 | 1.16 | 70 | 2944 | 79.62% | 80.67% | 57.00% | 95.24% |
| 25–96 | 1.17 | 70 | 2944 | 79.37% | 80.30% | 56.93% | 95.24% |
| 25–96 | Repowise | 70 | 2944 | 71.56% | 72.76% | 51.77% | 89.78% |
| 97+ | 1.16 | 19 | 4225 | 85.40% | 87.15% | 71.15% | 94.70% |
| 97+ | 1.17 | 19 | 4225 | 85.40% | 87.15% | 71.12% | 94.70% |
| 97+ | Repowise | 19 | 4225 | 76.33% | 75.76% | 59.91% | 85.51% |
| Rare | 1.16 | — | 5118 | — | 72.35% | 54.96% | 99.49% |
| Rare | 1.17 | — | 5118 | — | 72.35% | 55.10% | 99.49% |
| Rare | Repowise | — | 5118 | — | 41.07% | 29.89% | 58.21% |

Differences against Repowise and paired 95% intervals, in percentage points.

| Sample | Top 3 / commit | Top 3 / query | First | Answered |
| --- | ---: | ---: | ---: | ---: |
| AI · 2–5 | -5.83 [-24.06, +7.84] | -2.13 [-17.51, +9.09] | -3.75 [-18.41, +6.79] | -0.15 [-17.60, +13.97] |
| AJ · 2–5 | +5.31 [+2.18, +8.76] | +5.34 [+2.30, +8.59] | +5.43 [+1.86, +9.03] | +7.98 [+4.33, +12.13] |
| AIAJ · 2–5 | +0.25 [-9.38, +7.04] | +1.99 [-5.52, +7.59] | +1.32 [-6.11, +6.62] | +4.33 [-4.15, +11.24] |
| 2 | -3.97 [-19.17, +7.07] | -3.97 [-19.17, +7.07] | -5.06 [-20.08, +5.66] | -0.14 [-16.59, +11.98] |
| 3–5 | +5.13 [+1.11, +8.82] | +5.71 [+1.79, +9.42] | +5.29 [+1.51, +8.65] | +7.11 [+2.27, +12.57] |
| 97+ | +9.06 [+3.89, +17.49] | +11.38 [+4.88, +19.32] | +11.22 [+5.55, +17.91] | +9.18 [+1.04, +20.13] |

## What changed from 1.16

The original leader stays and the number of suggestions is unchanged.
The new order can gain or lose hits. The table counts both directions
at the individual query level. Changes in rates include paired 95%
intervals in percentage points.

| Group | Files | First gained | Lost | Top 3 gained | Lost | First / query | Top 3 / commit |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| AI | All | 53 | 55 | 51 | 39 | -0.02 [-0.46, +0.42] | +0.63 [-0.06, +1.49] |
| AI | 2 | 4 | 5 | 11 | 1 | -0.10 [-1.17, +0.71] | +0.95 [-0.09, +2.88] |
| AI | 3–5 | 9 | 9 | 14 | 5 | +0.00 [-0.92, +1.02] | +0.62 [-0.43, +2.07] |
| AI | 2–5 | 13 | 14 | 25 | 6 | -0.04 [-0.71, +0.64] | +0.80 [-0.07, +2.03] |
| AI | 97+ | 4 | 8 | 4 | 7 | -0.13 [-0.34, +0.11] | -0.11 [-0.32, +0.13] |
| AJ | All | 52 | 24 | 31 | 17 | +0.34 [+0.03, +0.74] | +0.16 [-0.12, +0.49] |
| AJ | 2 | 8 | 2 | 3 | 2 | +0.52 [-0.06, +1.31] | +0.09 [-0.38, +0.62] |
| AJ | 3–5 | 17 | 7 | 11 | 5 | +0.49 [-0.35, +1.43] | +0.28 [-0.25, +0.79] |
| AJ | 2–5 | 25 | 9 | 14 | 7 | +0.50 [-0.04, +1.11] | +0.18 [-0.16, +0.57] |
| AJ | 97+ | 5 | 2 | 4 | 1 | +0.25 [+0.00, +0.64] | +0.30 [-0.23, +0.81] |
| AIAJ | All | 105 | 79 | 82 | 56 | +0.14 [-0.15, +0.44] | +0.38 [+0.01, +0.85] |
| AIAJ | 2 | 12 | 7 | 14 | 3 | +0.23 [-0.35, +0.79] | +0.50 [-0.08, +1.38] |
| AIAJ | 3–5 | 26 | 16 | 25 | 10 | +0.28 [-0.34, +0.97] | +0.43 [-0.12, +1.09] |
| AIAJ | 2–5 | 38 | 23 | 39 | 13 | +0.26 [-0.16, +0.71] | +0.46 [+0.01, +1.07] |
| AIAJ | 97+ | 9 | 10 | 8 | 8 | -0.02 [-0.21, +0.26] | -0.01 [-0.22, +0.33] |

## Recoveries on the same earlier queries

On AG and AH, 29 first hits from 1.15 were lost in 1.16 on 2–5 files.
Version 1.17 recovered 13 of 13 on pairs and 13 of 16 on 3–5 files.
Those 26 recoveries are included in 116 gains against 1.16. There were
also 37 losses, giving 79 net additional hits on this replay. The
[trace](trace-agah117.jsonl) records only project totals by change size
and three first-hit bits in version order. For example, `101` means
correct in 1.15, missed in 1.16 and correct in 1.17. The audit checks
both adjacent transitions for every project and size.

[Trace run](https://github.com/beta-tom2/albert-devcore/actions/runs/53227498048) · [Trace code](https://github.com/beta-tom2/albert-devcore/blob/d8ffcb46642f641369992daa5e57da93a06edb18/trace117.py) · [Replay run](https://github.com/beta-tom2/albert-devcore/actions/runs/53227504191)

## Historical checks

These 336 windows informed development. They cannot establish
independent superiority. The collector reran both reference engines.
The offline check compares their scores and eligibility with the
archive. MEGA and MASS were selected for large changes.

| Replay | Projects | Queries | Top 3 / commit | Top 3 / query | First | Answered | First vs 1.16 | First on 2–5 vs 1.16 | Top 3 hits vs 1.16 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [AGAH](replay-agah117.jsonl) | 48 | 16883 | 58.83% | 70.94% | 51.33% | 94.89% | +129 | +79 | 34 |
| [AEAF](replay-aeaf117.jsonl) | 48 | 17870 | 58.54% | 69.43% | 52.51% | 91.49% | -2 | +9 | 19 |
| [ACAD](replay-acad117.jsonl) | 48 | 20802 | 57.65% | 70.88% | 51.92% | 94.53% | +37 | +2 | 41 |
| [MEGA](replay-mega117.jsonl) | 12 | 11387 | 57.50% | 80.38% | 64.42% | 96.23% | -4 | +3 | 10 |
| [AABB](replay-aabb117.jsonl) | 48 | 17981 | 57.39% | 66.15% | 49.10% | 88.93% | +72 | +30 | 22 |
| [XY](replay-xy117.jsonl) | 24 | 9122 | 61.82% | 72.39% | 56.67% | 92.95% | -20 | +1 | 12 |
| [VW](replay-vw117.jsonl) | 24 | 12624 | 59.50% | 70.80% | 55.40% | 90.19% | +26 | +14 | 37 |
| [TU](replay-tu117.jsonl) | 24 | 9431 | 60.02% | 73.25% | 57.87% | 93.29% | +21 | +6 | 8 |
| [RS](replay-rs117.jsonl) | 24 | 9691 | 57.60% | 74.45% | 56.79% | 93.67% | +22 | +11 | 4 |
| [PQ](replay-pq117.jsonl) | 24 | 9443 | 59.46% | 68.91% | 50.61% | 91.79% | +4 | +0 | 14 |
| [MASS](replay-mass117.jsonl) | 12 | 11039 | 54.15% | 72.84% | 54.27% | 92.16% | -5 | +1 | 7 |

## Reproduce the checks

Use Python 3.12 from the tagged source tree. These commands work offline.

```sh
python3 -B tests/review117_test.py
python3 -B bench/compare/review117.py
python3 -B bench/compare/review117.py --decision
python3 -B bench/compare/review117.py --ceiling
python3 -B bench/compare/review117.py --sample AI
python3 -B bench/compare/review117.py --sample AJ
python3 -B bench/compare/review117.py --sample AIAJ --json
python3 -B bench/compare/review117.py --sample AIAJ --group single --summary
python3 -B bench/compare/review117.py --sample AGAH --by-size
```

Collection uses a disposable Linux environment, Git, Node 22, Python
3.12 and `repowise==0.66.0`. Run `python3 -B bench/compare/cohort.py
--review117 0` for indices 0–47. Substitute `--replay117 AGAH 0` for
replays. Use the project counts in the table for each zero-based range.
The three-version trace runs separately in disposable source copies.
No project code needs to execute.
