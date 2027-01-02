# DevCore 1.16 · Source and test pairs in single projects

Freeze the ranking, collector, [AG and AH histories](review-git116.json)
and decision rules before scoring. Report all outcomes. Never tune on
AG or AH. Measure first suggestions and top-three accuracy per commit
in single projects, especially on 2–5 files. Check monorepos and 97+
separately. Keep default privacy and the original top-three membership.

## Ranking rules

[Development](https://github.com/beta-tom2/albert-devcore/actions/runs/53221898140)
used only the 288 historical windows. We explored short edits, frequency,
test naming, time decay, sweep guards and fallback evidence. Choosing
rules on these projects makes all replays descriptive.

After 1.15 ranking, compare all direct suggestions to one fixed leader.
Keep ties stable. The two multipliers can apply together.

- Double the weight of an apparent source/test counterpart if it has
  at least one exact two-path edit with the focus, no fewer such edits
  than the leader and strictly fewer separate changes without the focus.
  Count separate changes up to 96 paths. Recognize tests by path
  conventions only. For exact pairs use the Git change size before
  filtering and reject moves. A hidden third path cannot make a pair.
- Multiply by 1.5 for a distinct shared basename word with positive
  direct history at least as frequent as the leader. Require support
  from a short joint edit (up to 12 paths), a shared sweep (97–4096)
  or a separate ordinary edit. The direct count includes changes of
  up to 200 paths, so the counts can overlap.
- Only after all previous suggestions, fill vacancies across package
  scopes. Require one shared sweep and at least three independent edits
  of up to 12 paths without the focus, or two or more sweeps and at
  least two such edits. Sum exp(−age/260) divided by the square root
  of size for these independent edits. Break ties by direct count and
  path. Never promote these leads to recurring pairs.

Reject any lost top-three hit, displaced prior suggestion, duplicate,
self suggestion or excluded path. Keep filtered and unanswered queries
in every primary denominator. No expanded names, tracked outputs,
edited moves or sparse leads. Isolate training prefixes and never run
project code or expose future changes to either predictor.

## Independent comparison

Use unused projects from the [prior screen](https://github.com/beta-tom2/albert-devcore/actions/runs/53207946410),
[additional metadata](https://github.com/beta-tom2/albert-devcore/actions/runs/53221753501)
and [structure check](https://github.com/beta-tom2/albert-devcore/actions/runs/53221907826).
On the training tree classify a monorepo by at least two package.json
files one directory below packages, libs, modules, projects, plugins,
integrations, clients or workspaces, allowing one optional parent
directory above that root. Other eligible projects are singles. This
is a structural proxy. Keep prior labels unchanged on replays.

Order by SHA-256 of AGAH116/ followed by the case-folded repository
name. Exclude prior projects, owner families, revisions, withheld
commit IDs and repeats across cohorts. Use 200 first-parent steps,
at least 12 qualifying changes per project and the [previous bounds](FINAL_112.md).
Take 12 singles and 12 monorepos per cohort, AG first, then AH.
Reserve two per stratum. Retry a failed window once, then use the
next reserve in its stratum and disclose any substitutions.

Compare 1.16 and 1.15 with Repowise 0.66.0 GitIndexer. The primary metric
is top-three hit rate averaged by commit. The others are top-three hits,
first hits and answers by query. Report each cohort and their pool,
size slices, rare queries, project wins and losses and the effect of
omitting one project at a time overall, for 2–5 and for 97+. Count
modified files in the fixed JS/TS inventory for test change sizes.
Report first-hit changes, top-three rates versus 1.15 and filtering
effects by structure. Mark empty slices unavailable. Separately count
how many individual 1.13 hits lost in 1.14 on AC/AD return in 1.16.

Use 10,000 paired bootstrap draws of projects then commits, seed 130.
Condition size slices on eligible projects and commits. Require AG and
AH independently to contain 24 projects (12 + 12) and at least 300
commits. For parity all four lower 95% bounds against Repowise must reach
−2 percentage points in each cohort. For consistent superiority all eight
must be strictly positive. Pooled scores, exploratory slices and replays
cannot replace either test. Rerun both references for all 288 historical
windows (AEAF, ACAD, MEGA, AABB, XY, VW, TU, RS, PQ and MASS). Verify
archived revisions, commits, scores, rare subsets and eligibility counts.
