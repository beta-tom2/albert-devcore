# DevCore 1.13 · Groups of three to five files

Freeze the ranking, collector, [projects in order](review-git113.json)
and decision criteria together before scoring AA or AB. No changes to the
ranking or project selection after seeing results. Publish both cohorts,
including any losses. The comparison covers default Git suggestions only.

## Product question

Can evidence from different change sizes improve the first suggestion on
3–5 modified files in the fixed JavaScript and TypeScript inventory? Report
first hits gained and lost against 1.12, paired differences and marginal
95% intervals. Also report two files, 2–5 files and all changes. The test
commit can include other files. Its size is never an input to prediction.

[Ranking experiments](https://github.com/beta-tom2/albert-devcore/actions/runs/53203614448)
and [vacancies](https://github.com/beta-tom2/albert-devcore/actions/runs/53203570317)
used only prior windows. A large gain confined to one project is weak
evidence. Prefer a bounded adjustment with gains across projects and
separate support, including on pairs. Recheck all 132 previous windows
(XY, VW, TU, RS, PQ and MASS) separately. Match revisions, held-out
commits, 1.12 counts, diagnostics and rare subsets against their archives
before reusing Repowise scores. Replays are development evidence.

## Frozen rules

- Start from the direct 1.12 shortlist. Double a candidate's weight once
  if it has at least as many joint edits as the current leader, at least
  one 3–5 path co-edit and at least one co-edit outside that band. Freeze
  the leader before comparison and keep the previous order for ties.
- A group requires at least three admitted files. Use the existing Git
  change count before exclusions for size, so hiding paths cannot shrink
  a large edit into the band. Pure renames do not count as edits.
- Only after preserving all previous suggestions, fill empty slots with
  one-off peers from a group edit of up to 12 paths in the same explicitly
  named package. Rank by existing co-edit weight. Never change recurring
  evidence. Verify prior membership, no duplicates, at most three paths,
  no self-suggestion and identical path eligibility on every query.
- Keep default privacy filters. No public names, tracked outputs, edited
  moves or sparse leads. Neither engine sees held-out history. Use isolated
  training prefixes. Do not execute code from the projects being measured.
  Filtered and unanswered queries remain in the denominator.

## Independent comparison

[Metadata-only screening](https://github.com/beta-tom2/albert-devcore/actions/runs/53203610176)
uses the first 12 eligible single projects and 12 monorepos for AA, then
the next 12 of each for AB. Reserve up to six per stratum. Exclude prior
projects, reserves, revisions and owner families. Use 200 first-parent
steps, at least 12 qualifying changes per project and the same bounds as
[1.12](FINAL_112.md). Retry a failed window once, then use the next unused
reserve in the same stratum. Identify any substitutions.

Compare 1.13 and 1.12 with Repowise 0.66.0 GitIndexer. The primary metric
is top-three hit rate averaged by commit. The others are top-three hits,
first hits and answers by query. Report each cohort and their pooled
sample, size slices including 97+, rare queries, project wins and losses,
and leave-one-project-out gaps overall and for 3–5 files.

Use 10,000 paired bootstrap draws of projects then commits, seed 130.
Condition size slices on eligible projects and commits. Require both AA
and AB independently to contain 24 projects (12 + 12) and at least 300
commits. For parity all four lower 95% bounds against Repowise must reach
−2 percentage points in each cohort. For consistent superiority all eight
must be strictly positive. Pooled scores, exploratory slices and replays
cannot replace either test.
