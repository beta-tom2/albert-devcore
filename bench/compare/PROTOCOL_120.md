# DevCore 1.20 · Recent work outside the shortlist

Freeze the ranking, project order, collector and decision rule before scoring
AO or AP. Development used the 672 earlier histories, including the 1,834
answered misses with an eligible target in single projects on 3–5 files
in AM and AN. The diagnostic [probe](https://github.com/beta-tom2/albert-devcore/actions/runs/53287801238)
replayed the 1.19 scores. We used anonymous counts to compare candidate
signals, including project splits. No model or new data source ships with the CLI.

## Sampling

Use the unused portion of the [earlier metadata](https://github.com/beta-tom2/albert-devcore/actions/runs/53234839979)
and two additional public [screens](https://github.com/beta-tom2/albert-devcore/actions/runs/53288058529)
[before scoring](https://github.com/beta-tom2/albert-devcore/actions/runs/53288543913).
The additional searches cover JS/TS projects across star, size and creation
date ranges, including TypeScript projects tagged monorepo. The screen
classifies the training tree by its package roots, irrespective of the tag.
This is a balanced study of public projects with enough history, not a
random sample of all development.

Exclude earlier project and reserve owners, repeated owner families, revisions
and conflicting test commits or boundaries. Order candidates by SHA-256 of
`AOAP120/` plus the case-folded slug. Each 200-step first-parent window needs
at least 12 qualifying changes and at most 3,200 queries, 2,200 distinct
focus paths and 3,000 training paths. No suggestion or exclusion rates enter
selection. Keep the 1.19 JS/TS inventory, time split and default filters.

Take 128 single projects and 128 monorepos per cohort. AO uses slots 0–255,
AP 256–511. A technical failure gets one retry on the same revision. Then
take the next of four reserves for that structure in slot order, AO before AP.
Retain all successful scores. Document any infrastructure repair and use the
same pins whenever the failure is on the collector side.

## Scoring and decision

For each query keep the first suggestion and list length of 1.19, allow at
most one explained substitution in slot two or three, and validate uniqueness
and admission. Run the same offline Repowise 0.66.0 Git index on the training
prefix. All queries count, including excluded focuses and hidden targets.
Recompute 672 earlier windows and verify the previous scores, rare paths and
eligibility counts. Trace the same requests through 1.18, 1.19 and 1.20 on
AM and AN. Report the single-project 3–5-file gains and losses separately.

Give every commit equal weight for the primary top-three measure. Also report
top three, first hits and answers per query. Use the paired two-stage project
and commit bootstrap with 10,000 draws and seed 130. Each cohort needs 256
projects balanced by structure and at least 300 commits. For parity all four
95% lower bounds must be at least −2 percentage points against Repowise.
For stability all four must exceed zero and all four leads must remain positive
after omitting any one project in each cohort. Both cohorts must pass separately.
Pooled data, subgroups, replays and ceilings are descriptive only. Multiple
isolated checkouts may share a runner. Timings are diagnostic.
