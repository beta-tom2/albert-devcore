# DevCore 1.15 · Small edits and first suggestions

Freeze [AE and AF](review-git115.json), the collector, ranking and
decision rules before scoring. Report all outcomes. Never tune on these
two sets. The question is whether default Git hints recover first hits
on edits of 2–5 files while protecting 97+ and existing top-three hits.

## Development

[Small edits](https://github.com/beta-tom2/albert-devcore/actions/runs/53217144650),
[alternate evidence](https://github.com/beta-tom2/albert-devcore/actions/runs/53217260307)
and [word guards](https://github.com/beta-tom2/albert-devcore/actions/runs/53217491522)
used historical windows only. The first two probes omitted a fully
filtered project. Include it in the formal replay. Disabling 1.14 sweep
ranking cost hundreds of first hits on mass edits. The word guard
protects evidence at both scales.

- After the 1.14 ranking compare every direct suggestion with the same
  leader. A shared distinctive basename word multiplies weight by 1.5
  if at least one joint change touched up to 12 paths and the candidate
  matches or exceeds the leader's counts of those short changes and
  separately of shared sweeps of 97–4096 paths. Stable ties.
- Fill vacancies last. Require either a single direct co-edit of at
  most 96 paths and three separate ordinary changes, or no direct
  co-edit, a shared word within the same package scope (including two
  unscoped paths) and two separate ordinary changes. Count only changes
  of up to 96 paths without the focus. Sum exp(−age/260) divided by
  the square root of the change size. Break ties by direct count and
  then path. Use only admitted paths and keep recurring pairs intact.
- Require all earlier suggestions within the original number of slots,
  no duplicates, self-suggestions or filtered entries. Record first
  and top-three gains and losses per commit before discarding paths.
  Fail on any lost top-three hit. Keep all filters and all queries in
  the primary denominator, including filtered and unanswered queries.
  No public names, tracked outputs, edited moves or sparse leads.
  Isolate training prefixes and never run project code.

## Independent comparison

Use the unused portion of the [metadata screen](https://github.com/beta-tom2/albert-devcore/actions/runs/53207946410).
Sort by SHA-256 of AEAF115/ followed by the case-folded repository
name. Exclude prior projects, owner families, revisions and test
commit IDs and repeats across cohorts. Use 200 first-parent steps,
at least 12 qualifying changes per project and the [previous bounds](FINAL_112.md).
Take 12 singles and 12 monorepos per cohort, AE first, then AF.
Reserve two per stratum. Retry a failed window once, then use the
next reserve in its stratum and disclose any substitutions.

Compare 1.15 and 1.14 with Repowise 0.66.0 GitIndexer. The primary metric
is top-three hit rate averaged by commit. The others are top-three hits,
first hits and answers by query. Report each cohort and their pool,
size slices, rare queries, project wins and losses and the effect of
omitting one project at a time overall, for 2–5 and for 97+. Count
modified files in the fixed JS/TS inventory when grouping test changes.
Never expose the future change or its size to either predictor.
Report first-hit changes and top-three rates versus 1.14, including
two and 3–5 files separately. Show filtering effects separately.

Use 10,000 paired bootstrap draws of projects then commits, seed 130.
Condition size slices on eligible projects and commits. Require AE and
AF independently to contain 24 projects (12 + 12) and at least 300
commits. For parity all four lower 95% bounds against Repowise must reach
−2 percentage points in each cohort. For consistent superiority all eight
must be strictly positive. Pooled scores, exploratory slices and replays
cannot replace either test. Rerun both references for all 240 historical
windows (ACAD, MEGA, AABB, XY, VW, TU, RS, PQ and MASS). Verify archived
revisions, commits, scores, rare subsets and eligibility counts.
