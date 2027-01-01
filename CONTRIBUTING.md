# Contributing to DevCore

## Portable CLI

With Node.js 20+ and Git on PATH, run these from the project root.

```sh
node devcore.mjs demo
node --test tests/portable.test.mjs tests/mcp.test.mjs tests/vscode.test.mjs tests/benchmark.test.mjs
node site/generate.mjs --check
python3 scripts/release.py ../devcore-downloads
```

The VSIX packaging test and download build need Python 3.10+ and a new or empty output folder. See [the benchmark](bench/README.md) for the separate replay.

A useful first contribution is a small fixture for a missed test naming
convention. Show the expected selected paths, the reason and a counterexample
where a similarly named file should stay out. Use only synthetic content.

## Windows toolkit

Use Windows PowerShell 5.1 and Git for Windows in a clean checkout.
Read the scripts before running them. No cloud account is required.

```powershell
.\scripts\devcore-demo.ps1
.\tests\devcore-first-run.ps1
```

The check compares documentation with the current skill contract and
exercises the temporary example using native PowerShell. It repeats the
example with ripgrep when that executable is installed.

## Report a selection problem

Open a [GitHub issue](https://github.com/beta-tom2/albert-devcore/issues/new)
with a small synthetic example. Include the following details.

- OS and Git version, plus Node.js or PowerShell version as applicable
- The command, example file names and a short description of the task
- Expected files, actual files and one sentence on why the difference matters
- Whether the demo passed and whether the problem repeats in a fresh checkout

Do not attach private repositories, real credentials, customer files,
machine paths, registry data or raw session logs. Use fictional paths and
content. Use [private reporting](SECURITY.md) for sensitive issues.

## Propose a change

Discuss the scope in an issue before a large change. Keep patches focused
and preserve Windows PowerShell 5.1 support for the Windows toolkit. Add a failing example for a bug
and run the applicable checks, including the following for packet changes.

```powershell
.\tests\devcore-first-run.ps1
.\tests\ados-smoke.ps1
git diff --check
```

Include the problem, reproduction, changes, exact checks run and any untested
conditions. Keep provider routing manual. Avoid adding network calls, global
installation steps or machine-specific defaults to local examples.

The project ships three local skill packages under `skills/`. References to
other tools in the inventory are separate from those packages. Keep third-party
source, licenses and attribution distinct. Only submit material you have the
right to contribute under the [MIT license](LICENSE).

## Maintainer release

Normal pull requests and pushes only run checks. Review the version, first
changelog section and downloads before merging. An exact main commit subject
of `Release DevCore 1.0.0` (substitute the stable version reported by the CLI)
opts into publication after the platform matrix and PowerShell job pass.
This creates a GitHub release at that commit. Never reuse an existing tag.
