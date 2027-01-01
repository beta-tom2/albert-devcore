# DevCore 1.10 · Git suggestions and tracked outputs

On 24 new JS/TS projects the default gained **71 first hits** over 1.9
and led Repowise 0.66.0 by **12 out of 9,443**. Giving each commit equal
weight, Repowise led by 1.20 percentage points on the primary measure.
The default passed the parity check on P and failed it on Q. The evidence
does not establish parity or superiority across projects.

## What changed

The [history command](../../docs/HISTORY.md) favors a matching extension
for files previously edited together and gives extra weight to recent
shared mass changes. It fills open slots with active siblings from the
same folder when there is separate evidence. We checked every query for
lost 1.9 suggestions under the default policy. All stayed in the top three.
The number of correct top-three answers increased from 6,332 to 6,351.

The **outputs** rows use a separate `history --tracked-outputs` invocation
for trusted public repositories. It can expose additional names of tracked
JS/TS files under dist, build and bin. It reads Git metadata only. Ignore
rules, explicit exclusions and sensitive-name checks remain active.
The switch cannot be combined with `--public-names` or `--follow-edits`.
Outputs remain excluded from normal history, reading plans, VS Code and MCP.
Names can disclose information and the checks are conservative heuristics.
Use the default on private projects.

## New projects

[Protocol](PROTOCOL_110.md) · [Manifest](review-git110.json) · [Frozen candidate](https://github.com/beta-tom2/albert-devcore/commit/a3818c2b601f8e48a8c63c2a0abe1cc9f211771b) · [Measurement](https://github.com/beta-tom2/albert-devcore/actions/runs/53153185050) · [P data](group-p-results.jsonl) · [Q data](group-q-results.jsonl)

All 24 original windows completed without substitutions. Each group has
six single projects and six monorepos. We froze training at the start
of each 200-step window. Each eligible file in a qualifying commit is a
query. A hit means another eligible file from that commit appeared in
the requested position or positions. Filtered and unanswered queries
count as misses. Answered measures whether any suggestion was returned.
The commit metric averages the top-three hit rate of each commit. The
other metrics weight individual queries equally. The reference is the
GitIndexer from the same Repowise release used in the 1.9 study.

| Sample | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| PQ | 1310 | 9443 | 1.9 | 58.39% | 67.05% | 46.84% | 89.24% |
| PQ | 1310 | 9443 | 1.10 | 58.41% | 67.26% | 47.59% | 89.79% |
| PQ | 1310 | 9443 | 1.10 outputs | 64.36% | 72.11% | 52.14% | 94.57% |
| PQ | 1310 | 9443 | Repowise | 59.61% | 65.35% | 47.46% | 87.28% |
| P | 743 | 5150 | 1.9 | 65.31% | 67.67% | 43.86% | 92.99% |
| P | 743 | 5150 | 1.10 | 65.33% | 67.84% | 44.83% | 93.84% |
| P | 743 | 5150 | 1.10 outputs | 65.27% | 67.83% | 44.83% | 93.84% |
| P | 743 | 5150 | Repowise | 61.03% | 62.17% | 41.79% | 87.61% |
| Q | 567 | 4293 | 1.9 | 49.32% | 66.32% | 50.41% | 84.74% |
| Q | 567 | 4293 | 1.10 | 49.33% | 66.55% | 50.90% | 84.93% |
| Q | 567 | 4293 | 1.10 outputs | 63.17% | 77.24% | 60.91% | 95.43% |
| Q | 567 | 4293 | Repowise | 57.75% | 69.16% | 54.27% | 86.89% |

The default leads on all four point estimates in P and trails on all
four in Q. Outputs leads on all four in each group. It can also displace
a useful answer. In P the top-three hit count fell from 3,494 to 3,493
with that flag.

### Where the extra hits came from

Of 430 extra first hits with outputs over the default, 382 came from
cure53/DOMPurify, 46 from nodejs/readable-stream and two from
facebook/jscodeshift. The default filtered 373 of 498 starting paths
counted with repetitions on DOMPurify. As a sensitivity check, removing
that project leaves 8,945 queries. Outputs then reaches 4,441 first hits
(49.65%), the default 4,393 (49.11%) and Repowise 3,995 (44.66%).
The comparison above retains all projects.

### Paired differences in percentage points

Each cell gives a difference and its marginal 95% interval from 10,000
paired resamples of projects and then commits (seed 130). Positive values
favor the engine on the left. Intervals are unadjusted for multiple tests.

| Sample | Comparison | Top 3 by commit | Top 3 by query | First | Answered |
| --- | --- | ---: | ---: | ---: | ---: |
| P | 1.10 vs Repowise | +4.31 [+1.42, +8.27] | +5.67 [+2.59, +9.53] | +3.05 [-1.21, +7.80] | +6.23 [+2.02, +9.55] |
| P | 1.10 outputs vs Repowise | +4.24 [+1.31, +8.21] | +5.65 [+2.56, +9.51] | +3.05 [-1.21, +7.80] | +6.23 [+2.02, +9.55] |
| P | 1.10 vs 1.9 | — | — | +0.97 [-0.26, +1.81] | — |
| Q | 1.10 vs Repowise | -8.42 [-30.78, +8.88] | -2.61 [-27.44, +11.81] | -3.38 [-28.82, +10.68] | -1.96 [-26.72, +14.77] |
| Q | 1.10 outputs vs Repowise | +5.42 [+1.07, +11.09] | +8.08 [+1.91, +16.18] | +6.64 [+1.23, +13.94] | +8.55 [-0.05, +19.44] |
| Q | 1.10 vs 1.9 | — | — | +0.49 [-0.57, +1.46] | — |
| PQ | 1.10 vs Repowise | -1.20 [-12.89, +6.57] | +1.91 [-9.65, +8.91] | +0.13 [-11.24, +7.59] | +2.51 [-9.31, +10.20] |
| PQ | 1.10 outputs vs Repowise | +4.75 [+2.22, +8.00] | +6.76 [+3.30, +11.54] | +4.68 [+0.87, +9.60] | +7.29 [+2.55, +13.18] |
| PQ | 1.10 vs 1.9 | — | — | +0.75 [-0.11, +1.42] | — |

Each group cleared 300 commits and 12 projects. We required all four
default lower bounds to reach −2 points for parity and exceed zero for
superiority in **both** groups. Pooled results and optional profiles do
not determine that decision. Even for outputs, the P first-hit and Q
answer-rate intervals include zero. The observed first-hit gain over
1.9 also has an interval spanning zero.

## Small, large and rarely edited files

Small changes have 2–5 eligible paths. Large changes have at least 97.
Rare files had at most two ordinary training edits and passed the default
focus filter. That slice overlaps the size groups.

| Sample | Subset | Queries | First 1.9 | First 1.10 | First with outputs | First Repowise | Default change vs 1.9 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| PQ | All | 9443 | 4423 | 4494 | 4924 | 4482 | +71 |
| PQ | Small | 2576 | 1075 | 1070 | 1135 | 1032 | -5 |
| PQ | Large | 1278 | 705 | 736 | 736 | 671 | +31 |
| PQ | Rare | 2680 | 1215 | 1241 | 1242 | 800 | +26 |
| P | All | 5150 | 2259 | 2309 | 2309 | 2152 | +50 |
| P | Small | 1488 | 705 | 706 | 706 | 632 | +1 |
| P | Large | 590 | 160 | 180 | 180 | 228 | +20 |
| P | Rare | 1649 | 693 | 717 | 717 | 523 | +24 |
| Q | All | 4293 | 2164 | 2185 | 2615 | 2330 | +21 |
| Q | Small | 1088 | 370 | 364 | 429 | 400 | -6 |
| Q | Large | 688 | 545 | 556 | 556 | 443 | +11 |
| Q | Rare | 1031 | 522 | 524 | 525 | 277 | +2 |

Only ten new commits met the large-change cutoff. Their top-three hits
rose from 1,029 to 1,036, against 933 for Repowise. Their first-hit gain
coexists with a five-hit loss on small changes. On large changes in P,
Repowise still scored 228 first hits against 180.

## Earlier windows, reported separately

[Replay run](https://github.com/beta-tom2/albert-devcore/actions/runs/53153190256) · [N/O with Puppeteer](replay-no110.jsonl) · [Enriched mass sample](replay-mass110.jsonl)

The replay checks 1.9 scores, diagnostics, rare counts and query counts
in commit order before reusing archived reference scores. NO includes
the previously recovered Puppeteer window. MASS covers 12 projects used
during development. These are regression checks on known histories.

| Sample | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| NO | 1423 | 8438 | 1.9 | 59.01% | 61.77% | 44.13% | 82.56% |
| NO | 1423 | 8438 | 1.10 | 59.03% | 61.86% | 44.28% | 82.72% |
| NO | 1423 | 8438 | 1.10 outputs | 65.55% | 70.75% | 52.97% | 91.32% |
| NO | 1423 | 8438 | Repowise | 61.99% | 68.05% | 52.70% | 89.61% |
| MASS | 781 | 11039 | 1.9 | 53.26% | 67.47% | 48.45% | 87.77% |
| MASS | 781 | 11039 | 1.10 | 53.48% | 70.83% | 52.78% | 91.04% |
| MASS | 781 | 11039 | 1.10 outputs | 53.49% | 70.97% | 52.90% | 91.18% |
| MASS | 781 | 11039 | Repowise | 50.70% | 57.41% | 42.55% | 73.84% |

| Sample | Subset | Queries | First 1.9 | First 1.10 | First with outputs | First Repowise | Default change vs 1.9 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| NO | All | 8438 | 3724 | 3736 | 4470 | 4447 | +12 |
| NO | Small | 2944 | 1336 | 1312 | 1417 | 1347 | -24 |
| NO | Large | 1677 | 877 | 870 | 894 | 943 | -7 |
| NO | Rare | 1561 | 647 | 666 | 671 | 426 | +19 |
| MASS | All | 11039 | 5348 | 5826 | 5840 | 4697 | +478 |
| MASS | Small | 1551 | 614 | 613 | 613 | 570 | -1 |
| MASS | Large | 6804 | 3710 | 4168 | 4182 | 3130 | +458 |
| MASS | Rare | 4760 | 2276 | 2675 | 2678 | 1311 | +399 |

On the 32 large commits in MASS the default gained 458 first hits and
350 top-three hits. On the eight large commits in NO it lost seven first
hits. In krisk/Fuse the default answered correctly first 36 times out
of 691, outputs 631 and Repowise 623. In webpack/webpack-cli the counts
were 108, 155 and 261 out of 438. Configuration names remain protected.

## Reproduce

From the repository root, validate the archives offline and print the
two independent comparisons.

```sh
python3 -B tests/review110_test.py
python3 -B bench/compare/review110.py
python3 -B bench/compare/review110.py --sample P
python3 -B bench/compare/review110.py --sample Q
python3 -B bench/compare/review110.py --sample PQ --by-size
python3 -B bench/compare/review110.py --sample NO --summary
python3 -B bench/compare/review110.py --sample MASS --summary
```

Add `--json` for the underlying figures. The detailed output also lists
the earlier edited-rename and expanded profiles. To collect again, use
the frozen candidate on a disposable Linux worker with Git, Node 22,
Python 3.12 and `repowise==0.66.0`. Run
`python3 -B bench/compare/cohort.py --review110 0` for the first project
and repeat through index 23. Use `--replay110` for indices 0–23 of N/O
and `--mass110` for 0–11 of MASS. This comparison evaluates Git file
suggestions only. It cannot rank products on graph, symbol or test coverage.
