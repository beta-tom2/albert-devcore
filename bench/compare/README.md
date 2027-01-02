# Comparing file discovery on the same small Git project

[1.20 recent work outside the list](RELEASE_120.md) · [Frozen rules](PROTOCOL_120.md) · [Offline analysis](review120.py)

[1.19 alternatives in the top three](RELEASE_119.md) · [Frozen rules](PROTOCOL_119.md) · [Offline analysis](review119.py)

[1.18 pairs and single projects](RELEASE_118.md) · [Frozen rules](PROTOCOL_118.md) · [Offline analysis](review118.py)

[1.17 recent co-edits and the top three](RELEASE_117.md) · [Frozen rules](PROTOCOL_117.md) · [Offline analysis](review117.py)

[1.16 single projects and exact test pairs](RELEASE_116.md) · [Frozen rules](PROTOCOL_116.md) · [Offline analysis](review116.py)

[1.15 small edits and first suggestions](RELEASE_115.md) · [Frozen rules](PROTOCOL_115.md) · [Offline analysis](review115.py)

[1.14 mass changes and first hits](RELEASE_114.md) · [Frozen rules](PROTOCOL_114.md) · [Offline analysis](review114.py)

[1.13 changes to 3–5 files](RELEASE_113.md) · [Frozen rules](PROTOCOL_113.md) · [Offline analysis](review113.py)

[1.12 two-file results](RELEASE_112.md) · [First protocol](PROTOCOL_112.md) · [Confirmation](FINAL_112.md) · [Offline analysis](final112.py)

[1.11 default Git comparison](RELEASE_111.md) · [First candidate](PROTOCOL_111.md) · [Final protocol](FINAL_111.md)

[1.10 Git comparison](RELEASE_110.md) · [Frozen protocol and privacy boundary](PROTOCOL_110.md)

[1.9 first suggestions](RELEASE_19.md) · [Frozen Git protocol](PROTOCOL_19.md) · [Python test attribution](IMPACT_19.md)

[1.8 Git results](RELEASE_18.md) · [1.8 protocol](PROTOCOL_18.md) · [1.7 Git results](RELEASE_17.md) · [Frozen protocol](PROTOCOL_17.md) · [1.6 Git results](RELEASE_16.md) · [1.6 per-case evidence](IMPACT_16.md) · [DevCore 1.5 call-site results](RELEASE_15.md) · [DevCore 1.4 results and reproduction](RELEASE_14.md) · [DevCore 1.3 paired evaluation](COHORT.md) · [DevCore 1.2 field measurements](FIELD.md) · The tables below preserve the original 1.1 experiments. To replay those versions exactly, check out tag v1.1.0.

Can a reviewer find the consumer of a changed file, follow a chain and
discover a file that often changes with it? This optional experiment checks
those three questions with synthetic input. It measures **file discovery**.
A hit does not establish type resolution, runtime coverage, the quality of
symbol-level analysis or support for an entire programming language.

## First set · development examples

| Probe | DevCore 1.1.0 | Repowise 0.66.0 |
| --- | ---: | ---: |
| Expected consumers found | 15 of 15 | 13 of 15 |
| JavaScript consumer three imports away | Found | Found |
| Import in a comment | Ignored | Ignored |
| Recorded edits shared by the frequent pair | 4 | 4 |
| One-off partner | Ignored | Ignored |

The two differences were a CSS `@import` and a C# `using Products;` with a
reference to `Unit`. DevCore recognized both, including the C# type reference in the imported namespace. The Repowise file-level
import traversal missed those two paths. This says nothing about whether
another Repowise query, such as a symbol lookup, would find the C# use.

The [machine-readable results](results.json) combine the two runs with the
same six-commit fixture ID, `9b5b6dd4f6c2af2d2731f1303ae3be3bc069f871`.
DevCore used Linux with Node.js 24.24.0 and its built-in import resolver.
[Repowise ran on Ubuntu](https://github.com/beta-tom2/albert-devcore/actions/runs/53067126380/job/164325753625)
using the PyPI release. Both used Python 3.12.16 and Git 2.56.1.
The probes were visible during DevCore development and C# handling improved
during that work. Treat this as a development exercise, with no independent
estimate of real-world accuracy.

## Second set · twelve harder probes

| Run | DevCore | Repowise | Named decoys returned by either |
| --- | ---: | ---: | ---: |
| [First measurement](holdout-before.json) | 7/12 | 12/12 | 0 |
| [After corrections](holdout-results.json) | 12/12 | 12/12 | 0 |

The [first run](https://github.com/beta-tom2/albert-devcore/actions/runs/53067637319/job/164327416703)
identified five missing cases. We added local workspace exports, TypeScript
path mappings, Python parenthesized imports, Java wildcard matching and Kotlin
top-level imports. The [repeat run](https://github.com/beta-tom2/albert-devcore/actions/runs/53068004077/job/164328596547)
uses the same fixture ID. Its twelve successes are regression checks. They
are not an independent estimate of performance on unseen code. The run IDs
refer to the comparison jobs. An unrelated parser test initially failed due
to a shared .m file extension. A later test checked both grammar choices.


[holdout.py](holdout.py) defines twelve additional, hand-written cases, two
per language, on a fresh six-commit fixture. They were fixed after development
of the built-in resolver, ahead of the first measurement. The script reuses
the launchers, depth limit and Git history from the first experiment. It
does not enable the optional syntax worker. Keep the two sets separate.
Once these probes inform an implementation change they become regression
tests and a future independent evaluation needs new cases.

| Language | First case | Second case |
| --- | --- | --- |
| JavaScript | Multiline relative import across folders | Bare npm workspace export |
| TypeScript | Path alias from tsconfig | Relative multiline type import |
| Python | Absolute package member | Multiline import from parent package |
| Java | Static member | Wildcard package |
| Kotlin | Aliased class | Aliased top-level function |
| Go | Internal package alias in a group | Package name differs from folder |

Each probe names a real importer and a designated unrelated file containing
an imitation in text, a similar name, or a reference to a different
package. The summary counts expected importer paths reached at depth four
and lists designated decoys returned. It does not label every extra file, so
zero flagged decoys cannot establish perfect precision. These are synthetic
source examples, without a build or execution phase. The fixture ID is
`8e0dc7f650f319ff5d228140c28971fcbae9af7d`.

## Run

Use Git, Python 3.12 and Node.js 22 on Linux. For DevCore alone, no Python
packages are needed. From the DevCore checkout, run

```sh
python bench/compare/run.py --engine devcore
python bench/compare/holdout.py --engine devcore
```

For the comparison, use a disposable environment. Installation requires
network access and may download many dependencies. Repowise and its dependencies
are separate from the DevCore distribution. The Repowise release is pinned,
while its transitive dependencies may change.

```sh
python -m venv /tmp/devcore-comparison
. /tmp/devcore-comparison/bin/activate
python -m pip install 'repowise==0.66.0'
python bench/compare/run.py --engine both
python bench/compare/holdout.py --engine both
```

Use `--engine repowise` to run only the reference side. Both runs print the
Git revision of the fixture. Compare results only when that ID agrees.
Each engine gets an independent, newly created disposable repository, temporary
home directory and a restricted environment. The harness disables Repowise
telemetry, networking, editor setup, hooks, key saving and model-generated
prose. It uses standard indexing, since fast mode skips co-change analysis.
The script does not invoke any code from the fixture.

## What counts in the first set

- **Direct.** Fifteen hand-written source/consumer pairs use one syntax pattern
  each, including quoted C and C++ includes, a Go package, a C# namespace,
  a relative Python import and a CSS stylesheet. `direct_cases` asks whether
  the exact expected consumer path can be found from the dependency. The
  pairs and expected paths are in [run.py](run.py). Some languages have
  little or no support in a given tool. We count those misses explicitly.
- **Depth.** From `js/price.js`, the chain runs through `js/basket.js` and
  `js/presenter.js` to `js/receipt.js`. Each uses only the preceding file.
  A separate file has an import in a comment. Finding the receipt and
  ignoring that decoy are two separate checks.
- **History.** Four commits change `ledger.js` and `display.js` together,
  including their initial addition. One further commit pairs `ledger.js`
  with `printer.js`. The expected shared count is four and the one-off
  partner should be absent. None of these files import one another.
  All graph cases are seeded in a separate commit. No graph pair shares a
  second commit. No history probe uses a test filename or a live edit.

## Interface differences

DevCore runs its public `plan --focus <file> --depth 4 --history --json`
command at the default byte budget. The harness checks selected paths and
the explicit co-change count. A truncated plan stops the comparison.

Repowise builds a local index once. The harness reads its
[0.66.0 SQLite schema](https://github.com/repowise-dev/repowise/blob/17efba08cc03a2a196e50de00ca800190595b580/packages/core/src/repowise/core/persistence/models.py)
in read-only mode. It walks recorded file-to-file `imports` edges in reverse
up to depth four and reads the raw `frequency` field of stored Git partners.
This gives the reference side unrestricted access to the indexed import
graph without a result-count limit. Its symbol and package graphs,
other edge categories and alternative query strategies are outside this
experiment. A missing file edge can coexist with a usable symbol link.

These small examples share one mixed-language repository. They are a
regression fixture, with no attempt to sample projects at random. They
cannot determine which product is generally better. A stricter follow-up
would include multiple frameworks per language, ambiguous namespaces,
package aliases and renames in real histories.


## History on real repositories

| Project | Eligible commits | Queries | DevCore top 1 / top 3 | DevCore public names top 1 / top 3 | Repowise top 1 / top 3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| ai/nanoid | 5 | 14 | 9 / 10 | 9 / 10 | 9 / 10 |
| ai/size-limit | 24 | 64 | 7 / 20 | 23 / 41 | 27 / 39 |
| expressjs/express | 18 | 247 | 162 / 192 | 163 / 192 | 170 / 197 |
| postcss/postcss | 10 | 25 | 11 / 16 | 11 / 16 | 10 / 17 |
| reduxjs/redux | 3 | 14 | 1 / 3 | 1 / 3 | 0 / 2 |
| tj/commander.js | 9 | 68 | 6 / 18 | 6 / 18 | 11 / 28 |
| Total | 69 | 432 | 196 / 259 | 213 / 280 | 227 / 293 |

A hit means at least one of the other files actually edited in that
commit occurred in the first one or three suggestions. A query with no
suggestions counts as a miss. These are counts, not percentages. More
than one query can come from the same commit.

Run `python bench/compare/history.py --engine both` in the same disposable
environment as above. It needs network access to fetch the six pinned Git
histories. It does not install dependencies of the sampled projects or
execute their code. See [events and predictions](history-results.json)
and the [reference job](https://github.com/beta-tom2/albert-devcore/actions/runs/53069049762/job/164331984532).

We reserved 50 first-parent commits per project. For each non-merge commit
modifying at least two ordinary JS or TS files present at the training
revision, we used each modified path to predict any other modified path.
Additions, deleted paths, executables and rename-only changes do not count.
The tools receive fresh checkouts of the prefix with the same tracked
JS/TS selection, without the held-out commits. The ranking is fixed for
the entire window. We compare the DevCore history score before filename
or import boosts against the ordered Git partner list stored by Repowise.
Each tool keeps its own history limits and filters. We retain only partner
paths in the initial candidate set. Sources, query paths and all fixed
commit IDs are in [history.py](history.py) and the raw results.

**Why two DevCore columns?** The first keeps the ordinary planner's scope.
The second uses the explicitly enabled public-names option of the separate
Git metadata command. It can rank configuration-related names like
`get-config.js` and its test without ever reading their contents.
This also changes candidate availability, so keep the two scores separate.

**Development disclosure.** The [first run](history-before.json) on
Nano ID and Size Limit scored 25/78 among the top three compared with
49/78 for Repowise. We discounted wide edits and increased the history
window from 300 to 1,000 commits. On [two additional projects](https://github.com/beta-tom2/albert-devcore/actions/runs/53068405242/job/164329922333)
that intermediate ranker scored 32/93 versus 45/93. We then widened the
bounds to 3,000 commits and 96 paths per commit. We added exact-move tracking and stopped adjusting the ranker before
adding two more repositories, Express and Redux. The first four rows by
experimental order (Nano ID, Size Limit, PostCSS, Commander) are known
examples. In the two additional projects, Express and Redux, the top-three
counts are 195/261 for both DevCore modes and 199/261 for Repowise. One
Express change contributes 139 queries and a Commander change contributes
37. This gives unusually broad edits disproportionate weight. These scores
do not estimate general performance.
