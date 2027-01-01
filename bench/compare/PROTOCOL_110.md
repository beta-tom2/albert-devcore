# DevCore 1.10 · Git comparison protocol

Freeze the ranking, manifest and scoring code before measuring new projects.
Compare the default standalone history command against the 1.9 default
and the actual Repowise 0.66.0 GitIndexer from the 1.9 study. Hold the
training revision fixed throughout each evaluation window. Never tune
the algorithm on P or Q. Retain all completed measurements.

## Selection and windows

[Metadata-only screening](https://github.com/beta-tom2/albert-devcore/actions/runs/53152611512)
used the latest 200 first-parent steps with at least 100 earlier commits,
at least 12 qualifying changes and at most 3,000 eligible paths, 3,200
queries and 2,200 distinct starting files. Exclude prior manifests,
including their reserves, and aliased training or tip revisions. Use
[the manifest](review-git110.json) in candidate order. Take the first
six projects in the single-project stratum and the first six in the
monorepo stratum for P, then the next six of each for Q. Labels describe
sampling. Monorepos need at least two package manifests under conventional
workspace roots. A single-project candidate may still contain subpackages.

Retry an incomplete measurement once on the same input. If still unavailable,
take the first unused reserve of the same stratum in manifest order. Disclose
every replacement. Missing reserves leave the cohort incomplete.

Use the 1.9 Git split. Each eligible file in a non-merge change with two
or more modified regular JS/TS paths in the prefix inventory contributes
one query. All other eligible paths in that change are valid answers.
Excluded or unanswered queries count as misses.

## Ranking and privacy

[Development experiments](https://github.com/beta-tom2/albert-devcore/actions/runs/53152783523)
used J/K, L/M, F/G and MASS. Earlier projects, including N/O, are ineligible
for confirmation. Prioritize a matching extension for existing co-edits
(1.6 times the score) and a recent shared sweep of 97–4,096 paths (one
plus exp of minus age in commits divided by 320). Reorder only existing
weighted candidates. In slots still empty after the 1.9 fallbacks, allow
siblings in the same non-root folder with a shared sweep and separate
ordinary activity. Verify per query that every 1.9 suggestion survives.
Verify the default still excludes the same starting paths and targets.

Report edited renames, the earlier expanded profile and the new
`--tracked-outputs` profile separately. Outputs enables selected tracked
JS/TS names in dist, bin or build. It never enables configuration names or
edited rename detection. No additional paths are admitted by default.
Use the same rare subset for all profiles, with at most two ordinary
training edits to the admitted default focus.

Replay the 24 N/O projects including the separately recovered Puppeteer
window and the 12 enriched MASS histories. Check the original 1.9 scores,
diagnostics, rare counts and held-out order before using archived reference
figures. Do not pool any replay with the new results.

## Decision criteria

Primary metric is mean top-three hit rate by commit. Also measure
query-weighted first hits, top-three hits and answers. Use 10,000 paired
project-then-commit resamples with seed 130 and unadjusted marginal 95%
intervals. Report first-hit differences versus 1.9, and all four measures
against Repowise. Describe small (2–5 eligible files), mass (97+) and
rare slices separately, including losses.

Require 12 projects and at least 300 commits in each of P and Q. For
parity each of the four default lower bounds must be at least −2 percentage
points in both cohorts. For consistent superiority every lower bound must
be positive in both. Optional modes and pooled estimates do not decide
the comparison. This study covers only Git suggestions.
