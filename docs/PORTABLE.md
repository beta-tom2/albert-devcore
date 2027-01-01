# DevCore portable guide

[На русском](PORTABLE_RU.md) · [Project](https://github.com/beta-tom2/albert-devcore)

[PowerShell modules](POWERSHELL.md) · [Per-case reports](IMPACT_NATIVE.md) · [Trace requests](SERVICES.md) · [Check test execution](IMPACT.md) · [Follow imports by symbol](SYMBOLS.md) · [Review rare co-edits](HISTORY.md)

Run from the extracted portable folder or the DevCore checkout. Node.js 20+
is sufficient for the demo. Install Git for use with real projects. No npm
packages, agent settings or credentials are required.

```sh
node devcore.mjs demo
node devcore.mjs --help
```

## From a task to a reading list

In the demo, the task mentions `InvoiceTotal`. Its implementation is in
`src/pricing.js`. DevCore finds the symbol in the file, pairs it with
`tests/pricing.test.js`, skips a copy and ignores an unrelated file.

Choose a trusted local project. Replace the sample path and identifier below.
Use quotes around paths containing spaces. For the DevCore Git checkout itself
you can use `--project . --task Get-DevCoreProjectFiles`.

```sh
node devcore.mjs plan --project "../my-project" --task InvoiceTotal
node devcore.mjs plan --project "../my-project" --changes --budget 8192
node devcore.mjs plan --project "../my-project" --changes --exclude fixtures --exclude docs --json
```

- **Task** ranks path and text matches, gives extra weight to whole terms
  and includes working changes. Try a short identifier first. Search ignores
  case and considers up to 16 distinct terms of at least two characters.
- **Changes** considers staged, unstaged and new files still present on disk.
  An empty result can be normal in a clean checkout. Deleted content cannot be read.
- **Related test** means the file name resembles a candidate source name.
  For repeated names, DevCore compares directories after stripping conventional
  source and test folder names. It cannot infer arbitrary imports or test coverage.
- **Budget** counts selected UTF-8 bytes. The default is 32,768 and the maximum
  is 16,777,216. Files are taken whole, in rank order, with paths breaking ties.
  This measures neither tokens nor cost. Smaller files may fit after a larger one is skipped.
- **Exclude** takes a literal project-relative file or directory. Repeat the flag
  for multiple exclusions. Wildcards are not expanded by DevCore.

## Explore one file and its neighbors

```sh
node devcore.mjs plan --project ../shop --focus src/pricing.ts --json
node devcore.mjs plan --project ../shop --changes --no-links
```

Use exactly one of `--focus`, `--task` or `--changes`. Focus takes a case-sensitive
relative path to an eligible file and ignores unrelated edits. A skipped or
missing focus file is an error. When upgrading, unpack the whole ZIP including
`lib/`. The standalone script from 0.5 has been split into modules.

Direct import hints are enabled by default. To walk a chain, try
`--depth 4`. Add `--history` to find recurring Git partners. Use
`--no-links` to skip import and possible call links. A file marked
`imports src/pricing.ts` consumes that module. A file marked
`imported by src/pricing.ts` is one of its dependencies.
See [graph and optional function mode](GRAPH.md), [import rules](IMPORTS.md)
and [aliases](ALIASES.md). An empty plan cannot justify skipping tests.

To expose plans to a coding assistant, see [local MCP](MCP.md).

## Reading JSON

`--json` returns a versioned object on stdout. Errors go to stderr with exit
code 1. A successful empty plan exits with 0. Check `truncated` before using
a result in automation.

| Field | Meaning |
| --- | --- |
| `schemaVersion` | 1 |
| `files[]` | Relative path, byte count, reasons and optional 1-based line |
| `trace`, `direction` on a file | Path chain and traversal direction when known |
| `cochange` on a file | Repeated joint edits with one starting file |
| `history`, `syntax` | Optional analysis counts and limits |
| `selectedCount`, `usedBytes`, `budgetBytes` | Selected files and their total size against the cap |
| `scannedCount`, `scannedBytes` | Eligible nonempty text files successfully read and their size |
| `duplicateBytes` | Ranked content skipped because identical bytes were already selected |
| `omittedForBudget` | Candidates skipped for lack of remaining space |
| `overBudget[]` | First eight skipped candidates, with metadata only. Excluded from selected counts. |
| `scanTruncated` | File count, byte limits or read errors limited the scan |
| `linksTruncated` | An import or graph limit was reached |
| `truncated` | A read, scan, link or budget limit affected the result |

## Boundaries

Use the primary Git root with a local `.git` directory. ZIP downloads work
as the tool, but a ZIP without Git metadata cannot be the target. Linked
worktrees, submodules as roots and network paths are outside this release.
The scanner considers up to 4,000 candidates, 512 KiB per file and 32 MiB
in total. It accepts a limited set of text extensions, skips hidden paths,
links, binary files and common private or generated names. Repository ignore
rules apply even to tracked files. System and global Git configuration are
disabled, so repeat any personal exclusions with `--exclude`. Filtered files
can appear changed because DevCore compares local bytes and avoids running
clean filters. It also checks for ordinary CRLF differences.

The CLI prints metadata only. File names can be sensitive and command-line
arguments may be saved by your shell. Keep secrets out of tasks. Do not treat
file-name filtering as a secret scanner or a sandbox.

## Check the download

```sh
node --test tests/portable.test.mjs
```

Tests use temporary Git fixtures. For ordinary bugs, share a small synthetic
[example](https://github.com/beta-tom2/albert-devcore/issues/new/choose).
For sensitive reports, follow [the security policy](../SECURITY.md).
