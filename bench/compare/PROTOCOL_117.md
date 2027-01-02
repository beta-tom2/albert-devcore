# DevCore 1.17 · Reconsidering the first three suggestions

Freeze this protocol, [project windows](review-git117.json), default
ranking and collector before scoring AI or AJ. Report both cohorts
regardless of outcome. Do not select weights or projects from fresh
results. The primary metric is top-three accuracy averaged over commits.
Report top-three hits, first hits and answers per query as well.

## Ranking

[Development](https://github.com/beta-tom2/albert-devcore/actions/runs/53226365196)
used 336 historical windows. We compared count, recency, local density,
path and role signals and different margins. All replays are descriptive.
Use 1.16 unchanged for histories under 70 commits and shortlists with
fewer than two direct suggestions. Leave recurring evidence and planning
alone. Keep only the existing scan's admitted paths.

Take the original direct shortlist in its 1.16 order, plus at most the
next seven direct votes before fallback suggestions. Use ordinary changes
(up to 96 paths) for the following counters. Age is the zero-based
position in the existing Git walk. A change counts at most once per file.

- R and L sum exp(−age/70) and exp(−age/330) over joint edits.
  A sums exp(−age/70) over edits of the candidate without the focus.
- U and F count joint edits with one and at most four other admitted
  files respectively. These density signals do not create exact pairs.
  The old exact-pair rule still checks raw size and excludes moves.
- S counts shared sweeps of 97–4096 paths. Let g(x) = ln(1+x).
  History score = 2(g(R)+g(L)+g(S)) + g(A)+g(U)+g(F).
- Locality adds one each for the same folder and the same named package.
  Naming adds one each for different source/test roles, identical stems,
  the unique test counterpart and a shared distinctive filename word.
  For first place add half locality plus naming to history. For entry
  into the list add locality plus twice naming instead.

A challenger needs two ordinary co-edits including at least one of up to
12 paths before filtering and at least the incumbent's sweep count.
Extra sweeps require at least as many joint edits of up to five paths.
Identical ordinary counts, R and A cannot break a tie through names alone.
Swap the original leader with the strongest qualifying member only when
the first-place score margin exceeds one. Compare the lower entry score
of the original second and third positions (second on a tie) with ranks
4–10. Skip replacement if that incumbent was promoted. Replace only this
one incumbent, only for a margin above two. Keep prior order on tied
challenger scores. No outsider may go straight to first place.

The collector rejects changes in list length or removal of the prior
leader, more than one replacement, an unexplained replacement, a new
leader outside the prior list, duplicate paths, self or excluded paths.
Record both gained and lost hits by query at one and three. Check the
same underlying 29 first hits lost on 2–5 files in AG and AH between
1.15 and 1.16. Report the individual returns separately from net change.

## Independent comparison

The [metadata screen](https://github.com/beta-tom2/albert-devcore/actions/runs/53226165013)
inspected training trees before prediction. Use the same structure proxy
as [1.16](PROTOCOL_116.md). A monorepo has at least two package manifests
in the specified workspace layouts. Keep previous labels on replays.
Sort by SHA-256 of AIAJ117/ followed by the case-folded repository name.
Exclude earlier projects, owner families, revisions and withheld commit
IDs. Fill AI then AJ with 12 single projects and 12 monorepos each.
Retry failed measurements once, then use and disclose the next of two
preselected reserves in the same stratum. Do not drop failures silently.

Withhold 200 first-parent steps per project with at least 12 qualifying
changes per window, using the [previous bounds](FINAL_112.md). Compare
default Git suggestions with 1.16 and Repowise 0.66.0 GitIndexer on
separate copies of the training prefix. Do not execute project code.
Keep every query including filtered and unanswered cases. No expanded
names, tracked outputs, edited moves or sparse leads. Change sizes for
evaluation count modified files in the fixed JS/TS inventory.

Use 10,000 paired project-then-commit bootstrap draws, seed 130.
Each cohort needs all 24 projects and at least 300 commits. For parity
all four lower 95% bounds against Repowise must reach −2 percentage
points in both cohorts. For stable superiority require all eight above
zero and all four leads to remain positive after omitting any one project
from each cohort. Show pooled scores, single projects, monorepos, 2–5,
pairs, 3–5, 97+, rare queries and the effects of exclusions. Check
changes against 1.16 in single projects on 2–5 files after removing the
largest contributor. Do not substitute any slice or replay for either
cohort. Rerun both references and check the archive for AGAH, AEAF,
ACAD, MEGA, AABB, XY, VW, TU, RS, PQ and MASS.
