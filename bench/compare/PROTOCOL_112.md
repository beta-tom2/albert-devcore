# DevCore 1.12 · Two-file edits with default Git settings

Freeze this protocol, [project order](review-git112.json), ranker and
collector before scoring V or W. Preserve adverse results. This is a
comparison of Git history suggestions, with Repowise 0.66.0 GitIndexer
as the fixed reference and DevCore 1.11 as the previous default.

## Hypothesis and measurement

An existing co-edit can be especially useful if the two names share a
word or the pair changed together recently without other files. The
release question is whether 1.12 gains first hits over 1.11 specifically
on commits with **two eligible modified JS/TS files**. Report the first-hit
difference, its paired interval, and absolute gains and losses. These test
commits can also include changes outside the benchmark inventory. During
training, an exact pair requires exactly two Git changes with both paths
admitted and no rename. Filtering a third change cannot create a pair.

[Development](https://github.com/beta-tom2/albert-devcore/actions/runs/53198524192)
used 156 prior project windows. A [second comparison](https://github.com/beta-tom2/albert-devcore/actions/runs/53198730384)
used 84 of these. In the existing direct shortlist multiply weight by
1 + 2 for a shared filename word in a joint edit of at most 12 paths,
plus half the sum of exp(−age/260) for exact pairs. Here age is distance
in the Git log. Ties keep the earlier order. A remaining vacancy may
also take a path shared in both an ordinary edit (up to 96 paths) and
a separate sweep (97–4096). Rank this fallback by ordinary activity.
The two histories must be distinct even at the 97–200 path overlap.
Never enable optional filters, moves or sparse leads. Preserve prior
shortlist membership, path eligibility and uniqueness on every query.

## Selection and decision criteria

[Metadata screening](https://github.com/beta-tom2/albert-devcore/actions/runs/53198569932)
uses the [1.11 final rules](FINAL_111.md) and its [original protocol](PROTOCOL_111.md).
Skip previous projects, reserves and repeated revisions. Pick six qualifying
single projects and six monorepos for V, repeat for W, then keep up to six
reserves per stratum. Use distinct owners across all 36 slots. Retry an
incomplete window once before taking the next unused reserve in the same
stratum. Report all substitutions. Keep both tools on isolated training
prefixes throughout the 200 first-parent steps. Keep filtered and unanswered
queries in the denominator. Never execute code from a target project.

The primary comparison with Repowise remains top-three hit rate averaged
by commit. Also measure top-three hits, first hits and answers by query.
Show V, W and the pooled sample, change sizes including 2, 3–5, 2–5 and
97+, rare queries, and leave-one-project-out sensitivity. Use 10,000 paired
bootstrap draws by project then commit, seed 130, marginal 95% intervals.
For a size slice draw only from projects and commits in that slice.
Require 12 projects (6+6) and 300 commits per cohort. All four lower
bounds in both V and W must reach −2 points for parity and exceed zero
for consistent superiority. Pooled point estimates cannot pass these tests.

Report T/U, R/S, P/Q and MASS separately as development replays. Require
identical revisions, commits, 1.11 scores, diagnostics and rare subsets
before using archived reference scores. Check first-hit transitions against
the stored totals. No first-hit gain can justify removing a previous
suggestion. These replays cannot decide either independent comparison.
