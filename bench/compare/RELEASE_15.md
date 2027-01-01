# DevCore 1.5 · Does the call reach the right declaration?

This comparison scores **the destination file and declaration line for
each individual call site**. For a method called `rate` three times with
different arguments, choosing the right file alone can hide a wrong overload.

[Try it locally](../../docs/SYMBOLS.md) · [Results and misses](symbol-results.json) · [Program generator](symbol_cases.py)

## Generated programs

| Language | DevCore 1.4 hits | DevCore 1.5 hits | Repowise 0.66.0 hits | 1.5 precision / recall | Repowise precision / recall |
| --- | ---: | ---: | ---: | ---: | ---: |
| JavaScript | 40 | 50 | 50 | 100% / 100% | 100% / 100% |
| TypeScript | 40 | 50 | 50 | 100% / 100% | 100% / 100% |
| TSX (TypeScript dialect) | 40 | 50 | 50 | 100% / 100% | 100% / 100% |
| Python | 45 | 50 | 50 | 100% / 100% | 100% / 100% |
| Java | 0 | 50 | 50 | 100% / 100% | 100% / 100% |
| C# | 0 | 50 | 50 | 100% / 100% | 100% / 100% |
| Kotlin | 0 | 50 | 50 | 100% / 100% | 100% / 100% |
| Go | 0 | 50 | 40 | 100% / 100% | 100% / 80% |
| Rust | 0 | 50 | 50 | 100% / 100% | 100% / 100% |

Each row contains 50 cross-file calls and 25 local calls that can be mistaken
for them. All three builds rejected all 225 local decoys. The baseline
abstained on five rows with duplicate declarations, so its precision there
is undefined. Its zero counts apply to these examples only. Across rows the
builds found 165, 450 and 440 of 450 targets respectively.

The ten misses by Repowise all came from one Go import. The folder was
`returns` and the package declared its name as `rates`. The current worker
uses the package clause when no alias is supplied. Inspect lines 12 through
21 of the generated `returns_view.go`. A single naming pattern accounts
for the entire lead. No general advantage over other tools follows.

Five domains repeat a smaller set of language patterns. These cases were
used while developing the resolver. They exercise collisions, shadowing,
aliases, selected overloads and inheritance. They cannot establish accuracy
on unseen programs, complete type resolution or runtime dispatch. TSX
results are separate to avoid conflating two grammars. The controlled
targets of at least 95% precision and 90% recall were met on every row.

## How to check

- [Baseline run](https://github.com/beta-tom2/albert-devcore/actions/runs/53126589020)
  used the 1.4 parser with the new fixtures and scoring harness.
- [Paired run](https://github.com/beta-tom2/albert-devcore/actions/runs/53126578614)
  used the same generated input in both engines. Runtime drivers were
  excluded from both scans. The 675 return values were independently
  checked using Node, TypeScript, Python, Java, .NET, Kotlin, Go and Rust.
  Only the self-contained generated programs were executed.
- [Scoring](symbol_matrix.py) uses the worker behind the optional symbol
  mode before plan budgets. The [reference reader](symbol_reference.py)
  initializes the pinned release separately for each dialect and reads its
  symbol-to-symbol calls, call_lines_json and destination start_line.
  Neither engine had extra unscored cross-file links. No reference link
  lacked a location. A wrong destination costs a false positive and a
  false negative. With no proposed links, precision is recorded as null.

Run from the root of this checkout. Only the first command is needed to
check the stored data offline with Python 3.12. To replay DevCore, configure
the [pinned parser](../../docs/GRAPH.md#optional-function-analysis) first.

```sh
python3 -B bench/compare/review15.py
export DEVCORE_TEST_PYTHON="$HOME/.devcore-parser/bin/python"
python3 -B bench/compare/review15.py --replay
python3 -B bench/compare/symbol_matrix.py --labels > labels.json
python3 -B bench/compare/symbol_matrix.py > current.json
```

For the independent runtime check, use a disposable Linux runner with
Node 22, TypeScript 5.9.3, Python 3.12, javac, java, dotnet, kotlinc, go and
rustc on PATH. The verification command builds and runs generated examples.
Use a separate empty environment without credentials for Repowise.
Installing third-party tools requires network access.

```sh
python3 -B bench/compare/symbol_matrix.py --verify > markers.json
python3 -m venv /tmp/devcore-reference
. /tmp/devcore-reference/bin/activate
python -m pip install repowise==0.66.0
python -B bench/compare/symbol_reference.py > reference.jsonl
```

## Real JavaScript check on DevCore itself

The [field check](symbol_field.mjs) reads 17 production JavaScript modules
from DevCore 1.4.0 using Git objects at cb87f0610f5afa0e48452af91894ea58505b1f74.
The TypeScript 5.9.3 compiler and the new worker inspect identical committed
text. Project code never runs. The compiler host has no project configuration,
standard library or dependencies. It identifies direct function declarations
and variable-bound functions in these modules.

Of 1,124 lines containing calls, 183 met the comparison rule. The other
941 contained multiple calls, non-identifier expressions or no supported
in-project signature. This check covers 50 calls across files and 133
same-file controls. It provides no score for those 941 lines.

The [first run](https://github.com/beta-tom2/albert-devcore/actions/runs/53127008867)
found 48 of 50 targets. Both misses led to generator declarations,
`requests` and `languageEdges`. After adding support for named generators,
a [replay](https://github.com/beta-tom2/albert-devcore/actions/runs/53127102447)
found all 50 with no extra cross-file proposals. The replay is a regression
check on known data. Repowise was not evaluated in this separate check.

To reproduce, use a checkout containing the pinned revision and an external
installation of TypeScript. Set DEVCORE_TEST_PYTHON as above.

```sh
npm install --prefix /tmp/devcore-ts --ignore-scripts --no-audit --no-fund typescript@5.9.3
NODE_PATH=/tmp/devcore-ts/node_modules node bench/compare/symbol_field.mjs .
```
