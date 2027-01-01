# Follow a change across a project

Use the portable download with Node.js 20+ and Git. From its folder, replace
`../shop` with a trusted Git root and use a path relative to that root.

```sh
node devcore.mjs plan --project ../shop --focus src/price.ts --depth 4 --history
node devcore.mjs plan --project ../shop --changes --depth 4 --budget 16384 --json
```

## How to read the plan

Suppose a checkout test imports the basket module, which imports the price
calculator. With the calculator in focus, the test can appear two hops away.
Its `trace` starts with the focus and ends at the test. The import arrows
point back toward the focus when `direction` is `consumers`. For
`dependencies`, each path imports the next. The nearest path wins, with a
consumer winning equal-length ties. The line in a consumer is the import
or possible call. A trace describes how a file surfaced even when an
intermediate file was too large to select.

The scanner runs once per request with no persistent database. Two separate
breadth-first walks visit cycles once per direction. If two unrelated files
use the same helper, the planner cannot travel down to that helper and back
up to the other file in the same walk. Depth defaults to one. Choose 1–8.
The combined graph is capped at 65,536 edge attempts. [Import rules](IMPORTS.md)
and [workspace aliases](ALIASES.md) have additional limits.
`--no-links` keeps name matching and any requested Git hints.

## Example across four imports

Suppose `src/api/index.ts` re-exports `price` from `../price.js`, with
`src/price.ts` the only matching source. A Vue panel imports `price` from
`@shop/api` in a multiline script import. The local `tsconfig.json` maps
`@shop/*` to `src/*`. A Svelte app loads the panel with
`import("./Panel.vue")`, and an app test imports the Svelte component.

With `--focus src/price.ts --depth 4`, the test can have this consumer trace.

```json
["src/price.ts", "src/api/index.ts", "ui/Panel.vue", "ui/App.svelte", "tests/app.spec.ts"]
```

With the test in focus, the dependency trace runs in reverse. Depth three
stops one hop short in either direction. A missing or ambiguous alias breaks
the chain. See the [graph fixture](../tests/graph.test.mjs) for both walks.

## History is a separate signal

`--history` starts with up to 3,000 non-merge commits reachable from HEAD.
For one starting file with few matches, [adaptive history](HISTORY.md)
can inspect up to 12,000. It
looks at dates, file statuses and paths only. Neither commit messages nor
patches go into the plan. It matches paths against files allowed in the
current scan. A seed is a focus file, matching task file or working change.
History never creates a new graph seed. The first snapshot, deletions, edits
touching more than 96 paths and pairs seen just once do not count as evidence
of recurring joint work. Git R100 moves carry the prior name's evidence to the current path. A move alone is not a joint edit. Path reuse starts fresh. Rename-plus-edit, merges and ambiguous history can break the trail.

In `cochange`, `via` is the strongest seed, `count` is the number of joint
edits and `score` is a ranking hint. Each commit has a baseline weight of 0.25 plus a
recency component that starts at 0.75 and halves every 180 days relative
to the newest inspected commit. For a joint edit touching N paths, the
pair receives only 1/(N−1) of that commit's weight. This keeps large sweeps
from dominating smaller changes. Let W be the sum of those pair weights.
A and B are the total commit weights for the seed and partner. The combined
association score is `sqrt((W/A) * (W/sqrt(A*B))) * W/(W+2)`.
Up to 64 partners survive. A score is not
a probability. A shallow clone, a limit or unavailable Git history is marked
in `history`. Check `skippedBroad` for ignored large changes.

For a standalone ranking without reading source bodies, run

```sh
node devcore.mjs history --project ../shop --focus src/price.ts --json
```

This command uses tracked index names and commit metadata. It is language
independent and considers up to 50,000 tracked entries, including names with
extensions the planner does not read. A staged path can still exist in the
index even when missing on disk. Use repeated `--exclude` paths as usual.
The separate `--public-names` flag includes names with config or settings
tokens, such as a configuration loader, on a known public project. Names can
be sensitive. Other blocked paths and explicit exclusions still apply.
This flag is unavailable in the planner, MCP and editor. It never makes a
file's content readable. The ranker stores up to 262,144 pairs. A limit,
a shallow clone or a read failure produces a partial result.

## Optional function analysis

The default graph needs no Python. To add possible calls, use a separate
trusted Python 3.12 environment **outside the project being scanned**.
Installing the parser packages downloads third-party binaries. The tool
does not install them or send source to a server. Example for Linux or macOS:

```sh
python3.12 -m venv "$HOME/.devcore-parser"
PY="$HOME/.devcore-parser/bin/python"
"$PY" -m pip install --only-binary=:all: tree-sitter-language-pack==0.13.0 tree-sitter==0.27.0
node devcore.mjs plan --project ../shop --focus src/tax.py --symbol tax --depth 4 --ast-python "$PY"
```

For Windows PowerShell, from a trusted DevCore download:

```powershell
py -3.12 -m venv "$HOME\.devcore-parser"
$python = "$HOME\.devcore-parser\Scripts\python.exe"
& $python -m pip install --only-binary=:all: tree-sitter-language-pack==0.13.0 tree-sitter==0.27.0
node devcore.mjs plan --project ..\shop --focus src/tax.py --symbol tax --depth 4 --ast-python $python
```

Choose the absolute path to a Python executable you trust. When enabled,
the worker receives filtered text, extensions and numeric module hints via a local pipe. It
uses isolated mode, no user site packages, no bytecode cache, a 30-second
timeout and an 8 MiB output cap. There is no project import or execution.
The worker parses up to 2 million syntax nodes, 100,000 distinct declaration
keys, 100,000 calls and 32,768 possible call edges. Invalid parses are
skipped and marked partial. Unrecognized grammars count as unsupported.

With just `--ast-python`, possible calls supplement file edges. With
`--focus` and `--symbol`, traversal follows the selected function's callers
and callees separately, without mixing imports, filename guesses or unrelated
functions in the same module. Consecutive hops inside one file collapse to
one path in the trace. Optional history still uses the entire focus file.

These are **call hypotheses**. [Scope and import resolution](SYMBOLS.md)
uses module identity and local bindings in selected language families.
The fallback still uses a unique name and may select an unrelated function.
The scanner cannot establish complete scope, runtime dispatch,
overloads, reflection, code generated at build time or test coverage. Very
large or partly parsed repositories can hide ambiguities. Some grammars
represent a signature and body as siblings. In those cases follow-up traversal
can stop at the calling file. Review the matching line.

The [fixture list](../tests/syntax.json) gives one declaration/call pair
per grammar, including dialects such as TSX. This is a minimum smoke test.
Passing a pair does not demonstrate general language parity. The `.m`
extension needs a distinguishing MATLAB or Objective-C marker.
