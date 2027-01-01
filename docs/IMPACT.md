# Which tests actually executed a changed line?

Run this command from DevCore against your local Git root. It reads reports
you already produced. It never runs project tests or installs a test runner.
The output shows which **test files and cases** have positive coverage
on the selected lines. An import alone contributes nothing. Use this evidence
to prioritize a first run. Always run the full relevant suite before relying
on the change.

## Review a patch across files

Generate fresh isolated coverage on the target revision and [convert native
reports](IMPACT_NATIVE.md) for Jest, Vitest, pytest, JUnit or Go. Supply the
result once, even when a test covers several sources.

```sh
node devcore.mjs impact --project ../shop --focus src/price.mjs --focus src/cart.mjs --last-commit --cases coverage/cases.json --json
node devcore.mjs impact --project ../shop --changes --last-commit --cases coverage/cases.json --json
```

- Repeat `--focus` to choose up to 64 distinct files. Use `--changes` to
  include all admitted current files in a committed diff. With either
  form you may replace `--last-commit` with `--base <full-commit-id>`.
  For a manual selection, `--lines` applies to every specified focus.
- Multiple targets and `--changes` return a `files` array. A single explicit
  focus keeps the original top-level fields. In each result `tests` groups
  covered lines by test file, and `cases` gives the narrower case identity
  where available. `hints` only names test files that covered other lines in
  the same source. `unattributed` marks lines with no eligible named hit.
  A hint never counts as execution on the selected lines.
- A zero-context diff uses current HEAD coordinates after line shifts. A
  deletion-only hunk adds to `deletedLines` without assigning coverage to
  the adjacent surviving line. An exact rename has `change: "renamed"`
  and zero changed lines. A move with edits is conservatively treated as
  a deletion and a new file, so all current lines may be selected. Git
  compares object IDs for exact moves and skips similarity searches.
- With `--changes` the counts `deletedFiles` and `unavailableFiles` disclose
  no old or excluded names. Either count prevents a full-patch recording.
  Use explicit current focuses to inspect a subset. A deleted file has
  no current lines to query. An empty list never justifies skipping tests.
- `recommendation` stays `full-suite`, including on a complete match.
  A stale recording or invalid report exits with an error and no list.

## Case identities

One normalized document contains one entry per isolated case. Each source
lists its positively covered one-based lines. Use a distinct stable ID for
each parameter set. Both test and source must resolve to admitted files.

```json
{
  "version": 1,
  "runs": [
    {
      "runner": "jest",
      "test": "tests/cart.test.mjs",
      "id": "discount-case-01",
      "files": [
        {"path": "src/price.mjs", "lines": [2, 4]},
        {"path": "src/cart.mjs", "lines": [10]}
      ]
    }
  ]
}
```

Allowed runners are `jest`, `vitest`, `pytest`, `junit`, `go` and `node`.
For named LCOV, `TN:tests/cart.test.mjs::discount-case-01` provides
a case under `lcov`. A path without a case supplies file evidence only.
DevCore outputs the SHA-256 digest of the UTF-8 bytes from
`JSON.stringify([runner, repositoryTestPath, caseId])`. This lets you
match results locally while keeping raw parameters out of the output.
Predictable labels can be guessed. Use opaque identifiers, protect the
reports, and avoid using secrets in test names. Never assign a combined
report or a runner summary to a single case.

## Node.js example with two separate LCOV runs

Use a trusted checkout and Node.js 22+ for this example. In the shop root,
create the `coverage` folder, then run each test file separately. Use fresh
output names. The LCOV reporter does not print test results, so also check
the exit status of each invocation.

```sh
node --test --experimental-test-coverage --test-reporter=lcov --test-reporter-destination=coverage/cart.info tests/cart.test.mjs
node --test --experimental-test-coverage --test-reporter=lcov --test-reporter-destination=coverage/order.info tests/order.test.mjs
```

From the DevCore folder, point each file at its own recording.

```sh
node devcore.mjs impact --project ../shop --focus src/price.mjs --lines 2,5-9 --report tests/cart.test.mjs=coverage/cart.info --report tests/order.test.mjs=coverage/order.info --json
```

Use `--report` only for an isolated test run. Mapping an aggregate report to
one test would misattribute lines. DevCore trusts your pairing. For a merged
file, use `--lcov coverage/tests.info` with a fresh `TN:` identifying the
test file before **each** `SF:` record. Relative paths start at the Git root.
Positive `DA:` counts count once per test and line. Empty, excluded or
unrecognized names are ignored. Line coverage cannot establish that the
test asserted the changed behavior.

## Keep the original recording with the run

After generating fresh, locally trusted coverage for a committed checkout,
capture the inputs immediately. Keep the token separately with the test run,
outside the scanned code. A previous token lets you detect a different Git
revision or changed report bytes even if a copy preserved file timestamps.

```sh
token=$(node devcore.mjs impact --project ../shop --focus src/price.mjs --lines 2 --report tests/cart.test.mjs=coverage/cart.info --capture) || exit 1
node devcore.mjs impact --project ../shop --focus src/price.mjs --lines 2,5-9 --report tests/cart.test.mjs=coverage/cart.info --recording "$token" --json
```

- Capture prints one SHA-256 fingerprint. With `--json` it returns just
  `revision` and `fingerprint`. No test runner is started and no file is written.
- The fingerprint covers HEAD, the set of focuses, admitted source and test paths and
  contents, and each report's path, format, exact bytes and test assignment.
  The order of report options and the requested line selection may differ.
  The checked inventory must be complete, unambiguous and clean. Changes
  elsewhere in the inventory may invalidate a recording.
- Use the original token when verifying. `snapshot-matched` means these
  inputs match the ones presented at capture. Anyone able to change the
  inputs and recapture can compute a new token. This check cannot prove
  who produced coverage, whether it was already stale then, or execution
  of excluded files. Keep tokens local and use trusted test-run provenance.
- Existing timestamps, path restrictions and validation still apply.
  Invalid or mismatched recordings, missing named evidence and ignored
  test records for the selected source fail with no suggestion list. Run
  the full relevant suite on missing or incomplete evidence. Never reduce
  a suite solely on the basis of a token.

## Python example

Collect per-test contexts, for example with pytest-cov's `--cov-context=test`.
From the same project root export the recording with
`python -m coverage json --show-contexts -o coverage/contexts.json`.
Then run from DevCore.

```sh
node devcore.mjs impact --project ../shop --focus shop/price.py --last-commit --contexts coverage/contexts.json
```

Context strings must start with an eligible test path, for example
`tests/test_cart.py::test_discount|run`. Multiple tests and phases in one
file merge into one file-level result. Per-case results combine setup,
run and teardown while preserving distinct parameter sets. Unnamed
contexts cannot establish attribution.
Raw test names and parameter values never appear in the output.

## Selecting lines and interpreting results

- `--lines 2,5-9` specifies current, one-based source lines. Select up to
  4,096 lines. Working changes are allowed unless you set `--revision`.
- `--last-commit` compares the first parent with HEAD. `--base <full-commit-id>`
  compares that exact local commit directly with HEAD. Both require a
  clean focus file. Only added and modified lines at HEAD qualify.
- `--revision <full-HEAD-id>` declares the recording's revision. DevCore
  checks HEAD and the source and contributing test files. The declaration
  is supplied by the operator. It cannot prove how the report was made.
  Without it the result says `unverified`. Reports older than either file
  are rejected. Copying an old report may defeat the timestamp check.
- `unattributed` includes requested lines without named evidence, including
  non-executable lines. Empty results, missing reports, stale input and
  partial scans are reasons to run the full relevant suite. Never skip
  tests solely because of this list.
- The scanner applies existing path restrictions and repeatable `--exclude`.
  It reads only explicitly named reports under `coverage/` with extensions
  `.info`, `.lcov` or `.json`. Use simple ASCII filenames and ordinary local
  files without links. Limit 128 reports, 8 MiB each and 32 MiB combined.
  Report contents never authorize another file read. The reports may still
  contain sensitive data. Keep them out of source control.

See the [Node reporter](https://nodejs.org/api/test.html#coverage-reporters)
and [coverage.py export](https://coverage.readthedocs.io/en/latest/commands/cmd_json.html).
