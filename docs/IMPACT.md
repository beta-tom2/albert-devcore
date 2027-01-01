# Which tests actually executed a changed line?

Run this command from DevCore against your local Git root. It reads reports
you already produced. It never runs project tests or installs a test runner.
The output identifies **test files** and the lines they executed in the
selected source file. An import alone contributes nothing.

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
- The fingerprint covers HEAD, focus, admitted source and test paths and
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
file merge into one result. Unnamed contexts cannot establish attribution.
Raw test names and parameter values never appear in the output.

## Selecting lines and interpreting results

- `--lines 2,5-9` specifies current, one-based source lines. Select up to
  4,096 lines. Working changes are allowed unless you set `--revision`.
- `--last-commit` compares the first parent with HEAD. `--base <full-commit-id>`
  compares that exact local commit directly with HEAD. Both require a
  clean focus file. Only added and modified lines at HEAD qualify. Pure
  deletions have no current line, and a rename can appear as a new file.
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
