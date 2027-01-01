# DevCore 1.9 · Which tests ran the changed Python lines?

[Run the check](impact19.py) · [Offline scorer tests](../../tests/impact19_test.py) · [Use impact](../../docs/IMPACT.md)

This check compares line attribution with a second measurement on upstream
tests. It uses two Python projects, seven selected test modules and real
changes between two releases of each project. No dependency graph or Git
history prediction enters the comparison.

## Results

DevCore recovered **1,679 of 1,679** links from the separate CPython
trace, with no additional links. A link counts one test case executing
one changed line in a specific file. Repeated hits count once. The
[field run](https://github.com/beta-tom2/albert-devcore/actions/runs/53148968402/job/164583564985)
used [153b60c](https://github.com/beta-tom2/albert-devcore/commit/153b60cc035a625f6e30396961981710b73c4347).

| Project | Calls passed | Calls skipped | Lines with evidence / changed lines | Links matched / traced | Missing | Extra |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Boltons | 90 | 0 | 54 / 308 | 186 / 186 | 0 | 0 |
| More Itertools | 663 | 1 | 315 / 787 | 1,493 / 1,493 | 0 | 0 |
| **Total** | **753** | **1** | **369 / 1,095** | **1,679 / 1,679** | **0** | **0** |

Both tracers agreed on the observed links. DevCore preserved every
coverage.py link and rejected both modified reports on replay. The 726
remaining changed lines had no test-call evidence. The denominator
includes blank lines, comments and other text that produces no line
events. This experiment measures attribution on the observed calls.
It does not measure suite completeness or rank DevCore against RepoWise.

## Scope

| Project | Earlier revision | Tested revision | Source modules and corresponding test modules |
| --- | --- | --- | --- |
| Boltons | [23.1.1](https://github.com/mahmoud/boltons/tree/9005642440e1479dd26c2c5d64c27f596445aaac) | [24.0.0](https://github.com/mahmoud/boltons/tree/992a58c1036fcf4d52cbf3313b6217b7c07b11d9) | iterutils, dictutils, strutils, timeutils, funcutils |
| More Itertools | [10.1.0](https://github.com/more-itertools/more-itertools/tree/266ebdcf9027b7bb6ab72f8cd4585804c1e1547e) | [10.5.0](https://github.com/more-itertools/more-itertools/tree/4998a257373f36e91edef7324572ed8df10f39d1) | recipes, more |

The harness creates two small Git trees per project. It changes only the
selected modules between commits. Tests, initializers and required helper
modules are taken from the tested revision in both trees. Only the tested
revision runs. No generated functions, artificial failures or manual test
labels are introduced. Results apply only to these selected suites.

## How to read the comparison

1. Run each suite three times in fresh containers. The first run records
   ordinary pytest outcomes. Require the same test IDs and call outcomes
   under both kinds of instrumentation.
2. In the reference run, CPython's `sys.settrace` records line events while
   each test call runs. The oracle keeps only selected source paths and
   intersects them with current-side additions in a contextual Git patch.
3. In a separate run, coverage.py attaches the pytest node ID to each call.
   Raw positive `contexts_by_lineno` events supply the input to DevCore,
   preserving physical line numbers before human-facing report formatting.
   The reader receives no reference data. DevCore independently obtains
   changed lines from its zero-context Git diff.
4. Compare exact tuples of source, current line, test path and hashed case
   identity. Count missing and additional tuples separately. Check whether
   discrepancies occurred in native measurement or in DevCore's reader.
   Append whitespace to the report after capture and require the saved
   fingerprint to reject it.

The observer covers the test call phase. It excludes collection, setup
and teardown. The CPython tracer observes the calling thread. Native
coverage can also include work on other threads. Instrumentation,
scheduling and randomized cases can change executed lines. The two
measurements share one Python runtime version. Agreement between them
cannot establish that either tracer observes all possible execution or
that unselected tests could safely be skipped. Continue to run the full suite.

## Reproduce

Run the offline checks from the repository root with Python 3.12.

```sh
python3 -B tests/impact19_test.py
```

For the field check use an ephemeral Linux x86-64 runner with Git, Node 22,
Python 3.12, pip and Docker. Use a read-only checkout without stored Git
credentials, no secrets and no access to production systems.

```sh
python3 -B bench/compare/impact19.py
```

The host fetches exact Git objects, pinned binary dependencies and a
versioned Python container image. Only the allowlisted package files,
test files, wheel directory and worker script enter the container. Each
container runs as an unprivileged user without networking or Linux
capabilities, with read-only mounts and a temporary scratch filesystem.
The field run is separate from the regular offline test workflow.
