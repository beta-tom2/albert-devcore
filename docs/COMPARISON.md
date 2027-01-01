# DevCore or Repowise for a code review?

Use the [DevCore portable CLI](PORTABLE.md) to decide which files to open
in a local checkout under a fixed byte limit. Use [Repowise][repo] when
you need to follow callers across several files, investigate changes that
often land together, or query recorded test coverage. Both can work locally
without a model key.

## One change, two questions

Suppose you edit `src/pricing.ts`. An unchanged file called
`tests/checkout.test.ts` contains `import {price} from "../src/pricing"`.
The names alone give no indication that the two belong together.

**What should I read next?** Run this from the DevCore directory against a
trusted Git checkout with the edit still present.

```sh
node devcore.mjs plan --project ../shop --changes --budget 8192 --json
node devcore.mjs plan --project ../shop --focus src/pricing.ts --budget 8192 --json
```

The first command starts with local edits. The second follows one file,
even on a clean checkout. Both can show `imports src/pricing.ts` in the
test's `reasons` and point to the import with `line`. Add `--no-links` to
see which suggestions depend on import detection.

Check `omittedForBudget` and `truncated` before using the plan.
The 8,192 bytes cover selected whole files. The command returns a plan
without copying their source into the output. A missing test could be over
budget, excluded, or connected through a path the planner cannot resolve.

**Which tests actually executed the changed lines?** For a committed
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
| Relationships | Task matches, Git edits, test filenames and direct relative imports in supported JS/TS files. An import may be unused. | [File and symbol graphs][graph] include evidence for links and support tracing callers. Dynamic calls can still be unresolved. |
| History | The plan reflects the files on disk. A deleted file has no readable content. | The [full history pass][history] weights files edited together by recency. Frequent co-edits can suggest a missing change even without an import. |
| Automation | Inspect versioned JSON in a script, or launch `node devcore.mjs mcp --project ../shop` for one read-only tool, `devcore_plan`, over stdio. | [MCP tools][mcp] can query symbols, decisions and change risk from the same index. |

This comparison covers the portable planner. The optional [Windows
toolkit](QUICKSTART_RU.md) has its own indexing and project memory.

## Comparing measurements

This is a source review of [Repowise at `4780c8a`][repo]. We did not run
a head-to-head benchmark. Repowise [reports several studies][methods],
including agent sessions. A smaller file list alone says little about
agent cost. On your own project, use the same checkout and tasks, record
which required files each tool found or missed, and count the bytes you
actually read. For agent costs, also measure tool calls, retries, model
tokens and caching under the same conditions.

[repo]: https://github.com/repowise-dev/repowise/tree/4780c8aaf66b6af2f10a48a13c2a276ce90902c6
[setup]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/docs/start/QUICKSTART.md
[graph]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/docs/layers/GRAPH.md
[tests]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/docs/layers/TEST_INTELLIGENCE.md
[selector]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/packages/cli/src/repowise/cli/commands/impacted_tests_cmd.py
[history]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/packages/core/src/repowise/core/ingestion/git_indexer/co_change.py
[mcp]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/docs/agent/MCP_TOOLS.md
[methods]: https://github.com/repowise-dev/repowise/blob/4780c8aaf66b6af2f10a48a13c2a276ce90902c6/docs/BENCHMARKS_METHODS.md
