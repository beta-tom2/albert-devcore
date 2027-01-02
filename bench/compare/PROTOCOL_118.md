# 1.18 Git history evaluation

Freeze the ranking, cohort collector and review-git118.json together before running either new cohort.
Use DevCore defaults, the 1.17 profile and the offline Git index from Repowise 0.66.0 on the same
training revision. Keep the 1.17 inventory, history budget, exclusions, labels and denominators.
A filtered focus still counts. Validate the admitted paths, unchanged list length and presence of the
previous first suggestion on every query. A new leader must already have been listed in 1.17.
At most one outside path may enter, with an explanation.

## Selection

Development uses only the 384 old windows, including AI and AJ. The
[metadata screen](https://github.com/beta-tom2/albert-devcore/actions/runs/53234839979)
used no rankings. Order eligible slugs by SHA-256 of `AKAL118/` followed by the case-folded slug.
Exclude historical owner families and colliding revisions, then take the first eligible window
per owner. Keep a 200-step first-parent window with 12 or more eligible multi-file changes,
at most 3,200 queries and the same JS/TS scope as 1.17.

Each cohort contains 24 single projects followed by 24 monorepos. AK uses indices 0–47 and
AL uses 48–95. For a technical failure, retry the same pin once. Then use the next reserve
of the same structure in manifest order, processing AK before AL in index order.
There are four reserves per structure. Never replace a measured result because of its score.
If a collector defect affects a run, fix and document it and rerun the affected measurements
without changing the ranking or selection.

## Decision

Use the previous paired two-stage bootstrap with 10,000 draws and seed 130. The primary metric
is top-three hit rate averaged equally over commits. The other three are top-three hits, first
hits and nonempty answers per query. Test each independent cohort against Repowise.
Retain the existing parity gate including the −2 percentage point margin, 48 projects and
at least 300 commits. For stable superiority require both cohorts to pass, all four paired
95% lower bounds strictly above zero in each cohort, and all four point differences to stay
positive after dropping any one project in that cohort.

Report both cohorts, pooled results, ordinary repositories and pairs even on failure. Separate
gains from losses against 1.17. Recheck all old windows including Repowise and the eligibility
counts, and trace the 1.16 → 1.17 → 1.18 first hits on AI and AJ. Neither replays, slices,
privacy ceilings nor pooled estimates count toward the decision.
