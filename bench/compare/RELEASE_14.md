# DevCore 1.4 · Which other file should I review?

The default Git shortlist improved over 1.3 in each of three groups.
On the independent confirmation set, it found a related file in the first
three suggestions for **53.68%** of queries averaged by commit. The optional
public profile reached **55.89%** and Repowise 0.66.0 reached **56.12%**.
The public profile's small lead on earlier projects did not repeat.

[Use the command](../../docs/HISTORY.md) · [Explore the projects](https://beta-tom2.github.io/albert-devcore/roadmap/) · [Route experiments](SERVICE_MATRIX.md)

## Mean top-three hit rate by commit

| Sample | Projects | Commits | Queries | 1.3 order | 1.4 default | 1.4 expanded | Repowise |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 12 | 927 | 4189 | 53.10% | 57.50% | 60.93% | 59.44% |
| B | 12 | 698 | 3603 | 47.58% | 51.30% | 58.50% | 57.30% |
| A + B | 24 | 1625 | 7792 | 50.73% | 54.84% | 59.88% | 58.52% |
| C · confirmation | 12 | 511 | 2937 | 49.92% | 53.68% | 55.89% | 56.12% |

Each query starts from one modified file. A hit means that at least one other
file in that commit appeared in the first three suggestions. We average the
fractions within commits, then give every commit equal weight. A mass edit
therefore contributes as much as a small change. Missing answers count as
misses. Co-editing is a proxy for review relevance. It cannot prove a
dependency or a defect.

## Counts and uncertainty

| Sample | Mode | Top-three hits | First hits | Answered | Top-three gap | First-hit gap | Answer rate gap |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A + B | 1.3 order | 4333 | 3001 | 6640 | -13.87 to -2.49 | -7.67 to -1.95 | -9.67 to -3.12 |
| A + B | 1.4 default | 4595 | 3166 | 6837 | -8.31 to +0.57 | -5.16 to -0.19 | -6.91 to -0.59 |
| A + B | 1.4 + moves | 4779 | 3314 | 6902 | -3.15 to +2.90 | -2.59 to +1.40 | -5.82 to +0.06 |
| A + B | 1.4 expanded | 4929 | 3417 | 7184 | -1.84 to +4.09 | -1.48 to +2.64 | -2.19 to +2.63 |
| A + B | Repowise | 4811 | 3363 | 7121 | — | — | — |
| C | 1.3 order | 1548 | 1064 | 2363 | -17.45 to -0.80 | -16.72 to -4.39 | -22.31 to -6.12 |
| C | 1.4 default | 1740 | 1194 | 2539 | -12.82 to +2.74 | -11.12 to -1.27 | -17.01 to -1.62 |
| C | 1.4 + moves | 1775 | 1263 | 2583 | -12.73 to +3.43 | -9.36 to +1.39 | -15.08 to -0.40 |
| C | 1.4 expanded | 1829 | 1305 | 2678 | -11.57 to +6.09 | -7.67 to +2.70 | -9.51 to +1.07 |
| C | Repowise | 1843 | 1323 | 2739 | — | — | — |

Counts are per query. Gaps are paired 95% intervals in percentage points,
DevCore minus Repowise. Top-three gaps use commit means. First-hit and
answer rates use all queries. The [paired analysis](paired.py) resamples
repositories and then commits 10,000 times. The default must keep the lower
bound at or above −2 points on all three measures. It misses that target.
An advantage would require a positive lower bound in two independent
rounds without other regressions. None of the Git results establishes that.

On C the default gained 192 top-three hits over the 1.3 order. The expanded
profile missed the reference by 14 hits. The primary metric differs from
dividing these counts by 2,937 because changes vary in size.

## Settings and tradeoffs

- **1.3 order** uses the retained classic ranking. **Default** weights recent,
  smaller changes and considers folder, package and test-name evidence.
  It can also use repeated links from changes touching 97 to 200 paths.
- **Moves** adds `--follow-edits`. **Expanded** combines that flag with
  `--public-names --sparse`. We explored the combination after observing
  A and B and froze it before C. Use it only on a trusted public project.
  Git may compare excluded blobs locally, config names may appear and a
  suggestion may rely on a single edit. Keep the default for private work.
- All groups contain six monorepos and six single projects. We used 200
  first-parent changes after each pinned training revision. We scored
  non-merge changes modifying at least two eligible existing files. Each
  engine saw its own training checkout with the same eligible JS/TS paths
  (regular 100644 blobs with accepted names). No later edits were added to
  the training history. This does not measure other languages or new files.
- Keep hard cases in the denominator. The default had zero hits on 33
  queries in expressjs/session where Repowise had 29. In honojs/middleware
  105 of 273 focus queries were filtered. The legacy diagnostic key
  `recurring-outside-top3` on 1.4 misses means the classic shortlist would
  have hit. Its name alone cannot identify the type or rank of the pair.

## Reproduce the results

Use Python 3.12 for the offline review. Omit the sample to check all rows,
replay alignment, duplicate projects, HTTP totals and the fixture digest.

```sh
python -B bench/compare/review14.py
python -B bench/compare/review14.py AB
python -B bench/compare/review14.py C --json
```

[Manifest A + B](forecast.json) · [A](group-a-results.jsonl) · [B](group-b-results.jsonl) · [Optional replay](moves14-results.jsonl) · [Manifest C](confirm.json) · [C](group-c-results.jsonl)

For a fresh measurement use an isolated Linux environment with Git, Node 22,
Python 3.12, repowise==0.66.0 and access to public GitHub repositories.
No model key is needed. Each command prints one JSON record per project
prefixed with `ROW `. Keep the first two samples in manifest order. On C the
last four entries are unused reserves. Pass the indices explicitly.

```sh
python -B bench/compare/cohort.py --forecast 0 1 2 3 4 5 6 7 8 9
python -B bench/compare/cohort.py --forecast --index-only 10
python -B bench/compare/cohort.py --forecast 11 12 13 14 15 16 17 18 19 20 21 22 23
python -B bench/compare/cohort.py --forecast --extra
python -B bench/compare/cohort.py --confirm --index-only 0 1 2 3 4 5 6 7 8 9 10 11
```

[Initial run](https://github.com/beta-tom2/albert-devcore/actions/runs/53113743508)
used hapijs/hapi at a61f7801c525fb7238adf3b074141b20c1bd0517 through
8272e317ec86ca6ce46b2527855a719355d9f1f8. The training tree had zero eligible
paths. We [substituted postcss/autoprefixer](https://github.com/beta-tom2/albert-devcore/actions/runs/53114407977)
without dropping scored changes. The reference CLI encountered a recursion
error during TypeScript analysis on styled-components. For this project and
all of C, we used the installed Repowise GitIndexer directly. The
[cross-check](https://github.com/beta-tom2/albert-devcore/actions/runs/53114055549)
matched the CLI's per-commit counts on Knex and d3-scale. The
[optional replay](https://github.com/beta-tom2/albert-devcore/actions/runs/53114304956)
preserves the original default scores. The [confirmation run](https://github.com/beta-tom2/albert-devcore/actions/runs/53114625409)
used 12 disjoint projects with the settings fixed before scoring.

## HTTP links are a separate measurement

On [five generated checkouts](SERVICE_MATRIX.md), both engines found all
100 correct registration files. DevCore produced zero extra edges across
50 decoys, Repowise produced eight. Precision was 100% and 92.59% with
100% recall for each. DevCore alone was checked for 60 data-access
endpoints with line evidence and found all 60. These cases test six
frameworks on controlled examples. They do not measure production traffic
or establish general superiority. [Raw results](service-results.json)
