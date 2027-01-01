# DevCore 1.6 · Finding the next file in a review

[History command](../../docs/HISTORY.md) · [Interactive results](https://beta-tom2.github.io/albert-devcore/roadmap/) · [Test impact experiment](IMPACT_16.md) · [PowerShell](../../docs/POWERSHELL.md)

On **1631 previously unseen changes across 24 projects** the default shortlist
found a companion in the top three on 57.51% of queries averaged by
commit. The previous default reached 55.77%. The public profile
reached 59.42% and Repowise 0.66.0 reached 56.88%.
We cannot establish consistent superiority. In particular, results vary
substantially across repositories and an expanded profile changes what
Git may inspect. Keep the default on private work.

## Mean top-three hit rate by commit

| Group | Changes | Queries | 1.4 default | 1.6 default | 1.6 edited moves | 1.6 expanded | Repowise |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| C | 511 | 2937 | 53.68% | 53.55% | 54.85% | 56.39% | 56.12% |
| D | 755 | 4561 | 56.79% | 58.80% | 59.54% | 60.56% | 61.58% |
| E | 876 | 8016 | 54.90% | 56.39% | 57.38% | 58.44% | 52.82% |
| DE | 1631 | 12577 | 55.77% | 57.51% | 58.38% | 59.42% | 56.88% |

C replays the [earlier 511 changes](RELEASE_14.md). The expanded profile
went from 55.89% to 56.39%, narrowly above 56.12%. The default went from
53.68% to 53.55%. These edits were already known. D and E are two fresh,
disjoint groups of 12. DE pools those same groups, excluding C.
Each group has six single projects and six monorepos.

## Results and uncertainty

In brackets, paired 95% intervals for the difference from Repowise, in
percentage points. The first column averages over commits. The other
two average over queries, so large commits have more influence.

| Group | Mode | Top three | First suggestion | Answered |
| --- | --- | ---: | ---: | ---: |
| C | regular | 53.55% [-13.87, +3.73] | 43.41% [-9.18, +1.89] | 91.66% [-11.10, +3.21] |
| C | expanded | 56.39% [-12.00, +7.24] | 46.48% [-6.96, +5.57] | 96.15% [-3.43, +5.84] |
| C | repowise | 56.12% | 45.05% | 93.26% |
| D | regular | 58.80% [-14.98, +5.57] | 50.12% [-10.50, +11.86] | 86.95% [-15.87, +5.45] |
| D | expanded | 60.56% [-13.62, +6.83] | 52.09% [-8.77, +12.90] | 89.56% [-13.22, +7.21] |
| D | repowise | 61.58% | 47.45% | 88.95% |
| E | regular | 56.39% [+0.76, +7.21] | 37.87% [-6.08, +3.78] | 68.36% [-14.22, +2.23] |
| E | expanded | 58.44% [+2.39, +9.28] | 40.17% [-3.85, +5.95] | 72.58% [-9.84, +6.01] |
| E | repowise | 52.82% | 40.03% | 75.44% |
| DE | regular | 57.51% [-4.76, +4.97] | 42.32% [-5.34, +5.99] | 75.11% [-11.48, +1.74] |
| DE | expanded | 59.42% [-2.95, +6.76] | 44.49% [-3.17, +7.70] | 78.74% [-7.71, +4.69] |
| DE | repowise | 56.88% | 42.72% | 80.34% |

The roadmap requires all three lower bounds for the default to reach
−2 points for parity. An advantage requires positive lower bounds in
two independent rounds without regressions. Neither claim is warranted
here. The [paired bootstrap](paired.py) samples projects, then changes
within each project, 10,000 times with seed 130.

### How weighting affects the result

On D and E the default beat the reference on 16 of 24 projects by mean
top-three hit rate per commit. If each query has equal weight instead,
large changes contribute more observations and the order reverses.
These are the same 12,577 queries, including unanswered ones.

| Mode | Hits in the top three | Rate by query |
| --- | ---: | ---: |
| 1.4 default | 6,518 | 51.82% |
| 1.6 default | 6,880 | 54.70% |
| 1.6 expanded | 7,292 | 57.98% |
| Repowise 0.66.0 | 7,229 | 57.48% |

The expanded mode opts into extra inputs. The default remains the primary
comparison. To check the counts, run `python3 -B bench/compare/review16.py --sample DE --json` and divide each mode's `hit_at_3` by `queries`.

### Which changes drive the query gap?

| Eligible files | Commits | Queries | 1.4 hits | 1.6 hits | Expanded hits | Repowise hits | 1.6 minus Repowise |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 763 | 1526 | 928 | 933 | 939 | 879 | +54 |
| 3–5 | 511 | 1895 | 956 | 1004 | 1052 | 1061 | -57 |
| 6–10 | 180 | 1315 | 647 | 691 | 744 | 718 | -27 |
| 11–24 | 107 | 1689 | 885 | 954 | 1041 | 983 | -29 |
| 25–96 | 54 | 2444 | 1602 | 1693 | 1774 | 1589 | +104 |
| 97+ | 16 | 3708 | 1500 | 1605 | 1742 | 1999 | -394 |
| All | 1631 | 12577 | 6518 | 6880 | 7292 | 7229 | -349 |

These are top-three hit counts by the number of eligible modified JS/TS
files per held-out change, before DevCore's own path exclusions. This
number can differ from the full size Git sees during training.

Just 16 changes account for 3,708 queries. The default returned 394
fewer hits than the reference on those changes. Across the other 1,615
changes it returned 45 more. All changes remain in the primary comparison.
This breakdown is exploratory. The bins were chosen after scoring and
must not be used to claim a win on a new sample. Reproduce the table with
`python3 -B bench/compare/review16.py --by-size`.

### Where predictions break down

- On lodash, 113 of 205 focus paths counted per query were ineligible
  under the default policy. Another 25 had only filtered partners.
  DevCore scored 48.31% by commit versus 99.25% for Repowise.
  These misses stay in the denominator. No private-path rule was relaxed.
- On Mocha, 80 queries had no matching edit for the focus in the
  inspected history. Folder evidence requires a visible edit and cannot
  rescue those queries. In jsdom, the new default reached 49.7%
  compared with 46.0% previously and 36.8% for the reference.
- Suggestions are review leads. Shared edits can reflect mass formatting,
  migrations or releases. A hit does not demonstrate a dependency.

### All default queries on the fresh projects

| Outcome | Queries |
| --- | ---: |
| Companion found in the shortlist | 6880 |
| Focus excluded or all possible targets excluded | 1394 |
| No suggestion and no usable focus edit | 1162 |
| Other empty results | 624 |
| 1.6 returned suggestions and missed, 1.4 found a partner | 85 |
| 1.6 returned suggestions and missed, 1.4 also missed | 2432 |

The last two rows compare the 1.6 and 1.4 shortlists. The stored legacy
key `recurring-outside-top3` checks the 1.4 baseline in this run, which
can include name-based hints. These counts sum to 12577 by query. In lodash just
67 queries had both an admitted focus and an admitted target. The
default found a partner for 64 of them. The 138 policy misses are still
included above. Improving the ranker alone cannot recover those files.

## Reproduce

One query starts from one modified JS/TS file. Success means the first
three suggestions include another file modified in the same commit.
We split at a pinned first-parent boundary and only give the earlier
history to each engine. Among the next 200 first-parent commits we
skip merges and require two or more eligible modified files from the
training tree. No project code is executed. Empty answers count as misses.

[Freeze revisions](https://github.com/beta-tom2/albert-devcore/actions/runs/53129197791) ·
[Frozen ranking and manifest](https://github.com/beta-tom2/albert-devcore/commit/1eb9a3a5e8baa67d713daedaa6e12cc6a97db829) ·
[First execution](https://github.com/beta-tom2/albert-devcore/actions/runs/53129441235) ·
[Babel retry](https://github.com/beta-tom2/albert-devcore/actions/runs/53130044369) ·
[C replay](https://github.com/beta-tom2/albert-devcore/actions/runs/53129819595)

The reference indexer timed out on Babel at 180 seconds. We allowed up to
600 seconds with unchanged inputs and scoring. Project 24 was a parallel
reserve. The original 24 take precedence. No completed score is replaced.
The C replay checks each commit and previous default score before reusing
the corresponding stored Repowise measurements.

[Manifest](review-git16.json) · [C](replay-c16.jsonl) ·
[D](group-d-results.jsonl) · [E](group-e-results.jsonl)

Run the first two commands offline from the project root using Python 3.12.
The last command requires a disposable Linux environment with Git, Node.js 22,
Python 3.12, repowise==0.66.0 and public GitHub access. It prints a ROW per
project. Use separate jobs to parallelize indices if needed.

```sh
python3 -B bench/compare/review16.py
python3 -B bench/compare/review16.py --sample DE
python3 -B bench/compare/cohort.py --review16 --index-only $(seq 0 23)
```

In stored data, baseline is the earlier default, regular is 1.6,
moves includes edited renames, and expanded adds public names and sparse
leads. Only the last two allow local blob comparison. The Git-only
reference calls the installed GitIndexer directly, as in group C.
