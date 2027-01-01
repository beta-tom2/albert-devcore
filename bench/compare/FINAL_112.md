# DevCore 1.12 · Independent confirmation on X and Y

The [first candidate](https://github.com/beta-tom2/albert-devcore/commit/854547f2e7034d230d20d7362e1e16ff0103ce03)
lost 87 first hits against 1.11 on V/W, including one on two-file changes.
Preserve the complete [first comparison](PROTOCOL_112.md) with its own
results. V/W now belongs to development. After this revision, freeze the
ranking and do not select further candidates or groups based on scores.

## Ranking change

The original model let a handful of recent edits override a long history
with another file. [Development on 108 earlier windows](https://github.com/beta-tom2/albert-devcore/actions/runs/53199674145)
compared stricter criteria. Remove the added recency multiplier. Keep
the initial direct shortlist and freeze its leader. Only when the leader
has a recorded joint edit can a file earn a 1.5 multiplier. Require all
three conditions.

- A whole word shared with the focus filename, using the existing matcher.
- A joint change of at most 12 paths.
- At least as many joint edits as the original leader.

Use stable sorting. Other suggestions can fill spare slots only. Keep the
separate ordinary co-edit plus sweep fallback and all default exclusions.
The earlier experiment is available only through the benchmark profile.

## Evaluation

Apply the [same metrics and criteria](PROTOCOL_112.md) to [X and Y](confirm-git112.json).
[Screening](https://github.com/beta-tom2/albert-devcore/actions/runs/53199768517)
used metadata only and excluded previous projects, reserves and repeated
revisions. Keep the first six qualifying single projects and six monorepos
per group with distinct owners. Retry incomplete windows once, then take
the next eligible same-stratum reserve. Report substitutions and losses.

Compare both releases with the same Repowise 0.66.0 Git indexer. Keep all
queries including filtered paths. Report paired first-hit gains and losses
versus 1.11 for two files, 2–5 files and all changes. The primary metric
against Repowise remains top-three accuracy averaged by commit. For each
of X and Y require at least 300 commits, 12 projects and four lower bounds
of at least −2 points for parity. All four must exceed zero in both groups
for consistent superiority. Use 10,000 paired project and commit draws,
seed 130. Pooled scores and the separate V/W, T/U, R/S, P/Q and MASS
replays cannot replace either cohort. No post-selection by project.
