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

## Amendment before scoring N and O

[The original candidate](https://github.com/beta-tom2/albert-devcore/commit/94f10322fb7a28bf2ba2d33b1200a95c07e36668)
lost 31 first hits on L/M, including 13 on changes of 2–5 eligible paths.
Archive these results and retire this candidate. L/M are now diagnostic.
Report the initial results and the replays separately.

Test exactly one replacement. Keep the 1.8 candidate set and reorder
only the weighted shortlist by doubling the weight of an already observed
co-edit with the same distinctive module name. Compare lower-case stems
after removing separators and test affixes, skipping generic names and the
existing test counterpart. Leave every fallback untouched. No new Git
options or additional reads. Keep 1.8 as the default if the replacement
fails to gain first hits on the combined new sample. Do not retune.

For the [new confirmation](confirm-git19.json), take the first six per
stratum for N, then the next six for O, then reserves. Use the same
screening limits and evaluation rules. Use the
[new metadata run](https://github.com/beta-tom2/albert-devcore/actions/runs/53149513958)
first, followed by eligible windows beyond the end of the earlier
manifest in original candidate order. Exclude prior manifests including
reserves. Drop redirected eslint/espree before scoring because its
training revision duplicates eslint/js. Require no overlap in evaluation
commits. A failed window with no reserve leaves a cohort incomplete.
Keep the same two independent parity and superiority checks on N and O.
Run L/M, J/K and MASS again as development replays with the original
1.8 and reference counts verified.

## Supplemental reader check

The Puppeteer window failed with the original reader on both attempts.
The first 3,001-record request returned 17,184,686 bytes against an
8 MiB command limit. There was no monorepo reserve. Keep O incomplete.
Do not score a partial history. Separately run that exact prefix and tip
with bounded Git log subdivision and identical ranking options. Apply
the repaired reader to both DevCore rankings. Report that comparison
separately from N/O. Never use the extra result to satisfy sample size,
parity, superiority or the default ranking decision.
