# DevCore 1.11 · Default Git history protocol

Freeze the scoring rules, [project list](review-git111.json), collector
and ranker before comparing new repositories. Never tune on R or S.
Preserve incomplete or adverse results. This study covers only default
Git suggestions. The reference is Repowise 0.66.0 GitIndexer, pinned for
continuity with the previous studies.

## Sampling and denominator

[Screening](https://github.com/beta-tom2/albert-devcore/actions/runs/53193725827)
used metadata only. Exclude all earlier manifest projects, including
reserves and aliases identified by training or tip revision. Use the same
size criteria as [1.10](PROTOCOL_110.md) and 200 first-parent steps.
Use the first six qualifying candidates in each stratum for R, then
the next six for S. The next six in each stratum are reserves.
A monorepo has at least two package manifests under conventional workspace
roots. A single-project candidate can have subpackages. Retry an incomplete
measurement once on the same input. If still unavailable, select the next
unused reserve of the same stratum in manifest order. Report substitutions.
Keep incomplete cohorts if necessary.

Use the fixed training checkout for the whole window. Both tools get
separate copies of the prefix with the same eligible JS/TS inventory.
For each non-merge commit with at least two modified eligible files,
each file is a query and any of the other files is a valid target.
Count filtered and unanswered queries as misses. Each tool retains its
own normal filters and history bounds.

## Model and checks

Development explored [ranking](https://github.com/beta-tom2/albert-devcore/actions/runs/53193875939)
and [additional evidence](https://github.com/beta-tom2/albert-devcore/actions/runs/53194115393)
on previous J/K, L/M, N/O, P/Q and MASS histories. R and S are separate.
Keep every 1.10 suggestion in the same position. An observed single
co-edit of at most 96 paths can fill a vacancy if the other file has
at least two independent edits of at most 12 paths or a shared word in
the filename. Rank these by the existing co-edit weight. Last, consider
a peer with no pair in the candidate map if it shares a filename word,
has those two independent edits and matches the package scope. Rank by
ordinary activity. Never read additional paths or enable extra flags.

Check list length, order, uniqueness and path eligibility per query.
Compare the same default inventory against the versioned 1.10 algorithm.
The scanner and its exclusions stay unchanged. First hits can increase
only on newly answered queries. Report both improvements on all queries
and accuracy among these new answers. Replay 24 P/Q and 12 enriched
MASS histories separately. Require the previous scores, rare counts,
diagnostics and commit order before accepting archived reference values.

## Decision criteria

Primary metric is mean top-three hit rate by commit. Include query-level
top-three hits, first hits and answers. Report 2–5 file changes separately
with the first-hit difference against 1.10 and its interval. Also show
large changes (97+ eligible paths) and rare files (at most two ordinary
training edits to an eligible focus). The rare slice overlaps size groups.
Show the effect of removing one project at a time. Do not select projects
using this diagnostic.

Use 10,000 paired bootstrap draws, projects then commits, seed 130.
For small changes use only qualifying projects and commits. Report
unadjusted marginal 95% intervals in percentage points. Require 12 projects,
six in each stratum, and at least 300 commits per cohort. All four lower
bounds against Repowise must be at least −2 points for parity and strictly
positive for consistent superiority, in both R and S separately. Neither
the pooled estimate nor previous windows can override this rule.
