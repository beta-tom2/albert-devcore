# DevCore 1.7 Git comparison protocol

Freeze the ranking, this protocol, the two manifests and the scorer before
opening results from F or G. Prior groups including D and E are development
data. Keep F (0–11) and G (12–23) separate as well as pooled. Each starts
with six single projects and six monorepos. If a pinned window cannot be
scored after retry with unchanged inputs, take the next unused reserve in
the same category from index 24 onward, in original project order. Report
every substitution. Never replace a completed result. An empty answer is a
miss. Retain all eligible changes, including mass edits and excluded queries.

Use Git first-parent windows of 200 changes, skipping merges. For each
commit with at least two modified eligible JS/TS paths in the prefix tree,
use each as a query for another such path. Supply only the pinned prefix
to DevCore 1.6 and 1.7 and the Repowise 0.66.0 GitIndexer. Use the same
score function for every engine. Keep the 1.7 regular, move-aware and
expanded profiles separate. The primary comparison uses the regular profile.
Compare mean top-three hit rate by commit, top-three and first hit rates by
query and share of queries answered. Use 10,000 paired project/commit
bootstrap draws with seed 130. The lower 95% bound must reach -2 points
for all four measures for parity. Require at least 12 projects and 300
commits. A claim of superiority on every metric needs positive lower bounds
for all four in both fresh groups.

Report exploratory slices by project structure and eligible file count
(2, 3–5, 6–10, 11–24, 25–96, 97+). Rare queries use admitted focus files
with zero to two ordinary training edits under the default DevCore window.
All profiles see the same rare questions, including the same target lists.
No cutoffs change after scoring. Isolate time and memory observations from
the accuracy decision. No learned ranking weights or benchmark fixtures are
loaded at runtime.
