# DevCore 1.12 · Finding the other file in a two-file change

On 24 new JavaScript and TypeScript projects, DevCore 1.12 led
Repowise on all four point estimates in both X and Y. The 1.11 baseline
also led on these measures. Neither cohort passed the predefined parity
or superiority tests. All 24 original windows completed without substitutions.

For commits with exactly two eligible files, 1.12 identified the other file
first in **528 of 1,120 queries**, compared with 527 for 1.11 and 454 for
Repowise. The net gain of one over 1.11 came from three improvements and
two losses. On changes to 2–5 files combined the net was −2. Across all
9,122 queries it gained 33 first hits, four top-three hits and four answers.

[Final rules](FINAL_112.md) · [Manifest](confirm-git112.json) · [Frozen source](https://github.com/beta-tom2/albert-devcore/commit/97a42e9c5c2df321892bd7eefc7bbaa8a1c34b4f) · [Measurement](https://github.com/beta-tom2/albert-devcore/actions/runs/53200066650) · [X](group-x-results.jsonl) · [Y](group-y-results.jsonl)

## Independent test of the final code

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| XY | overall | 1245 | 9122 | 1.11 | 61.60% | 71.84% | 55.57% | 92.53% |
| XY | overall | 1245 | 9122 | 1.12 | 61.61% | 71.88% | 55.93% | 92.58% |
| XY | overall | 1245 | 9122 | Repowise | 57.99% | 61.00% | 44.57% | 82.66% |
| X | overall | 441 | 3519 | 1.11 | 61.33% | 74.40% | 60.24% | 88.60% |
| X | overall | 441 | 3519 | 1.12 | 61.36% | 74.51% | 60.27% | 88.72% |
| X | overall | 441 | 3519 | Repowise | 59.41% | 55.73% | 42.37% | 73.94% |
| Y | overall | 804 | 5603 | 1.11 | 61.75% | 70.23% | 52.63% | 95.00% |
| Y | overall | 804 | 5603 | 1.12 | 61.75% | 70.23% | 53.20% | 95.00% |
| Y | overall | 804 | 5603 | Repowise | 57.22% | 64.30% | 45.96% | 88.13% |

Top three by commit gives each eligible commit equal weight. The other
three columns give each query equal weight. First-hit rates use *all*
queries, including unanswered ones. The comparison uses only the default
history command against Repowise 0.66.0 GitIndexer. The engines see
separate copies of a fixed training prefix and no later revisions.
A two-file query comes from a commit with exactly two modified files
in the fixed JS/TS inventory. The original commit can include other paths.
No expanded names, tracked outputs, similarity matching or sparse mode.

For each query the collector checked the 1.11 shortlist remained present
before any new hints, without duplicates or excluded names. Both versions
kept 599 queries with a filtered focus and 35 more with all
targets filtered as misses. Each first-hit gain is a previously incorrect
answer becoming correct. Losses count the reverse transition. Different
queries within a commit can move in opposite directions.

| Sample | Files | 1.11 | Candidate | Repowise | Gained | Lost | Net | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| XY | All | 5069 | 5102 | 4066 | 51 | 18 | +33 | [-0.16, +0.87] |
| XY | 2 | 527 | 528 | 454 | 3 | 2 | +1 | [-0.57, +0.86] |
| XY | 2–5 | 1105 | 1103 | 993 | 6 | 8 | -2 | [-0.57, +0.43] |
| X | All | 2120 | 2121 | 1491 | 10 | 9 | +1 | [-0.46, +0.44] |
| X | 2 | 215 | 213 | 207 | 0 | 2 | -2 | [-1.75, +0.00] |
| X | 2–5 | 386 | 382 | 370 | 1 | 5 | -4 | [-1.17, +0.00] |
| Y | All | 2949 | 2981 | 2575 | 41 | 9 | +32 | [-0.18, +1.14] |
| Y | 2 | 312 | 315 | 247 | 3 | 0 | +3 | [+0.00, +1.63] |
| Y | 2–5 | 719 | 721 | 623 | 5 | 3 | +2 | [-0.46, +0.79] |

### What the intervals support

Differences from Repowise in percentage points with marginal 95% paired
bootstrap intervals. Resample projects then commits, 10,000 draws, seed 130.

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| XY | +3.62 [-1.17, +8.19] | +10.89 [-1.91, +25.48] | +11.36 [-0.64, +24.56] | +9.92 [-5.82, +25.55] |
| X | +1.95 [-4.35, +8.78] | +18.78 [-8.54, +39.33] | +17.90 [-7.08, +36.90] | +14.78 [-22.97, +39.05] |
| Y | +4.53 [-2.24, +10.50] | +5.93 [-2.63, +11.57] | +7.25 [-1.21, +11.65] | +6.87 [-1.50, +13.40] |

X missed parity. Y missed parity. Each group needs 12 projects and
at least 300 commits. For parity each lower endpoint must be at least
−2 points. For consistent superiority every endpoint must be strictly
positive in both groups. The combined sample cannot override these tests.

### Two-file queries only

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| XY | 2 | 560 | 1120 | 1.11 | 60.36% | 60.36% | 47.05% | 95.80% |
| XY | 2 | 560 | 1120 | 1.12 | 60.36% | 60.36% | 47.14% | 95.89% |
| XY | 2 | 560 | 1120 | Repowise | 56.61% | 56.61% | 40.54% | 92.32% |
| X | 2 | 223 | 446 | 1.11 | 62.11% | 62.11% | 48.21% | 94.39% |
| X | 2 | 223 | 446 | 1.12 | 62.11% | 62.11% | 47.76% | 94.62% |
| X | 2 | 223 | 446 | Repowise | 60.54% | 60.54% | 46.41% | 94.39% |
| Y | 2 | 337 | 674 | 1.11 | 59.20% | 59.20% | 46.29% | 96.74% |
| Y | 2 | 337 | 674 | 1.12 | 59.20% | 59.20% | 46.74% | 96.74% |
| Y | 2 | 337 | 674 | Repowise | 54.01% | 54.01% | 36.65% | 90.95% |

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| XY | +3.75 [-0.99, +8.37] | +3.75 [-0.99, +8.37] | +6.61 [+0.00, +12.94] | +3.57 [+0.00, +7.23] |
| X | +1.57 [-7.67, +11.45] | +1.57 [-7.67, +11.45] | +1.35 [-7.06, +10.67] | +0.22 [-4.05, +5.84] |
| Y | +5.19 [+0.70, +9.23] | +5.19 [+0.70, +9.23] | +10.09 [+2.12, +17.30] | +5.79 [+1.42, +10.62] |

### Other change sizes and sparse history

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| XY | 2–5 | 928 | 2490 | 1.11 | 60.41% | 60.56% | 44.38% | 94.26% |
| XY | 2–5 | 928 | 2490 | 1.12 | 60.41% | 60.56% | 44.30% | 94.30% |
| XY | 2–5 | 928 | 2490 | Repowise | 56.36% | 56.55% | 39.88% | 90.00% |
| XY | 3–5 | 368 | 1370 | 1.11 | 60.49% | 60.73% | 42.19% | 92.99% |
| XY | 3–5 | 368 | 1370 | 1.12 | 60.49% | 60.73% | 41.97% | 92.99% |
| XY | 3–5 | 368 | 1370 | Repowise | 55.98% | 56.50% | 39.34% | 88.10% |
| XY | 6–10 | 184 | 1375 | 1.11 | 64.16% | 64.07% | 44.22% | 88.15% |
| XY | 6–10 | 184 | 1375 | 1.12 | 64.24% | 64.15% | 44.36% | 88.15% |
| XY | 6–10 | 184 | 1375 | Repowise | 61.50% | 61.67% | 44.80% | 86.04% |
| XY | 11–24 | 97 | 1458 | 1.11 | 65.02% | 65.64% | 46.71% | 88.07% |
| XY | 11–24 | 97 | 1458 | 1.12 | 65.02% | 65.64% | 47.05% | 88.07% |
| XY | 11–24 | 97 | 1458 | Repowise | 65.69% | 66.05% | 45.88% | 90.95% |
| XY | 25–96 | 30 | 1313 | 1.11 | 65.81% | 65.58% | 43.87% | 89.03% |
| XY | 25–96 | 30 | 1313 | 1.12 | 65.81% | 65.58% | 44.63% | 89.03% |
| XY | 25–96 | 30 | 1313 | Repowise | 60.36% | 61.01% | 35.95% | 87.59% |
| XY | 97+ | 6 | 2486 | 1.11 | 91.18% | 94.37% | 84.43% | 97.71% |
| XY | 97+ | 6 | 2486 | 1.12 | 91.23% | 94.49% | 85.16% | 97.83% |
| XY | 97+ | 6 | 2486 | Repowise | 67.20% | 62.11% | 52.94% | 65.97% |
| XY | rare | — | 3401 | 1.11 | — | 78.57% | 64.83% | 97.65% |
| XY | rare | — | 3401 | 1.12 | — | 78.68% | 64.92% | 97.74% |
| XY | rare | — | 3401 | Repowise | — | 42.75% | 32.43% | 55.90% |

The 2–5 row combines the two-file and 3–5 groups. Rare focuses have at
most two ordinary training edits. This overlapping subset has only
project totals, so it has no commit-weighted score.

### Sensitivity to individual projects

| Omit one project | Minimum gap | Omitted | Maximum gap | Omitted |
| --- | ---: | ---: | ---: | ---: |
| Top 3 by commit | +2.12 | expo/eas-cli | +4.69 | bigskysoftware/htmx |
| Top 3 by query | +3.67 | skeletonlabs/skeleton | +12.50 | bigskysoftware/htmx |
| First by query | +4.77 | skeletonlabs/skeleton | +12.85 | bigskysoftware/htmx |
| Answered | +2.38 | skeletonlabs/skeleton | +13.05 | netlify/build |

All four overall differences remain positive after removing any one
project. The absolute gain over 1.11 is concentrated. Of the 33 net new
first hits, 30 came from kobaltedev/kobalte. Without that project the
gain drops to three. Six changes of at least 97 files account for 2,486
queries. This explains why the commit-weighted result deserves separate
attention. The observed margins apply to Git suggestions in these
projects and do not establish an advantage across repositories or tasks.

## First candidate on V and W

[Original protocol](PROTOCOL_112.md) · [Manifest](review-git112.json) · [Measured run](https://github.com/beta-tom2/albert-devcore/actions/runs/53199158611) · [V](group-v-results.jsonl) · [W](group-w-results.jsonl)

RC1 boosted recent exact pairs and words shared in compact co-edits.
It gained 113 first hits but lost 200. Its first-hit count for two files
fell from 545 to 544. V passed both thresholds, W missed parity. There
were no substitutions. In W the existing filters excluded the focus on
582 of 917 queries in better-auth/better-auth and 75 of 135 queries in
showdownjs/showdown. Those misses remain in the denominator. The primary
gap stayed negative even after dropping any one project.

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| VW | overall | 1766 | 12624 | 1.11 | 58.98% | 70.40% | 54.90% | 90.13% |
| VW | overall | 1766 | 12624 | 1.12 RC1 | 58.98% | 70.41% | 54.21% | 90.13% |
| VW | overall | 1766 | 12624 | Repowise | 61.84% | 68.78% | 53.20% | 87.75% |
| V | overall | 949 | 7971 | 1.11 | 66.21% | 78.66% | 62.71% | 97.50% |
| V | overall | 949 | 7971 | 1.12 RC1 | 66.21% | 78.66% | 62.00% | 97.50% |
| V | overall | 949 | 7971 | Repowise | 62.15% | 68.92% | 54.05% | 85.92% |
| W | overall | 817 | 4653 | 1.11 | 50.58% | 56.24% | 41.50% | 77.50% |
| W | overall | 817 | 4653 | 1.12 RC1 | 50.58% | 56.26% | 40.86% | 77.50% |
| W | overall | 817 | 4653 | Repowise | 61.49% | 68.54% | 51.75% | 90.89% |

| Sample | Files | 1.11 | Candidate | Repowise | Gained | Lost | Net | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| VW | All | 6930 | 6843 | 6716 | 113 | 200 | -87 | [-1.61, +0.10] |
| VW | 2 | 545 | 544 | 593 | 12 | 13 | -1 | [-1.45, +1.30] |
| VW | 2–5 | 1456 | 1451 | 1507 | 45 | 50 | -5 | [-1.11, +0.88] |
| V | All | 4999 | 4942 | 4308 | 75 | 132 | -57 | [-2.07, +0.26] |
| V | 2 | 340 | 347 | 317 | 10 | 3 | +7 | [-0.35, +2.71] |
| V | 2–5 | 877 | 876 | 791 | 22 | 23 | -1 | [-1.00, +0.79] |
| W | All | 1931 | 1901 | 2408 | 38 | 68 | -30 | [-1.81, +0.54] |
| W | 2 | 205 | 197 | 276 | 2 | 10 | -8 | [-3.13, +0.68] |
| W | 2–5 | 579 | 575 | 716 | 23 | 27 | -4 | [-1.95, +1.68] |

| Sample | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: |
| VW | -2.87 [-10.42, +2.78] | +1.62 [-11.72, +11.28] | +1.01 [-9.75, +9.84] | +2.38 [-12.53, +12.39] |
| V | +4.06 [+0.74, +7.22] | +9.74 [+1.97, +17.37] | +7.95 [+0.37, +15.76] | +11.58 [+4.17, +18.46] |
| W | -10.91 [-24.66, -0.34] | -12.27 [-30.61, +0.98] | -10.90 [-24.76, -0.68] | -13.39 [-34.90, +2.67] |

V/W then became development data. The shipped rule drops the added
recency weight and gives a smaller boost only to a name match with at
least the original leader's co-edit count. Neither the old nor the new
ranker changes the scanner or the planner.

## Development replays

[Final rechecks](https://github.com/beta-tom2/albert-devcore/actions/runs/53200071691) · [V/W](recheck-vw112.jsonl) · [T/U](recheck-tu112.jsonl) · [R/S](recheck-rs112.jsonl) · [P/Q](recheck-pq112.jsonl) · [MASS](recheck-mass112.jsonl)

Suffix 2 identifies replays of the shipped code on 108 previously
observed project windows. MASS deliberately emphasizes large changes.
Each replay requires the exact training and test boundaries, test commit
order, matching 1.11 counts, diagnostic totals and rare results. Reference
scores are archived. These samples provide regression checks only.

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| VW2 | overall | 1766 | 12624 | 1.11 | 58.98% | 70.40% | 54.90% | 90.13% |
| VW2 | overall | 1766 | 12624 | 1.12 | 58.98% | 70.41% | 55.01% | 90.13% |
| VW2 | overall | 1766 | 12624 | Repowise | 61.84% | 68.78% | 53.20% | 87.75% |
| TU2 | overall | 1286 | 9431 | 1.11 | 59.72% | 73.13% | 57.08% | 93.17% |
| TU2 | overall | 1286 | 9431 | 1.12 | 59.72% | 73.13% | 57.16% | 93.19% |
| TU2 | overall | 1286 | 9431 | Repowise | 58.39% | 67.67% | 51.24% | 88.65% |
| RS2 | overall | 985 | 9691 | 1.11 | 57.42% | 73.83% | 56.03% | 93.10% |
| RS2 | overall | 985 | 9691 | 1.12 | 57.42% | 73.83% | 56.12% | 93.10% |
| RS2 | overall | 985 | 9691 | Repowise | 57.65% | 60.06% | 45.36% | 77.27% |
| PQ2 | overall | 1310 | 9443 | 1.11 | 59.14% | 68.41% | 48.13% | 91.52% |
| PQ2 | overall | 1310 | 9443 | 1.12 | 59.14% | 68.41% | 48.29% | 91.52% |
| PQ2 | overall | 1310 | 9443 | Repowise | 59.61% | 65.35% | 47.46% | 87.28% |
| MASS2 | overall | 781 | 11039 | 1.11 | 53.96% | 72.56% | 53.13% | 92.06% |
| MASS2 | overall | 781 | 11039 | 1.12 | 53.96% | 72.56% | 53.15% | 92.06% |
| MASS2 | overall | 781 | 11039 | Repowise | 50.70% | 57.41% | 42.55% | 73.84% |

| Sample | Files | 1.11 | Candidate | Repowise | Gained | Lost | Net | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| VW2 | All | 6930 | 6944 | 6716 | 33 | 19 | +14 | — |
| VW2 | 2 | 545 | 546 | 593 | 2 | 1 | +1 | — |
| VW2 | 2–5 | 1456 | 1462 | 1507 | 10 | 4 | +6 | — |
| TU2 | All | 5383 | 5391 | 4832 | 28 | 20 | +8 | — |
| TU2 | 2 | 404 | 410 | 411 | 8 | 2 | +6 | — |
| TU2 | 2–5 | 1066 | 1073 | 1040 | 12 | 5 | +7 | — |
| RS2 | All | 5430 | 5439 | 4396 | 33 | 24 | +9 | — |
| RS2 | 2 | 261 | 265 | 279 | 4 | 0 | +4 | — |
| RS2 | 2–5 | 780 | 785 | 794 | 8 | 3 | +5 | — |
| PQ2 | All | 4545 | 4560 | 4482 | 27 | 12 | +15 | — |
| PQ2 | 2 | 446 | 448 | 409 | 4 | 2 | +2 | — |
| PQ2 | 2–5 | 1072 | 1077 | 1032 | 9 | 4 | +5 | — |
| MASS2 | All | 5865 | 5867 | 4697 | 23 | 21 | +2 | — |
| MASS2 | 2 | 241 | 239 | 223 | 2 | 4 | -2 | — |
| MASS2 | 2–5 | 614 | 613 | 570 | 7 | 8 | -1 | — |

[RC1 replays](https://github.com/beta-tom2/albert-devcore/actions/runs/53199140011) · [T/U](replay-tu112.jsonl) · [R/S](replay-rs112.jsonl) · [P/Q](replay-pq112.jsonl) · [MASS](replay-mass112.jsonl)

| Sample | Slice | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First by query | Answered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| TU | overall | 1286 | 9431 | 1.11 | 59.72% | 73.13% | 57.08% | 93.17% |
| TU | overall | 1286 | 9431 | 1.12 RC1 | 59.72% | 73.13% | 57.66% | 93.19% |
| TU | overall | 1286 | 9431 | Repowise | 58.39% | 67.67% | 51.24% | 88.65% |
| RS | overall | 985 | 9691 | 1.11 | 57.42% | 73.83% | 56.03% | 93.10% |
| RS | overall | 985 | 9691 | 1.12 RC1 | 57.42% | 73.83% | 56.35% | 93.10% |
| RS | overall | 985 | 9691 | Repowise | 57.65% | 60.06% | 45.36% | 77.27% |
| PQ | overall | 1310 | 9443 | 1.11 | 59.14% | 68.41% | 48.13% | 91.52% |
| PQ | overall | 1310 | 9443 | 1.12 RC1 | 59.14% | 68.41% | 48.31% | 91.52% |
| PQ | overall | 1310 | 9443 | Repowise | 59.61% | 65.35% | 47.46% | 87.28% |
| MASS | overall | 781 | 11039 | 1.11 | 53.96% | 72.56% | 53.13% | 92.06% |
| MASS | overall | 781 | 11039 | 1.12 RC1 | 53.96% | 72.56% | 53.00% | 92.06% |
| MASS | overall | 781 | 11039 | Repowise | 50.70% | 57.41% | 42.55% | 73.84% |

## Reproduction

Run offline at the root of the tagged source tree with Python 3.12.

```sh
python3 -B tests/review112_test.py
python3 -B tests/final112_test.py
python3 -B bench/compare/review112.py --sample VW
python3 -B bench/compare/final112.py
python3 -B bench/compare/final112.py --sample X
python3 -B bench/compare/final112.py --sample Y
python3 -B bench/compare/final112.py --sample XY --json
python3 -B bench/compare/final112.py --sample VW --by-size
```

For collection in a disposable Linux environment use Git, Node 22,
Python 3.12 and `repowise==0.66.0`. Run
`python3 -B bench/compare/cohort.py --final112 0` and repeat through
index 23. Use `--review112` for the first candidate. For older windows
use `--recheck112 VW`, `TU`, `RS`, `PQ` or `MASS` followed by the index
(0–11 for MASS, 0–23 otherwise). The first candidate uses
`--replay112` on the same groups except VW. Keep all project rows, and
validate them with the offline programs above.
