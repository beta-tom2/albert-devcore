# DevCore 1.14 · Repeated mass changes and the first suggestion

Freeze the ranking, collector, [regular histories](review-git114.json),
[stress histories](mass-git114.json) and decision rules together before
scoring. Publish all results, including losses. Do not select another
rule on AC, AD or MEGA. This comparison covers default Git suggestions.

## Product question

Does repeated participation in large edits improve the first suggestion
for changes of 97 or more files and overall? Report first hits gained
and lost vs 1.13, paired differences and marginal 95% intervals. Check
two, 3–5 and 2–5 files separately. The test size counts modified files
in the fixed JS/TS inventory. The future change is never available to
either predictor.

[Ranking](https://github.com/beta-tom2/albert-devcore/actions/runs/53207816285),
[vacancies](https://github.com/beta-tom2/albert-devcore/actions/runs/53207890277)
and [protection for small edits](https://github.com/beta-tom2/albert-devcore/actions/runs/53208116055)
used only previous windows. A more aggressive boost gained more mass
hits at a higher cost on short edits. Recheck all 180 previous windows
(AABB, XY, VW, TU, RS, PQ and MASS) separately. Rerun Repowise and check
the archived revisions, held-out commits, scores and rare subsets for
both references. Replays are development evidence.

## Frozen rules

- Within the direct 1.13 shortlist, count shared 97–4096 path edits
  once per commit using the existing focus row. With at least two such
  edits and at least as many joint edits of up to five paths as the
  previous leader, multiply weight by one plus the sweep count. Compare
  every candidate with the same leader. Keep prior order for ties.
- Fill vacancies last. Require a shared whole, distinctive filename word
  and a shared sweep plus either separate activity up to 96 paths or a
  second shared sweep. Sort by ordinary activity, sweep count, then path.
- Keep prior membership and recurring evidence. Check for duplicates,
  self-suggestions, more than three entries or changes to path eligibility.
  Keep default filters. No public names, tracked outputs, edited moves
  or sparse leads. Isolate training prefixes. Do not run project code.
  Include filtered and unanswered queries in every main denominator.
  Separately count reference first hits where the focus or all targets
  are filtered. Never report that subset as the main comparison.

## Independent comparison

[Metadata screen](https://github.com/beta-tom2/albert-devcore/actions/runs/53207946410)
orders eligible projects within each stratum by SHA-256 of ACAD114/
followed by the case-folded repository name. Exclude prior projects,
owner families, boundaries and held-out commit IDs, also across new
samples. Use 200 first-parent steps and at least 12 qualifying changes
per project under the [previous bounds](FINAL_112.md). Take 12 singles
and 12 monorepos for AC, then as many for AD. Set aside six reserves per
stratum. Retry a failed window once, then use the next unused reserve in
its stratum. Disclose substitutions. Select the next 12 eligible projects
with a 97+ change across both strata for MEGA. Keep them separate.

Compare 1.14 and 1.13 with Repowise 0.66.0 GitIndexer. The primary metric
is top-three hit rate averaged by commit. The others are top-three hits,
first hits and answers by query. Report each cohort and their pool,
size slices, rare queries, project wins and losses and the effect of
omitting one project at a time overall and for 97+ files.

Use 10,000 paired bootstrap draws of projects then commits, seed 130.
Condition size slices on eligible projects and commits. Require AC and
AD independently to contain 24 projects (12 + 12) and at least 300
commits. For parity all four lower 95% bounds against Repowise must reach
−2 percentage points in each cohort. For consistent superiority all eight
must be strictly positive. Pooled scores, exploratory slices, stress tests
and replays cannot replace either test.
