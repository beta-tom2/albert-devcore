# DevCore 1.6 · Which cases ran a changed line?

[Use the command](../../docs/IMPACT.md) · [Convert coverage](../../docs/IMPACT_NATIVE.md) · [Replay script](impact_replay.py)

This controlled check asks whether DevCore can map a known case back to
a changed line using fresh, isolated coverage. It does not predict which
cases would fail, justify skipping tests or establish an advantage over
another product.

## Results

[GitHub Actions run 53129896455](https://github.com/beta-tom2/albert-devcore/actions/runs/53129896455)
used Linux, Node.js 22, Python 3.12 and temporary test dependencies.

| Stack | Git patches | Expected links | Missed | False | Stale rejected | Median ms | p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Jest + Istanbul | 25 | 34 | 0 | 0 | 1 | 52.1 | 53.9 |
| pytest + coverage.py | 25 | 34 | 0 | 0 | 1 | 62.8 | 66.2 |
| JUnit + JaCoCo | 25 | 34 | 0 | 0 | 1 | 69.3 | 73.2 |
| Go test + coverprofile | 25 | 34 | 0 | 0 | 1 | 69.4 | 73.9 |

Across 100 patches, the CLI returned all 136 expected case-to-line links
and no additional links. It rejected the altered report on all four stacks.
These controlled cases clear the 98% recall target. They leave the separate
question of relative performance on outside projects open.

Time measures one CLI process per patch, including startup, inventory,
Git diff, fingerprint verification, report reading and JSON decoding.
Setup, compilation, test execution, conversion and initial capture are
excluded. The p95 is the 24th of 25 sorted observations on that runner.
Each stack ran on a different worker. Small timing differences are noisy.

## Ground truth

Each generated project has two source files, ten functions and six test
cases in a single test file. Every branch returns a distinct marker.
One ordinary full run records these values without coverage. Then the
harness selects one case per instrumented run, checks that only that case
wrote output and compares its values to the full run. The native converter
sees only the reports and the explicitly assigned test and source keys.
The scorer derives expected links from the full run's returned values.

The 25 patches per stack compare **25 separate Git base trees against
one common final revision**. The full suite and six isolated runs execute
once per stack on that final revision. They are reused across its 25 queries.
The suite consists of ten single-line changes, five two-line changes within
a file, five two-file changes, four changes with a two-line shift and one
change on an unexecuted branch. A hit requires the exact source, current
line and hashed case ID. The harness also checks the changed line set
and modifies the normalized report after capture to require a rejection.

Scope is deliberately narrow. The four ports share one generator. They
are not 100 independent real-world changes. The Go examples use single-line
case blocks. Coverage over broad blocks, asynchronous side effects and
shared setup needs separate review. Deletions, renames and rejected inputs
have [CLI regression checks](../../tests/impact.test.mjs) outside this
matrix. Vitest has an Istanbul conversion check but no native run here.
No paired Repowise measurement was made for these cases. Keep full-suite
verification even on a complete match.

## Reproduce

Use a disposable Linux environment with Git, Bash, Node.js 22, npm,
Python 3.12 with venv, a JDK supporting Java 17, Go 1.21+ and curl.

```sh
python3 -B tests/impact_native_test.py
bash bench/compare/impact_replay.sh
```

The shell harness downloads Jest 29.7.0, pytest 8.3.5, coverage 7.8.2,
JUnit Platform Console 1.11.4 and JaCoCo 0.8.12 as needed. Pass one
runner name (`jest`, `pytest`, `junit`, `go`) to run it separately.
These are benchmark dependencies only. The product never invokes this
script automatically. The CLI and standalone converter work offline.
