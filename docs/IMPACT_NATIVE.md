# Converting isolated test coverage

Use this optional Python 3.12 helper when your test runner can produce
**one coverage file per case**. Run it from the trusted project's root.
The helper reads only explicitly supplied reports. It does not execute
tests, inspect source contents or load providers.

The portable ZIP contains `scripts/impact_native.py`. In the source checkout,
use `bench/compare/impact_native.py` instead. Set `DEVCORE` to the path to
the unzipped CLI in the following shell example.

## Example with Jest

In a clean checkout, run one named case in one file. Require exactly one
passing case and use a new directory for every recording. Check for
unexpected tests, mocks and setup execution. Repeat this step with another
name and directory for the second case.

```sh
npx --no-install jest --runInBand --runTestsByPath tests/cart.test.js \
  -t '^cart empty$' --coverage --coverageReporters=json --coverageDirectory=coverage/empty
npx --no-install jest --runInBand --runTestsByPath tests/cart.test.js \
  -t '^cart full$' --coverage --coverageReporters=json --coverageDirectory=coverage/full
```

Check the exact source keys in both reports. In this example Jest used the
absolute path. Assign each case a stable, opaque ID without customer data.
Store these IDs locally so you can map DevCore's output back to the cases.

```sh
python3 "$DEVCORE/scripts/impact_native.py" jest --test tests/cart.test.js \
  --source "src/cart.js=$PWD/src/cart.js" \
  --case c01=coverage/empty/coverage-final.json \
  --case c02=coverage/full/coverage-final.json > coverage/cases.json || exit 1

token=$(node "$DEVCORE/devcore.mjs" impact --project . --focus src/cart.js \
  --last-commit --cases coverage/cases.json --capture) || exit 1
node "$DEVCORE/devcore.mjs" impact --project . --focus src/cart.js \
  --last-commit --cases coverage/cases.json --recording "$token" --json
```

Repeat `--source path=report-key` for additional source files. A source
must be present in every supplied report. Convert separate test files
individually and pass multiple `--cases` options. Simpler pytest setups
can use [coverage.py contexts](IMPACT.md) directly.

## Supported inputs

| Runner | Isolated report | Exact source key | Positive lines |
| --- | --- | --- | --- |
| `jest`, `vitest` | Istanbul JSON `coverage-final.json` | Key in the top-level object | Start line of each counted statement |
| `pytest` | `coverage run -m pytest 'tests/test_cart.py::test_price[0]'` then `coverage json` | Key under `files` | Executed lines |
| `junit` | One JUnit invocation with a separate JaCoCo agent recording, then JaCoCo XML | Package path followed by source name, e.g. `shop/Price.java` | Source lines with covered instructions |
| `go` | `go test -count=1 -run '^TestCart$/^empty$' -coverprofile=coverage/empty.out .` | Module-qualified path in profile | Only single-line blocks containing exactly one statement |

Go profiles represent blocks. Multi-line and multi-statement blocks are
omitted to avoid guessing which specific lines executed. This can leave
an entire case without usable evidence. For Java, do not combine modules
sharing a package and filename. Check source maps and the revision used
by instrumented builds. Plain JUnit result XML contains no line evidence.

## Limitations

- One isolated run includes setup, teardown and code loaded during collection.
  A covered line does not establish an assertion or even that the case body
  itself reached it. Aggregated reports cannot identify individual cases.
- Convert fresh outputs immediately. An old report can acquire a new timestamp
  through conversion. The recording token binds the **normalized JSON** and
  checked inventory at capture, excluding raw reports and build products.
  Preserve the originals separately with the test run and commit ID.
- Use small, local UTF-8 reports up to 8 MiB each. Keep coverage and labels out
  of source control. The helper writes your chosen IDs to the intermediate JSON.
  DevCore prints hashed IDs. Avoid embedding sensitive values even in labels.
- Recheck the full relevant suite on incomplete, empty, stale or uncertain data.
  The list is a review aid and cannot authorize skipping tests.
