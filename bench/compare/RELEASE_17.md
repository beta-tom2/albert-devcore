# DevCore 1.7 · Finding companions for rare files and large changes

[Interactive results](https://beta-tom2.github.io/albert-devcore/roadmap/) · [Protocol](PROTOCOL_17.md) · [Use the command](../../docs/HISTORY.md) · [Russian guide](../../docs/PORTABLE_RU.md)

The default 1.7 shortlist improved all four pooled rates over both 1.6 and
Repowise 0.66.0 on 24 new JS/TS projects. The difference in the primary
metric was small. Repowise led on mean top-three hit rate by commit in F,
DevCore in G. The evidence falls short of a consistent advantage.

## Two previously unseen groups

All 24 original projects completed. There were no substitutions. Each group
contains six individual projects and six monorepos. Hit rates are percentages.
We give every change equal weight in the first metric. Other columns count
each focus query equally. No answer counts as a miss.

| Sample | Commits | Queries | Profile | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| F | 565 | 2108 | 1.6 | 52.85% | 56.21% | 41.75% | 84.82% |
| F | 565 | 2108 | 1.7 | 56.05% | 61.53% | 45.45% | 89.37% |
| F | 565 | 2108 | 1.7 moves | 56.10% | 61.95% | 46.06% | 89.37% |
| F | 565 | 2108 | 1.7 expanded | 57.12% | 62.90% | 46.63% | 91.08% |
| F | 565 | 2108 | Repowise | 58.88% | 58.06% | 45.45% | 85.44% |
| G | 781 | 4349 | 1.6 | 65.36% | 72.06% | 53.30% | 92.80% |
| G | 781 | 4349 | 1.7 | 66.53% | 74.38% | 55.30% | 95.15% |
| G | 781 | 4349 | 1.7 moves | 67.57% | 75.05% | 55.71% | 95.24% |
| G | 781 | 4349 | 1.7 expanded | 68.99% | 76.04% | 56.22% | 96.46% |
| G | 781 | 4349 | Repowise | 63.52% | 66.80% | 47.92% | 87.10% |
| FG | 1346 | 6457 | 1.6 | 60.11% | 66.89% | 49.53% | 90.20% |
| FG | 1346 | 6457 | 1.7 | 62.13% | 70.19% | 52.08% | 93.26% |
| FG | 1346 | 6457 | 1.7 moves | 62.76% | 70.78% | 52.56% | 93.33% |
| FG | 1346 | 6457 | 1.7 expanded | 64.01% | 71.75% | 53.09% | 94.70% |
| FG | 1346 | 6457 | Repowise | 61.57% | 63.95% | 47.11% | 86.56% |
| DE replay | 1631 | 12577 | 1.6 | 57.51% | 54.70% | 42.32% | 75.11% |
| DE replay | 1631 | 12577 | 1.7 | 59.30% | 61.13% | 46.96% | 83.38% |
| DE replay | 1631 | 12577 | 1.7 moves | 59.90% | 61.91% | 47.71% | 83.60% |
| DE replay | 1631 | 12577 | 1.7 expanded | 61.20% | 68.14% | 53.38% | 90.62% |
| DE replay | 1631 | 12577 | Repowise | 56.88% | 57.48% | 42.72% | 80.34% |

FG combines F and G. DE is development data, excluded from FG. The moves
profile allows local blob comparisons. Expanded also admits configuration
names and one-off leads. The regular profile preserves the private defaults.

### Uncertainty and misses

Paired differences for the default vs Repowise, in percentage points.
We sampled projects then commits, with replacement, using common draws
for both tools. The intervals use 10,000 draws and seed 130.

| Metric on FG | Difference | 95% interval |
| --- | ---: | ---: |
| Top three by commit | +0.56 | −5.04 to +4.90 |
| Top three by query | +6.24 | +0.90 to +10.79 |
| First suggestion | +4.97 | −0.38 to +9.72 |
| Queries answered | +6.71 | +1.33 to +11.87 |

G passed the predeclared −2 point lower-bound check for all four measures.
F and FG did not. Only the query-weighted top-three and answer rates have
positive lower bounds in the pooled data. The separate requirement for
superiority in two fresh rounds remains unmet. The intervals are marginal,
without a multiple-testing adjustment.

The largest gap was on less/less.js. The default excluded 56 of 92 focus
queries. It found a partner on 22 queries vs 83 for the reference. All 92
remain in the results. At react-component/select the default fell from
47.2% to 46.5% by commit, below the reference at 61.0%. Inspect small
changes and path exclusions before the next independently frozen run.

### Rare files and large changes

The rare subset fixes the starting files for all tools using the default
inventory and zero to two ordinary training edits in the inspected window.
This selects 1,463 queries. A file can have many changes in larger batches
and still qualify. The target files for each query remain unchanged.

| Rare focus, FG | First | Top 3 | Answered |
| --- | ---: | ---: | ---: |
| DevCore 1.6 | 37.32% | 48.87% | 74.71% |
| DevCore 1.7 | 47.85% | 62.95% | 88.11% |
| Repowise | 25.22% | 33.15% | 48.46% |

| Changes with 97+ eligible modified files | Changes | Queries | 1.6 top-three hits | 1.7 hits | Repowise hits |
| --- | ---: | ---: | ---: | ---: | ---: |
| FG | 3 | 365 | 333 | 357 | 304 |
| DE replay | 16 | 3708 | 1605 | 2111 | 1999 |

Only two fresh projects supplied the three large changes. This sample is too
small for a general conclusion. The bins use eligible held-out files. The
training caps use all touched paths. No large change is removed from the
main comparison. On DE the rare subset improved from 1,563 to 2,135 first
hits in 4,538 queries. No per-query Repowise data was available to recover
a rare-only comparison for DE.

## Costs on the fresh projects

Median across 24 projects on 12 Linux runners, using each project’s
`timing` object. For DevCore the initial name scan took 9.50 ms and the first
eligible history query took 47.84 ms. The median of project p95 values for
subsequent default queries was 3.09 ms. The benchmark reuses the immutable
Git log in memory. An interactive CLI invocation starts a new process and
reads live Git metadata. Peak Node RSS across all four modes had a median
of 111,278 KiB.

The reference Git index took a median 1,890 ms to build. Its Python
process used a median peak of 80,200 KiB. A separate microbenchmark
measured a median project p95 of 405.5 ns to retrieve and slice an existing
Python dictionary entry. This excludes indexing, database access and
product startup. These different operations and process boundaries cannot
establish which product runs faster or uses less memory overall.

## Scope of the other checks

A [new controlled fixture](field17.py) checks HTTP to SQL routing, symbol
resolution and per-case impact together. It found both valid routes, rejected
two mismatches, followed the imported alias in both directions, linked two
isolated Node LCOV cases, left an uncovered line unattributed and rejected
an altered recording. The initial assertion omitted the legitimate test
caller of a handler. The corrected test checks the full expected link set.
[Integration rerun](https://github.com/beta-tom2/albert-devcore/actions/runs/53139324071).

The [service matrix](SERVICE_MATRIX.md), [symbol evaluation](RELEASE_15.md)
and [four coverage runners](IMPACT_16.md) remain earlier evidence. Fresh
paired field comparisons of these three tasks are still open. These results
concern Git suggestions, not overall product superiority.

## Reproduce

[Locked ranking and protocol](https://github.com/beta-tom2/albert-devcore/commit/287ad909a0de7f947ed0d2aa26eee52afea4d118) ·
[Fresh evaluation](https://github.com/beta-tom2/albert-devcore/actions/runs/53139244837) ·
[DE replay](https://github.com/beta-tom2/albert-devcore/actions/runs/53139039309) ·
[Manifest](review-git17.json) · [F](group-f-results.jsonl) · [G](group-g-results.jsonl) · [DE](replay-de17.jsonl)

All twelve paired evaluation jobs succeeded. The independent fixture in
the same workflow initially failed as described above. No Git scores were
rerun or selected in response. The replay verifies every previous commit
and baseline before reusing the stored reference. It predates the additional
timing fields. The ranking is the same.

Run offline with Python 3.12 from the repository root.

```sh
python3 -B tests/review17_test.py
python3 -B bench/compare/review17.py
python3 -B bench/compare/review17.py --sample FG --json
python3 -B bench/compare/review17.py --sample F
python3 -B bench/compare/review17.py --sample G
python3 -B bench/compare/review17.py --sample DE --by-size
```

For the full collection use a disposable Linux environment with Git, Node 22,
Python 3.12, repowise==0.66.0 and public GitHub access. Each tool sees only
the earlier prefix. No downloaded project code runs. The reference calls
the installed GitIndexer directly. Run individual indices in parallel if
needed. The primary metric tests whether a shortlist of up to three files
contains another file modified in the same held-out commit. A hit does not
establish a dependency or demonstrate that any test ran.

```sh
python3 -B bench/compare/cohort.py --review17 $(seq 0 23)
python3 -B bench/compare/cohort.py --replay17 $(seq 0 23)
```
