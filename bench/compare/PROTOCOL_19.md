# DevCore 1.9 Git comparison protocol

Freeze the ranking, cohort runner, decision criteria and [manifest](review-git19.json)
before scoring L or M. Use the default CLI ranking and actual Repowise 0.66.0
GitIndexer in isolated training checkouts. Preserve 1.8 as the baseline.
Verify shortlist membership per query before computing any scores. Report
follow-edits and expanded options separately. No further tuning on L or M.

## Selection

[Screening](https://github.com/beta-tom2/albert-devcore/actions/runs/53148443986)
excluded earlier project lists and used revision metadata only. Use the latest
200 first-parent steps with at least 100 earlier commits. Require at least 15
eligible changes, at most 3,000 eligible paths, 3,000 queries and 2,200
distinct focus files. Take the first six individual projects and first six
monorepos in candidate order for L, then six more of each for M. Strata
describe sampling, not package guarantees. Retry a failed window once, then
use the next unused reserve in manifest order from its stratum and disclose
the replacement. Keep every completed result.

Use the 1.8 split and scoring rules. A non-merge change with two or more
modified regular JS/TS paths in the prefix inventory contributes one query
per such file. Its other eligible paths are targets. Both engines use a
fixed prefix. Excluded and unanswered queries count as misses.

J/K, H/I, F/G and MASS are development data (84 windows). For the selected
variant, reduce the score of name-only candidates to 10% when there are
fewer than two compact focus edits. Otherwise multiply the weight of an
opposite test/source role with a joint compact edit by 1.4. Compact means
at most five touched paths. Reorder only the admitted weighted shortlist.
Replay J/K and MASS separately and verify window, commit order, 1.8
per-commit scores and rare totals before reusing archived reference scores.

## Decisions

Keep the primary metric of mean top-three hit rate by commit. Report
query-weighted top-three hits, first hits and answers too. Measure first
hits versus 1.8 on all queries, with paired 95% intervals. Use paired
project and commit resampling (10,000 draws, seed 130). All intervals
are marginal and unadjusted. Report any regressions.

Require 12 projects and 300 eligible commits in each of L and M.
For parity against Repowise require all four lower bounds at least −2
percentage points in each cohort. Claim superiority across all four
only if every lower bound is positive separately in both cohorts.
Keep small (2–5 eligible files), mass (97+) and rare (at most two
ordinary training edits for an admitted focus) slices descriptive.
Do not infer speed from different query and lookup operations.
