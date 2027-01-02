# DevCore 1.18 · File pairs and single projects

On 96 previously unused JS/TS projects DevCore gained 104 first hits over 1.17,
including 18 on pairs. It led Repowise on the three per-query point estimates.
Repowise led top three per commit by 0.14 percentage points. Neither cohort showed
a stable lead on all four measures.

## What changed

A file that often appears in unrelated bulk edits can outrank a consistent partner. DevCore now
uses the fraction of changes to the focus touching up to five paths among its changes of up
to 96 paths. A higher share favors dedicated partners. The same walk considers up to 14
direct votes. Compared with 1.17, both leaders stay in the top three and only one lower
slot can go to an outside candidate. See the [explanation and example](../../docs/HISTORY.md).

## New projects

All figures use the default path filters. Repowise 0.66.0 is the offline Git reference.
An empty answer counts as a miss. In the first column of rates every eligible commit
has equal weight. The last three rates give each query equal weight.

| Sample | Commits | Queries | Version | Top 3 / commit | Top 3 / query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| AK | 2196 | 13,687 | 1.17 | 48.96% | 63.25% | 46.05% | 89.00% |
| AK | 2196 | 13,687 | 1.18 | 49.05% | 63.30% | 46.55% | 89.00% |
| AK | 2196 | 13,687 | Repowise | 53.41% | 61.98% | 45.47% | 88.44% |
| AL | 2766 | 19,437 | 1.17 | 51.76% | 65.58% | 48.55% | 90.68% |
| AL | 2766 | 19,437 | 1.18 | 51.78% | 65.62% | 48.74% | 90.68% |
| AL | 2766 | 19,437 | Repowise | 48.56% | 52.96% | 37.83% | 77.85% |
| Combined | 4962 | 33,124 | 1.17 | 50.52% | 64.61% | 47.52% | 89.99% |
| Combined | 4962 | 33,124 | 1.18 | 50.57% | 64.66% | 47.83% | 89.99% |
| Combined | 4962 | 33,124 | Repowise | 50.71% | 56.69% | 40.99% | 82.22% |
| Single | 2157 | 12,956 | 1.17 | 50.03% | 64.37% | 47.85% | 88.85% |
| Single | 2157 | 12,956 | 1.18 | 50.10% | 64.48% | 48.40% | 88.85% |
| Single | 2157 | 12,956 | Repowise | 57.43% | 63.62% | 47.47% | 87.97% |
| Mono | 2805 | 20,168 | 1.17 | 50.89% | 64.77% | 47.31% | 90.71% |
| Mono | 2805 | 20,168 | 1.18 | 50.93% | 64.78% | 47.47% | 90.71% |
| Mono | 2805 | 20,168 | Repowise | 45.54% | 52.24% | 36.82% | 78.53% |
| Pairs | 1878 | 3,756 | 1.17 | 43.77% | 43.77% | 32.16% | 86.79% |
| Pairs | 1878 | 3,756 | 1.18 | 43.85% | 43.85% | 32.64% | 86.79% |
| Pairs | 1878 | 3,756 | Repowise | 42.12% | 42.12% | 31.63% | 88.76% |
| Single pairs | 880 | 1,760 | 1.17 | 44.49% | 44.49% | 34.49% | 82.33% |
| Single pairs | 880 | 1,760 | 1.18 | 44.43% | 44.43% | 34.94% | 82.33% |
| Single pairs | 880 | 1,760 | Repowise | 51.19% | 51.19% | 42.05% | 92.22% |
| Mono pairs | 998 | 1,996 | 1.17 | 43.14% | 43.14% | 30.11% | 90.73% |
| Mono pairs | 998 | 1,996 | 1.18 | 43.34% | 43.34% | 30.61% | 90.73% |
| Mono pairs | 998 | 1,996 | Repowise | 34.12% | 34.12% | 22.44% | 85.72% |
| 3–5 files | 1743 | 6,466 | 1.17 | 47.52% | 48.59% | 33.36% | 85.54% |
| 3–5 files | 1743 | 6,466 | 1.18 | 47.49% | 48.61% | 33.79% | 85.54% |
| 3–5 files | 1743 | 6,466 | Repowise | 51.60% | 52.12% | 36.78% | 88.32% |
| 2–5 files | 3621 | 10,222 | 1.17 | 45.58% | 46.82% | 32.92% | 86.00% |
| 2–5 files | 3621 | 10,222 | 1.18 | 45.60% | 46.86% | 33.37% | 86.00% |
| 2–5 files | 3621 | 10,222 | Repowise | 46.68% | 48.44% | 34.89% | 88.49% |
| 97+ files | 19 | 4,588 | 1.17 | 83.39% | 90.24% | 76.96% | 96.53% |
| 97+ files | 19 | 4,588 | 1.18 | 83.32% | 90.21% | 77.14% | 96.53% |
| 97+ files | 19 | 4,588 | Repowise | 63.52% | 45.25% | 37.23% | 50.44% |
| Rare | — | 9,615 | 1.17 | — | 71.92% | 54.12% | 99.05% |
| Rare | — | 9,615 | 1.18 | — | 71.91% | 54.12% | 99.05% |
| Rare | — | 9,615 | Repowise | — | 29.04% | 20.60% | 45.88% |

## Stability against Repowise

Each paired 95% interval uses 10,000 project and commit resamples with seed 130.
The last column gives the smallest point difference after omitting one project at a time.
All numbers are percentage points. AK and AL must each pass the parity checks and have
positive lower bounds and positive omission minima on every measure.

| Cohort | Measure | Lead | 95% interval | Minimum after omission |
| --- | --- | ---: | --- | ---: |
| AK | Top 3 per commit | -4.36 | [-13.09, +2.59] | -5.14 |
| AK | Top 3 per query | +1.32 | [-4.92, +8.23] | -0.46 |
| AK | First suggestion | +1.08 | [-4.40, +6.21] | +0.03 |
| AK | Answered | +0.56 | [-6.01, +7.74] | -1.29 |
| AL | Top 3 per commit | +3.22 | [-2.34, +8.05] | +2.45 |
| AL | Top 3 per query | +12.66 | [+0.70, +32.56] | +4.91 |
| AL | First suggestion | +10.91 | [+0.35, +30.03] | +4.02 |
| AL | Answered | +12.83 | [+0.82, +32.87] | +4.88 |
| AKAL | Top 3 per commit | -0.14 | [-5.06, +4.13] | -0.62 |
| AKAL | Top 3 per query | +7.97 | [+0.00, +21.78] | +3.32 |
| AKAL | First suggestion | +6.85 | [-0.15, +19.97] | +2.72 |
| AKAL | Answered | +7.76 | [-0.41, +21.79] | +2.97 |

Both cohorts missed parity. The threshold is −2 pp. In AK the lower bounds were all
negative. In AL three lower bounds exceeded zero, but the per-commit lower bound
was −2.34 pp. The 96-project aggregate cannot replace either cohort. Large changes
generate more queries, so the per-query and per-commit rankings can differ.

AK excluded the focus on 1,465 of 13,687 queries. Even if every admitted focus
received a suggestion, coverage could reach only 89.30%. The paired coverage
difference would have a lower bound of −5.70 pp. No reranking within these filters
can pass the stability check on AK. AL's corresponding lower bound is +1.13 pp.
These are hypothetical limits.

## Pairs and privacy

An open query has an admitted focus and at least one admitted correct companion. Excluded
queries remain in the main comparison. The open lead minus the reference hits on excluded
queries equals the full first-hit lead. The omission range compares 1.18 with 1.17.

| Structure | Files | Queries | Open | First hits 1.17 / 1.18 / ref | Open lead | Ref hits excluded | Lead | Gain vs 1.17 after omission |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: | --- |
| single | All | 12956 | 11426 | 6199 / 6271 / 6150 | +1076 | 955 | +121 | +55 to +76 |
| single | 2 | 1760 | 1394 | 607 / 615 / 740 | +111 | 236 | -125 | +4 to +9 |
| single | 3–5 | 2795 | 2210 | 908 / 927 / 1217 | +126 | 416 | -290 | +10 to +20 |
| single | 2–5 | 4555 | 3604 | 1515 / 1542 / 1957 | +237 | 652 | -415 | +14 to +29 |
| single | 97+ | 1293 | 1266 | 927 / 930 / 690 | +254 | 14 | +240 | -1 to +4 |
| mono | All | 20168 | 18259 | 9541 / 9573 / 7426 | +2850 | 703 | +2147 | +24 to +37 |
| mono | 2 | 1996 | 1742 | 601 / 611 / 448 | +195 | 32 | +163 | +7 to +10 |
| mono | 3–5 | 3671 | 3261 | 1249 / 1258 / 1161 | +228 | 131 | +97 | +6 to +11 |
| mono | 2–5 | 5667 | 5003 | 1850 / 1869 / 1609 | +423 | 163 | +260 | +15 to +20 |
| mono | 97+ | 3295 | 3177 | 2604 / 2609 / 1018 | +1648 | 57 | +1591 | +3 to +6 |

In single projects, first hits rose by 72 overall and eight on pairs. Both gains
survived each project omission. On two-file edits in single projects DevCore led by
111 first hits where both files were admitted. Repowise had 236 hits where at least
one file was excluded. That leaves a deficit of 125 across all 1,760 such queries.
Monorepos supplied a lead of 163 on pairs. The pooled difference of 38 hits on
pairs has a paired 95% interval of −7.60 to +7.91 pp for the first-hit rate.

## Gains and losses against 1.17

These transitions compare the same queries. Coverage was identical. Both intervals compare
DevCore versions. The size and structure slices are descriptive.

| Files | First gained / lost | First Δ pp [95%] | Top 3 gained / lost | Top 3 per commit Δ pp [95%] |
| --- | ---: | --- | ---: | --- |
| All | 160 / 56 | +0.314 [+0.13, +0.54] | 91 / 76 | +0.052 [-0.10, +0.20] |
| 2 | 20 / 2 | +0.479 [+0.09, +0.96] | 6 / 3 | +0.080 [-0.17, +0.31] |
| 3–5 | 38 / 10 | +0.433 [+0.08, +0.84] | 21 / 20 | -0.031 [-0.33, +0.26] |
| 2–5 | 58 / 12 | +0.450 [+0.15, +0.82] | 27 / 23 | +0.027 [-0.18, +0.22] |
| 97+ | 11 / 3 | +0.174 [-0.03, +0.54] | 3 / 4 | -0.066 [-0.30, +0.07] |

## Historical checks

All 384 earlier windows informed development. Their results are descriptive. The collector
rechecks 1.17, Repowise, rare queries, eligibility counts and the held-out commit sequence.
AI and AJ additionally track first-hit transitions over three versions for the same query.

On 165,064 historical queries, 1.18 gained 686 first hits and lost 478 against 1.17.
The net change was +47 on two files, −7 on three to five files and +94 on 97 or more.
Across AI and AJ, first hits on two to five files rose by three (34 gained, 31 lost).
None of those 34 gains recovered the 23 first hits lost when moving from 1.16 to 1.17.

| Files | Lost in 1.17 vs 1.16 | Recovered in 1.18 |
| --- | ---: | ---: |
| 2 | 7 | 0 |
| 3–5 | 16 | 0 |
| 6-96 | 46 | 0 |
| 97+ | 10 | 0 |

| Replay | Windows | Queries | Δ first | Δ first on pairs | Δ top 3 | Δ top 3 / commit (pp) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| AIAJ | 48 | 18,791 | -4 | +3 | +10 | -0.004 |
| AGAH | 48 | 16,883 | +26 | +11 | +30 | +0.205 |
| AEAF | 48 | 17,870 | +31 | +4 | +6 | -0.028 |
| ACAD | 48 | 20,802 | +51 | +5 | +13 | +0.182 |
| MEGA | 12 | 11,387 | +12 | +1 | +0 | -0.015 |
| AABB | 48 | 17,981 | +18 | +5 | +29 | +0.443 |
| XY | 24 | 9,122 | -1 | +7 | +12 | +0.032 |
| VW | 24 | 12,624 | +6 | -3 | -4 | -0.078 |
| TU | 24 | 9,431 | +17 | +8 | -1 | +0.164 |
| RS | 24 | 9,691 | +8 | +0 | +4 | -0.008 |
| PQ | 24 | 9,443 | -3 | +6 | +2 | +0.204 |
| MASS | 12 | 11,039 | +47 | +0 | +0 | +0.156 |

## Reproduction

[Protocol](PROTOCOL_118.md) · [Manifest](review-git118.json) · [Frozen ranking](https://github.com/beta-tom2/albert-devcore/commit/4646272ab5825603ff084668a237998b9d3e1a77)
· [New projects](https://github.com/beta-tom2/albert-devcore/actions/runs/53235984143)
· [Replays](https://github.com/beta-tom2/albert-devcore/actions/runs/53235983738)

All 96 primary windows were evaluated. No reserve was used. The screen required
at least 301 first-parent revisions and capped training inventory at 3,000 paths
and distinct queries at 2,200 per project. Two or more package manifests under
recognized workspace directories determine the monorepo category. Other projects
are classified as single. This is a structural proxy.

Run from the repository root with Python 3.12. The archived audit uses the standard library
and no network. The paired resampling commands take longer than the count checks.

```sh
python -B tests/review118_test.py
python -B bench/compare/review118.py
python -B bench/compare/review118.py --sample AKAL --group single --by-size
python -B bench/compare/review118.py --sample AKAL --json
python -B bench/compare/review118.py --decision
python -B bench/compare/review118.py --ceiling
```

To collect a window again, follow the isolated collector setup in the [benchmark guide](README.md)
and run `cohort.py --review118 0` or `cohort.py --replay118 AIAJ 0`. Collection needs access to
the pinned public Git objects. These measurements cover Git companion suggestions for selected
JS/TS histories only. They do not measure other languages, code analysis or private repositories.
