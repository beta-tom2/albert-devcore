# DevCore 1.8 Git comparison protocol

Freeze the ranking, cohort code, audit and manifests together before collecting
any 1.8 predictions outside the development set. Use the same CLI-visible
default shortlist for the main comparison. Testing a new weight on H, I or
MASS invalidates their status as unseen samples. Keep the 1.7 order as the
baseline. Compare with the GitIndexer in Repowise 0.66.0. Report moves and
expanded (moves, configuration names, sparse) separately. All earlier
samples, including F/G, are development data.

## Selection before scoring

[Candidate selection](https://github.com/beta-tom2/albert-devcore/actions/runs/53142990699)
used only revision metadata. Each window has 200 first-parent steps,
at least 100 earlier commits, at least eight eligible changes and at most
9,500 eligible paths, 5,500 queries and 2,200 distinct starting files.
Take only modified regular JS/TS paths in the prefix inventory using
`history.split`, skipping merges. Each qualifying change supplies one
query for each eligible file when at least two are present. Targets are
all its other eligible files. Both engines see only the fixed training
prefix, without rolling updates. An excluded or unanswered query is a miss.

- [H and I](review-git18.json) use the latest window. Take the first six
  individual projects and first six monorepos in candidate order for H,
  then the next six of each for I. If collection fails, retry the same
  inputs before taking the next unused reserve in manifest order for the
  same category. Disclose all replacements. Never drop a completed score.
- [MASS](mass-git18.json) is a separate stress test. Screen up to 12 disjoint
  windows per project, preferring the most changes with 97+ eligible files,
  then the newer window. For a bounded collection, take the first twelve
  qualifying projects with at most 2,500 eligible files in descending order of
  large change count, then candidate order. Keep all changes and report the
  97+ subset explicitly. Never pool these enriched projects with H or I.
- Replay the original 24 F/G windows. Verify 1.7 scores, rare counts and
  commit order before carrying over the original reference measurements.
  No development results count towards the confirmation criteria.

## Reporting

Primary metric is mean top-three hit rate by commit, giving all eligible
commits equal weight. Also give query-weighted rates for top-three, first
suggestion and answers. Use paired project and commit resampling (10,000
draws with seed 130). Report unadjusted marginal 95% intervals in percentage
points against the reference. For each fresh cohort require at least 12
projects, 300 eligible commits and all four lower bounds at or above −2
points for parity. Claim superiority on all four only if all four lower
bounds are positive in both H and I.

Report small changes (2–5 eligible files), mass edits (97+) and rare focus
files (zero to two ordinary training edits in the admitted default inventory)
separately. These slices are descriptive. All modes use the same starting
queries and same targets. Timing excludes fetching. The reference dictionary
lookup and a DevCore query are different operations and cannot establish
a speed advantage.
