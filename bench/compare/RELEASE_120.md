# DevCore 1.20 · Recent work outside the top three

With default filters on 512 new JS/TS projects, DevCore 1.20 found a
related file on **1,215 more queries** than 1.19. Giving each commit equal
weight, the paired change in percentage points was
**+0.402 [+0.26, +0.54]** including the 95% interval.
The first suggestion and list length stayed fixed on every query.

DevCore led Repowise on the four point estimates in both cohorts.
A stable lead is unproven. The per-commit intervals in both cohorts include zero.
For edits to 3–5 files in single projects Repowise remained ahead by
2.28 points per commit.

[Protocol](PROTOCOL_120.md) · [Frozen source](https://github.com/beta-tom2/albert-devcore/commit/323c63c1076090eea681a7a36ee797a731b638a7) · [Ranking example](../../docs/HISTORY.md) · [Interactive results](https://beta-tom2.github.io/albert-devcore/roadmap/)

## All 25,656 commits and 187,236 queries

A query starts with one changed file. A hit means another file from the
same held-out change appears in the requested positions. The primary
measure averages each commit’s fraction of top-three hits. A three-file
edit therefore weighs as much as a 100-file change. The remaining
measures give each query equal weight.

| Measure | 1.19 | 1.20 | Repowise 0.66.0 | 1.20 − Repowise (pp) | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Top 3 per commit | 52.16% | 52.56% | 51.17% | +1.39 | [-0.42, +3.12] |
| Top 3 per query | 65.34% | 65.99% | 59.51% | +6.48 | [+4.32, +8.62] |
| First suggestion | 46.90% | 46.90% | 42.20% | +4.70 | [+2.82, +6.51] |
| Answered | 90.25% | 90.25% | 83.89% | +6.36 | [+3.97, +8.71] |

There were 122,343 top-three hits in 1.19, 123,558 in 1.20 and 111,423
for Repowise. Both DevCore versions got 87,810 first hits and answered
168,974 queries. Repowise got 79,017 first hits and gave 157,069 answers.
Both DevCore versions already led all four pooled rates on this sample.
The effect of the new rule is the paired change from 1.19. All differences
are computed before rounding.

## Two independent tests

AO and AP each contain 128 single projects and 128 monorepos. Each cell
in the first two columns below shows the lead over the offline Repowise
Git index in percentage points with a paired 95% interval. The last two
columns show the smallest lead after omitting one project at a time.

| Measure | AO | AP | AO min | AP min |
| --- | ---: | ---: | ---: | ---: |
| Top 3 per commit | +1.36 [-0.94, +3.41] | +1.42 [-1.61, +3.96] | +1.17 | +1.19 |
| Top 3 per query | +6.48 [+2.90, +9.98] | +6.48 [+3.70, +8.93] | +5.52 | +6.03 |
| First suggestion | +4.80 [+1.62, +7.72] | +4.60 [+2.18, +6.73] | +4.02 | +4.18 |
| Answered | +5.96 [+2.01, +9.87] | +6.73 [+3.81, +9.50] | +4.87 | +6.17 |

All 512 leave-one-project-out checks kept all four differences positive.
Parity requires every lower bound to reach −2 points. Stability additionally
requires all four lower bounds to exceed zero in both cohorts. Each lead
must remain positive under every project omission. Both cohorts passed parity. Only the per-commit intervals crossed zero.
Earlier data and subgroups cannot override this decision.

## Same queries, different lower suggestions

The new rule can replace one path in slot two or three. It checks recent
small edits involving other admitted files outside the previous group.
Gained and lost count queries that switched between a hit and a miss.
Rows overlap.

| Cohort or files | Commits | Queries | 1.19 / commit | 1.20 / commit | Repowise / commit | Gained | Lost | Net | 1.20 − 1.19 (pp) and 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AO | 12199 | 90650 | 51.90% | 52.24% | 50.88% | 779 | 284 | +495 | +0.335 [+0.11, +0.54] |
| AP | 13457 | 96586 | 52.39% | 52.86% | 51.44% | 1028 | 308 | +720 | +0.463 [+0.28, +0.65] |
| All | 25656 | 187236 | 52.16% | 52.56% | 51.17% | 1807 | 592 | +1215 | +0.402 [+0.26, +0.54] |
| 2 | 8911 | 17822 | 41.65% | 41.82% | 41.76% | 84 | 53 | +31 | +0.174 [-0.08, +0.42] |
| 3–5 | 9092 | 33799 | 51.83% | 52.21% | 51.65% | 234 | 103 | +131 | +0.378 [+0.20, +0.57] |
| 2–5 | 18003 | 51621 | 46.79% | 47.07% | 46.75% | 318 | 156 | +162 | +0.277 [+0.11, +0.44] |
| 97+ | 143 | 27018 | 84.16% | 84.94% | 65.91% | 215 | 46 | +169 | +0.782 [+0.34, +1.27] |

## Single projects, changes to 3–5 files

Of the 256 single projects, 252 contributed at least one such change.
The 4,372 commits produced 16,155 queries. DevCore moved from 8,644 to
8,705 top-three hits against 9,064 for Repowise. The gain against 1.19
was positive in both cohorts, with 102 new hits and 41 losses overall.

| Measure | 1.19 | 1.20 | Repowise 0.66.0 | 1.20 − Repowise (pp) | 95% interval (pp) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Top 3 per commit | 52.82% | 53.19% | 55.46% | -2.28 | [-6.05, +1.13] |
| Top 3 per query | 53.51% | 53.88% | 56.11% | -2.22 | [-6.01, +1.15] |
| First suggestion | 35.49% | 35.49% | 37.49% | -2.01 | [-5.17, +0.87] |
| Answered | 88.21% | 88.21% | 89.77% | -1.56 | [-5.30, +2.15] |

| Single projects | Commits | Queries | Gained | Lost | Net | 1.20 − 1.19 per commit (pp) and 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| AO | 2033 | 7527 | 34 | 18 | +16 | +0.212 [-0.06, +0.51] |
| AP | 2339 | 8628 | 68 | 23 | +45 | +0.507 [+0.19, +0.86] |
| AOAP | 4372 | 16155 | 102 | 41 | +61 | +0.369 [+0.15, +0.60] |

Of these requests, 1,865 had a filtered focus and another 172 had no
admitted target. All 2,037 count in the scores. Among the 14,118 remaining
queries, 8,705 hit, 5,377 received a list that missed, and
36 received no list.

The focus filter caps the number of possible answers in this slice at
14,290. Repowise answered 14,503. Ranking alone cannot close this gap.
On queries with an allowed focus and target, DevCore got 5,733 first hits
and Repowise got 5,033. Including all requests, Repowise led by 324
first hits. The stored reference counts split first hits by eligibility.
They do not give that split for top-three hits.

### Results by structure

All percentages below give each commit equal weight. The separate rows
show how the pooled results differ by project type.

| Projects and files | Commits | Queries | 1.19 | 1.20 | Repowise | Gained | Lost | Net |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Single · All | 12266 | 81590 | 52.02% | 52.46% | 54.42% | 708 | 270 | +438 |
| Single · 2 | 4515 | 9030 | 41.23% | 41.58% | 45.65% | 57 | 25 | +32 |
| Single · 3–5 | 4372 | 16155 | 52.82% | 53.19% | 55.46% | 102 | 41 | +61 |
| Single · 2–5 | 8887 | 25185 | 46.93% | 47.29% | 50.48% | 159 | 66 | +93 |
| Single · 97+ | 54 | 10752 | 82.83% | 83.54% | 66.15% | 82 | 25 | +57 |
| Monorepo · All | 13390 | 105646 | 52.29% | 52.66% | 48.19% | 1099 | 322 | +777 |
| Monorepo · 2 | 4396 | 8792 | 42.07% | 42.06% | 37.76% | 27 | 28 | -1 |
| Monorepo · 3–5 | 4720 | 17644 | 50.91% | 51.30% | 48.11% | 132 | 62 | +70 |
| Monorepo · 2–5 | 9116 | 26436 | 46.65% | 46.84% | 43.12% | 159 | 90 | +69 |
| Monorepo · 97+ | 89 | 16266 | 84.96% | 85.79% | 65.77% | 133 | 21 | +112 |

## What happened to the original 1,834 misses?

The [development probe](https://github.com/beta-tom2/albert-devcore/commit/977b62d021ad1125c48d896746c793730a2b0407)
reproduced the 1.19 scores on AM and AN before summarizing features. In
single projects on edits to 3–5 files, 1,808 of the 1,834 answered misses
already had three suggestions. Another 23 had one, and three had two.
In 1,432 there was a previously recorded direct candidate among the
eligible targets. These counts overlap.

On the same projects 1.20 corrected **62 of 1,834** misses and lost 12
old hits. That leaves 1,784 answered misses, a net improvement of 50.
None of the 48 hits lost between 1.18 and 1.19 in this slice returned.
Only AO and AP provide independent evidence for 1.20.

### Earlier windows

All 672 earlier histories informed development or regression testing.
We checked the same boundaries, commits, 1.19 and Repowise scores,
rare-focus results and eligibility counts.

| Window | Projects | Commits | Queries | 1.19 / commit | 1.20 / commit | Repowise / commit | Gained | Lost | Net |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| AMAN | 192 | 9443 | 68602 | 54.50% | 55.10% | 51.97% | 790 | 214 | +576 |
| AKAL | 96 | 4962 | 33124 | 51.09% | 51.44% | 50.71% | 280 | 102 | +178 |
| AIAJ | 48 | 2742 | 18791 | 54.60% | 54.49% | 52.60% | 97 | 56 | +41 |
| AGAH | 48 | 2568 | 16883 | 59.61% | 59.98% | 58.87% | 159 | 68 | +91 |
| AEAF | 48 | 2632 | 17870 | 58.64% | 58.62% | 61.58% | 241 | 88 | +153 |
| ACAD | 48 | 2719 | 20802 | 58.09% | 58.57% | 52.79% | 165 | 51 | +114 |
| MEGA | 12 | 727 | 11387 | 57.91% | 58.13% | 48.86% | 77 | 26 | +51 |
| AABB | 48 | 2535 | 17981 | 58.27% | 58.75% | 55.10% | 123 | 35 | +88 |
| XY | 24 | 1245 | 9122 | 62.16% | 62.66% | 57.99% | 67 | 30 | +37 |
| VW | 24 | 1766 | 12624 | 60.34% | 60.72% | 61.84% | 115 | 33 | +82 |
| TU | 24 | 1286 | 9431 | 60.53% | 60.39% | 58.39% | 40 | 40 | +0 |
| RS | 24 | 985 | 9691 | 58.41% | 59.08% | 57.65% | 67 | 14 | +53 |
| PQ | 24 | 1310 | 9443 | 60.35% | 60.86% | 59.61% | 69 | 34 | +35 |
| MASS | 12 | 781 | 11039 | 54.63% | 55.16% | 50.70% | 125 | 15 | +110 |

## Reproduce the comparison

The [manifest](review-git120.json) and decision rule were frozen before
scoring. We screened public JS/TS projects and checked owner families,
training boundaries and test commits for overlap. Both DevCore versions
and the Repowise 0.66.0 offline index used the same training prefix.
The collector requires an unchanged first pick and list length on every
query. At most one new path can enter, with an explanation. The tests
use default path filters. Every rate includes excluded requests.

The [collection run](https://github.com/beta-tom2/albert-devcore/actions/runs/53288906491)
has one failed batch. It preserved all 511 successful measurements.
The collector rejected an incomplete Git checkout for `benkeen/generatedata`
twice at slot 391 in AP. The [reserve run](https://github.com/beta-tom2/albert-devcore/actions/runs/53289279579)
used `lgazo/drawio-mcp-server` at slot 516, the first preassigned monorepo
reserve. There was no selection based on suggestion quality.

The paired bootstrap resamples projects and commits in two stages with
10,000 draws and seed 130. The results describe these histories, the
default commands and the stated versions. They do not measure other
languages, dependency graphs, future private repositories or network
services. Timing fields are diagnostic.

[672 replays](https://github.com/beta-tom2/albert-devcore/actions/runs/53288915984) · [Analysis](review120.py)

AO, AP and AMAN are stored by project type for review. The reader
restores the original project order before resampling.

| Sample | Single projects | Monorepos |
| --- | --- | --- |
| AO | [128 rows](group-ao-results-single.jsonl) | [128 rows](group-ao-results-mono.jsonl) |
| AP | [128 rows](group-ap-results-single.jsonl) | [128 rows](group-ap-results-mono.jsonl) |
| AMAN | [96 rows](replay-aman120-single.jsonl) | [96 rows](replay-aman120-mono.jsonl) |

Run from the root of the tagged checkout with Python 3.12. The commands
use the saved counts. Omit `--by-size` and use `--json` to include paired
intervals. Replace `AOAP` with `AO`, `AP` or a replay key to inspect a
particular sample.

```sh
python -B tests/review120_test.py
python -B bench/compare/review120.py
python -B bench/compare/review120.py --decision
python -B bench/compare/review120.py --sample AOAP --by-size
python -B bench/compare/review120.py --sample AOAP --group single --json
python -B bench/compare/review120.py --ceiling
```
