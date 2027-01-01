# DevCore 1.9 · First suggestions and large Git histories

[Explore the data](https://beta-tom2.github.io/albert-devcore/roadmap/) · [Protocol and amendments](PROTOCOL_19.md) · [History command](../../docs/HISTORY.md) · [Русская инструкция](../../docs/PORTABLE_RU.md)

## Result

On 23 new JS/TS projects the first suggestion found a second changed file
in 3,536 of 8,013 queries, compared with 3,514 for 1.8 and 4,267 for
Repowise 0.66.0. DevCore gained 22 first hits over 1.8. The gain was small
(+0.27 percentage points, paired 95% interval −0.14 to +0.95). Its direction
remains uncertain. The top-three paths were identical for every query.

DevCore led on all four estimates in N. Repowise led on all four in O
and overall. Even in N the lower bound for first hits missed the −2 point
margin. O had 11 of 12 planned projects. **Neither parity nor a consistent
advantage is established.** Keep the two groups visible when comparing tools.

## Original evaluation

[Freeze](https://github.com/beta-tom2/albert-devcore/commit/30066f7938fae31397a223b06773a31c45e60509) · [Pinned revisions](confirm-git19.json) · [N](group-n-results.jsonl) · [O](group-o-results.jsonl) · [First run](https://github.com/beta-tom2/albert-devcore/actions/runs/53149703749)

A query starts with one modified file. A hit is another eligible file
modified in the same held-out commit. The first metric averages top-three
hit rates across commits. The other three weight each query equally.
Missing answers count as misses. Both engines use a fixed training prefix.
Moves enables edited rename detection. Expanded also enables public
configuration names and sparse leads. Both modes are optional.

| Sample | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| N | 639 | 3356 | 1.8 | 63.89% | 70.29% | 47.38% | 95.44% |
| N | 639 | 3356 | 1.9 | 63.89% | 70.29% | 47.85% | 95.44% |
| N | 639 | 3356 | 1.9 moves | 63.80% | 70.29% | 47.53% | 95.47% |
| N | 639 | 3356 | 1.9 expanded | 64.58% | 70.98% | 48.03% | 96.99% |
| N | 639 | 3356 | Repowise | 59.04% | 61.32% | 46.22% | 86.44% |
| O | 651 | 4657 | 1.8 | 53.35% | 55.38% | 41.31% | 71.74% |
| O | 651 | 4657 | 1.9 | 53.35% | 55.38% | 41.44% | 71.74% |
| O | 651 | 4657 | 1.9 moves | 53.79% | 55.79% | 41.57% | 71.89% |
| O | 651 | 4657 | 1.9 expanded | 54.74% | 56.93% | 42.34% | 74.06% |
| O | 651 | 4657 | Repowise | 65.63% | 73.61% | 58.32% | 91.22% |
| NO | 1290 | 8013 | 1.8 | 58.57% | 61.62% | 43.85% | 81.67% |
| NO | 1290 | 8013 | 1.9 | 58.57% | 61.62% | 44.13% | 81.67% |
| NO | 1290 | 8013 | 1.9 moves | 58.75% | 61.86% | 44.07% | 81.77% |
| NO | 1290 | 8013 | 1.9 expanded | 59.62% | 62.81% | 44.73% | 83.66% |
| NO | 1290 | 8013 | Repowise | 62.37% | 68.46% | 53.25% | 89.22% |

### Differences in percentage points

Against Repowise except for the rows explicitly comparing 1.8. Paired
resampling draws projects then commits 10,000 times with seed 130.
Intervals are marginal and unadjusted.

| Sample | Measure | Difference | 95% interval |
| --- | --- | ---: | ---: |
| N | Top three by commit | +4.85 | +0.91 to +8.63 |
| N | Top three by query | +8.97 | +1.96 to +20.24 |
| N | First suggestion | +1.64 | -2.76 to +5.97 |
| N | Answered | +9.00 | +0.04 to +24.43 |
| N | First vs 1.8 | +0.48 | -0.25 to +1.95 |
| O | Top three by commit | -12.28 | -35.90 to +2.37 |
| O | Top three by query | -18.23 | -44.81 to +1.11 |
| O | First suggestion | -16.88 | -42.59 to +0.74 |
| O | Answered | -19.48 | -45.05 to -0.33 |
| O | First vs 1.8 | +0.13 | -0.29 to +0.75 |
| NO | Top three by commit | -3.80 | -16.63 to +4.34 |
| NO | Top three by query | -6.84 | -24.95 to +7.27 |
| NO | First suggestion | -9.12 | -25.27 to +1.83 |
| NO | Answered | -7.55 | -25.40 to +7.73 |
| NO | First vs 1.8 | +0.27 | -0.14 to +0.95 |

### Where the gap came from

DevCore gave 731 fewer correct first suggestions than Repowise overall.
Two histories accounted for a combined deficit of 741. The remaining
projects had a net gain of 10. **All are included.** DevCore filtered
1,349 starting queries in the primary sample. The counts below describe
the default inventory, without changing the product's exclusions.

| Project | Queries | First 1.9 | First Repowise | Filtered starting paths by query | Under output or vendor directories | Configuration | Other policy |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| krisk/Fuse | 691 | 36 | 623 | 574 | 562 | 8 | 4 |
| webpack/webpack-cli | 438 | 107 | 261 | 246 | 220 | 26 | 0 |

[Diagnostic run](https://github.com/beta-tom2/albert-devcore/actions/runs/53150570951)
classified excluded queries using the same two inventories and directory
names. Directory categories include dist, build, coverage, vendor, bin,
target and node_modules. This does not say whether every such file was
generated or whether including it would have produced a correct prediction.
Future work should distinguish tracked outputs from sensitive paths and
measure any proposed change on new repositories.

### Small, large and rare changes

Small means 2–5 eligible paths. Large means 97 or more. Rare focuses have
at most two ordinary training edits in the admitted default inventory.
These overlapping subsets are descriptive. J/K and L/M are replays.
MASS contains 12 projects deliberately selected for large changes, including
32 changes with 97 or more eligible paths. Keep it separate from N and O.

| Sample | Subset | Queries | First 1.8 | First 1.9 | First Repowise | Change in hits vs 1.8 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| NO | All | 8013 | 3514 | 3536 | 4267 | +22 |
| NO | Small | 2622 | 1186 | 1196 | 1214 | +10 |
| NO | Large | 1677 | 885 | 877 | 943 | -8 |
| NO | Rare | 1539 | 635 | 637 | 420 | +2 |
| JK | All | 7374 | 3128 | 3139 | 2728 | +11 |
| JK | Small | 2607 | 1004 | 1001 | 872 | -3 |
| JK | Large | 1495 | 680 | 686 | 517 | +6 |
| JK | Rare | 2413 | 893 | 894 | 547 | +1 |
| LM | All | 7925 | 3517 | 3505 | 3275 | -12 |
| LM | Small | 2857 | 1069 | 1069 | 995 | +0 |
| LM | Large | 986 | 613 | 617 | 518 | +4 |
| LM | Rare | 2032 | 899 | 898 | 476 | -1 |
| MASS | All | 11039 | 5342 | 5348 | 4697 | +6 |
| MASS | Small | 1551 | 618 | 614 | 570 | -4 |
| MASS | Large | 6804 | 3710 | 3710 | 3130 | +0 |
| MASS | Rare | 4760 | 2269 | 2276 | 1311 | +7 |

### Why Puppeteer is separate

The original job and [one retry](https://github.com/beta-tom2/albert-devcore/actions/runs/53150050632)
could not read the pinned Puppeteer history. No matching reserve remained.
[Diagnostics](https://github.com/beta-tom2/albert-devcore/actions/runs/53150097637)
showed 17,184,686 bytes of name/status output on the first Git page,
more than the 8 MiB command cap. The repaired reader splits only overflowing
ranges while retaining the same revision, lookahead and commit order.

The [recovery run](https://github.com/beta-tom2/albert-devcore/actions/runs/53150356524)
used the original revisions and both ranking algorithms with the repaired
reader. It adds [one record](recovered-19.jsonl) to the original 23.
The 1.8 column here describes its ranking under that reader. The shipped
1.8 CLI could not finish this window. This supplemental table is excluded
from release decisions and both comparison thresholds.

| Sample | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| RECOVERED | 1423 | 8438 | 1.8 | 59.01% | 61.77% | 43.86% | 82.56% |
| RECOVERED | 1423 | 8438 | 1.9 | 59.01% | 61.77% | 44.13% | 82.56% |
| RECOVERED | 1423 | 8438 | Repowise | 61.99% | 68.05% | 52.70% | 89.61% |

## Development and rejected candidate

We tried several reorderings on 84 earlier histories. The
[first build](https://github.com/beta-tom2/albert-devcore/actions/runs/53149183379)
favored compact test/source edits and discounted unobserved test names
when history was sparse. It lost 31 first hits on L/M, including 13 on
small changes. We retired it. L/M became development data.

The replacement doubles the weight of an already shortlisted co-edit
whose distinctive module name matches after normalizing separators.
It skips generic names and the existing test counterpart. It recovered
19 of the net 31 lost first hits on L/M and eliminated the small-edit
loss there. In the new evaluation N gained 16 and O gained six over 1.8.
The first-hit gain in the original combined sample met the preset rule
for enabling the new order. No weights changed after evaluating N/O.

[Original replays](https://github.com/beta-tom2/albert-devcore/actions/runs/53149188503) · [Final replays](https://github.com/beta-tom2/albert-devcore/actions/runs/53149708462)

| Sample | Commits | Queries | Engine | Top 3 by commit | Top 3 by query | First | Answered |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| LMRC | 1329 | 7925 | 1.8 | 54.42% | 62.84% | 44.38% | 87.86% |
| LMRC | 1329 | 7925 | Candidate 1 | 54.42% | 62.84% | 43.99% | 87.86% |
| LMRC | 1329 | 7925 | Repowise | 51.67% | 58.89% | 41.32% | 84.53% |
| LM | 1329 | 7925 | 1.8 | 54.42% | 62.84% | 44.38% | 87.86% |
| LM | 1329 | 7925 | 1.9 | 54.42% | 62.84% | 44.23% | 87.86% |
| LM | 1329 | 7925 | Repowise | 51.67% | 58.89% | 41.32% | 84.53% |
| JKRC | 1195 | 7374 | 1.8 | 57.12% | 64.44% | 42.42% | 91.65% |
| JKRC | 1195 | 7374 | Candidate 1 | 57.12% | 64.44% | 42.46% | 91.65% |
| JKRC | 1195 | 7374 | Repowise | 50.64% | 54.50% | 36.99% | 80.27% |
| JK | 1195 | 7374 | 1.8 | 57.12% | 64.44% | 42.42% | 91.65% |
| JK | 1195 | 7374 | 1.9 | 57.12% | 64.44% | 42.57% | 91.65% |
| JK | 1195 | 7374 | Repowise | 50.64% | 54.50% | 36.99% | 80.27% |
| MASSRC | 781 | 11039 | 1.8 | 53.26% | 67.47% | 48.39% | 87.77% |
| MASSRC | 781 | 11039 | Candidate 1 | 53.26% | 67.47% | 48.56% | 87.77% |
| MASSRC | 781 | 11039 | Repowise | 50.70% | 57.41% | 42.55% | 73.84% |
| MASS | 781 | 11039 | 1.8 | 53.26% | 67.47% | 48.39% | 87.77% |
| MASS | 781 | 11039 | 1.9 | 53.26% | 67.47% | 48.45% | 87.77% |
| MASS | 781 | 11039 | Repowise | 50.70% | 57.41% | 42.55% | 73.84% |

## Dependencies and test attribution

A [four-hop check](../../docs/GRAPH.md) follows TypeScript, a re-export,
a Vue alias, a literal Svelte import and the consuming test in both
directions. [Rust imports](../../docs/IMPORTS.md) now handle flat groups
and renamed items. These checks cover selected syntax within languages
already supported.

In a [separate Python field check](IMPACT_19.md), DevCore reproduced
1,679 links between individual tests and changed lines, exactly matching
a CPython trace. The selected tests executed 369 of 1,095 changed lines
during their call phases. No Repowise selector was measured there.

## Reproduce

Run the offline audit from the repository root with Python 3.11 or later.

```sh
python3 -B tests/review19_test.py
python3 -B bench/compare/review19.py
python3 -B bench/compare/review19.py --sample NO
python3 -B bench/compare/review19.py --sample NO --by-size
python3 -B bench/compare/review19.py --sample RECOVERED --summary
```

Other samples include N, O, LM, JK, MASS, LMRC, JKRC and MASSRC. The
RC suffix identifies the first candidate. Use the linked frozen build
for exact collection. In a disposable, credential-free Linux job with
Node 22, Git, Python 3.12 and repowise==0.66.0, run
`python -B bench/compare/cohort.py --review19 0` for the first new window
and repeat through 23. Index 21 is the supplemental window with the
repaired reader. Replay flags are `--replay-lm19`, `--replay19` and
`--mass19`. Each replay checks the original 1.8 scores, rare counts
and commit sequence before reusing the reference measurements.
