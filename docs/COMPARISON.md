# DevCore or Repowise for a code review?

Both tools can work locally without a model key. DevCore builds a bounded
reading plan from a checkout. Repowise builds a reusable index. See the
[measured comparison](../bench/compare/README.md) for identical file queries,
two rounds of testing and the time-split co-edit experiment.

[The 1.3 comparison](../bench/compare/COHORT.md) includes two rounds on public
projects and separate results for short histories and monorepos. It scores
the standalone history command.

[The 1.4 comparison](../bench/compare/RELEASE_14.md) separates three Git
samples from synthetic route checks. It shows the default and optional
settings, errors, incomplete runs and the limits of each claim.

[The 1.5 comparison](../bench/compare/RELEASE_15.md) checks caller and
declaration lines across 675 generated examples. All ten differing results
share one Go package name. A separate direct-call check uses the TypeScript
compiler on the earlier DevCore source.

[The 1.6 Git comparison](../bench/compare/RELEASE_16.md) replays the
earlier 511 changes and adds two disjoint samples. The separate
[case-to-line check](../bench/compare/IMPACT_16.md) uses native coverage
and an uninstrumented full run on four controlled projects.

[The 1.7 report](../bench/compare/RELEASE_17.md) measures first and top-three
hits and answer coverage on 24 further projects. It includes a breakdown
for rare files, separate query and commit averages and both fresh groups.

[The 1.8 report](../bench/compare/RELEASE_18.md) separates 2–5 file changes
from larger ones. It compares two new groups, replays the prior study and
tests repositories deliberately selected for mass edits in a separate sample.

[The 1.9 report](../bench/compare/RELEASE_19.md) tests first-hit ranking
on two new groups. The collector checks that every query retains the 1.8
shortlist. A [separate Python study](../bench/compare/IMPACT_19.md) compares
DevCore with independent line events from two upstream test suites.
That study did not run the Repowise selector.

[The 1.10 report](../bench/compare/RELEASE_110.md) separates the private
default from explicit inclusion of tracked JS/TS output names. It checks
that no 1.9 suggestion disappears on any query, compares two new groups
and replays the prior windows, including 12 large-change projects.

[The 1.11 report](../bench/compare/RELEASE_111.md) uses the default
history settings throughout. It measures changes of two to five files,
checks every earlier suggestion at its original position, and separates
accuracy on newly answered queries from the rate across all queries.

[Version 1.12](../bench/compare/RELEASE_112.md) measures first-hit
gains and losses on individual queries. On two-file changes the final
version gained three first hits and lost two against 1.11 on independent
projects. The report retains the earlier candidate and shows why we
dropped its added recency boost.

[Version 1.13](../bench/compare/RELEASE_113.md) compares 48 new projects.
On changes to 3–5 eligible files DevCore led on four pooled point
estimates. Across all sizes it led on three. Repowise led by 55 first
hits overall. DevCore cleared all four thresholds for superiority in
AB and none in AA. The project groups give different answers, so this
comparison cannot establish a consistent lead.

[Version 1.14](../bench/compare/RELEASE_114.md) compares 20,802 queries
from 48 fresh JS/TS projects. DevCore had 10,717 correct first suggestions
and Repowise 0.66.0 had 9,165. The pooled gaps for all four measures
remained positive after removing any single project. In group AC, the
95% interval for the top-three gap by commit ran from −1.73 to +7.12
percentage points. This leaves consistent superiority unproven. Against
1.13, the new version gained 97 first hits on large changes and lost
19 on two to five files. All filtered queries still count.

[Version 1.15](../bench/compare/RELEASE_115.md) compares 17,870 queries
from another 48 projects. The pooled top-three gap was +0.70 percentage
points by query and −3.26 by commit. A large change supplies more queries
but counts as one commit. Repowise 0.66.0 scored 9,403 first hits against
9,367 for DevCore. The 97+ slice favored DevCore on all four estimates,
while 2–5 files favored Repowise on all four. Neither cohort cleared
parity. The comparison includes every filtered query.

[Version 1.16](../bench/compare/RELEASE_116.md) adds two independent
groups of 24 projects each. DevCore led Repowise 0.66.0 by 272 first
hits in 16,883 queries. The margin was +486 in monorepos and −214 in
single projects. In single projects DevCore led by 95 when the focus
and at least one correct peer passed its filters. Repowise got 309
additional first hits on the excluded cases. All queries count.
Repowise led on the primary top-three rate per commit by 0.43 points.
Both cohorts missed the parity threshold.

[Version 1.17](../bench/compare/RELEASE_117.md) led on all four pooled
estimates over 18,791 queries. AJ passed the stability check. In AI the
top-three rate per commit trailed by 2.95 percentage points and all four
intervals included zero. On 2–5 files, DevCore led by 76 first hits
overall but trailed by 102 in single projects. Repowise scored 195 first
hits on queries in that subset where DevCore excluded the focus or all
correct peers. The comparison keeps those misses.

[Version 1.18](../bench/compare/RELEASE_118.md) added 104 first hits
over 1.17 on 33,124 new queries. It led Repowise on the three per-query
measures. With equal weight per commit, Repowise led the top-three
metric by 0.14 points. AK and AL both missed the parity gate. On pairs,
DevCore led by 38 first hits overall and trailed by 125 in single
projects. These gaps include all requests blocked by the filters.

[The 1.19 Git study](../bench/compare/RELEASE_119.md) tests 192 new
projects and replays 480 earlier windows. Giving each commit equal
weight, DevCore scored 54.50% in the top three against 51.97% for
Repowise 0.66.0. On changes to 3–5 files in single projects Repowise
led 56.07% to 51.23%. Both fresh cohorts passed parity. A stable lead
on all four measures remains unproven.

[The 1.20 Git study](../bench/compare/RELEASE_120.md) compares 512 fresh
projects and rechecks 672 earlier histories. DevCore gained 1,215 top-three
hits over 1.19 while keeping the first suggestion and list length. It led
Repowise 0.66.0 on all four estimates in both fresh cohorts. The 95% intervals
for top three per commit still include zero. On 3–5 files in single projects
Repowise led by 2.28 percentage points per commit.

## One change, two questions

Suppose you edit `src/pricing.ts`. An unchanged file called
`tests/checkout.test.ts` contains `import {price} from "../src/pricing"`.
The names alone give no indication that the two belong together.

**What should I read next?** Run this from the DevCore directory against a
trusted Git checkout with the edit still present.

```sh
node devcore.mjs plan --project ../shop --changes --budget 8192 --json
node devcore.mjs plan --project ../shop --focus src/pricing.ts --budget 8192 --depth 4 --history --json
```

The first command starts with local edits. The second follows one file,
even on a clean checkout. Both can show `imports src/pricing.ts` in the
test's `reasons` and point to the import with `line`. Add `--no-links` to
see which suggestions depend on import detection.

Check `omittedForBudget` and `truncated` before using the plan.
The 8,192 bytes cover selected whole files. The command returns a plan
without copying their source into the output. A missing test could be over
budget, excluded, or connected through a path the planner cannot resolve.

**Which tests actually executed the changed lines?** DevCore 1.6 accepts
[per-test recordings](IMPACT.md). Use `impact` with `--last-commit` or
`--base` on one or more clean source files, or specify current line numbers.
Use `--cases` for isolated test runs and `--recording` to compare with
previously captured inputs.
For a committed
change in an indexed checkout, Repowise can use
`repowise impacted-tests main...HEAD` with a [per-test coverage map][tests].
A file-level coverage percentage alone cannot answer this question.
Its [test selector][selector] distinguishes recorded execution from
graph-based suggestions and filename guesses. Check that the coverage
report matches the code under review.

## Operating tradeoffs

| Decision | DevCore portable planner | Repowise |
| --- | --- | --- |
| Setup | Node.js 20+ and Git. Each invocation scans eligible files afresh, with no persistent DevCore index. | Python 3.11+ and Git. [Build an index][setup] and keep it current for repeated queries. |
| Relationships | [File links](IMPORTS.md) with up to eight hops and [optional call tracing](GRAPH.md). Import bindings and simple scopes in selected languages. Name fallback can miss overloads or match an unrelated receiver. | [File and symbol graphs][graph] include evidence for links and support tracing callers. Dynamic calls can still be unresolved. |
| History | Repeated joint edits with age and commit-width weighting. A separate history command works from names. Exact Git moves keep prior evidence. | The [full history pass][history] weights files edited together by recency. Frequent co-edits can suggest a missing change even without an import. |
| Automation | Inspect versioned JSON in a script, or launch `node devcore.mjs mcp --project ../shop` for one read-only tool, `devcore_plan`, over stdio. | [MCP tools][mcp] can query symbols, decisions and change risk from the same index. |

DevCore 1.2 follows selected [HTTP requests](SERVICES.md) between up to
five local roots. It extracts simple data-store references inside a handler.
Repowise supports a wider set of frameworks and a persistent workspace index.
The optional [DevCore parser](SYMBOLS.md) has smoke tests for 41 grammars
including dialects. This count cannot establish language-wide equivalence.

See [nine Git histories and a shared coverage recording](../bench/compare/FIELD.md).
The [roadmap](ROADMAP_RU.md) sets separate targets for all four areas.

## Comparing measurements

The [reproduction kit](../bench/compare/README.md) pins Repowise 0.66.0.
Its file-level import table, rather than all possible symbol queries,
is compared to DevCore's default graph with depth four. The history
experiment ranks directly from Git evidence on both sides. No AI model
was used to score results. Agent cost, latency and ranking quality on
your own repositories remain open questions. See also [Repowise's methods][methods].

[repo]: https://github.com/repowise-dev/repowise/tree/4780c8aaf66b6af2f10a48a13c2a276ce90902c6
[setup]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/docs/start/QUICKSTART.md
[graph]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/docs/layers/GRAPH.md
[tests]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/docs/layers/TEST_INTELLIGENCE.md
[selector]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/packages/cli/src/repowise/cli/commands/impacted_tests_cmd.py
[history]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/packages/core/src/repowise/core/ingestion/git_indexer/co_change.py
[mcp]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/docs/agent/MCP_TOOLS.md
[methods]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/docs/BENCHMARKS_METHODS.md
