# Contributing to DevCore

## Reproduce the first run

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

- Windows, PowerShell and Git versions, and whether ripgrep is installed
- The command, example file names and a short description of the task
- Expected files, actual files and one sentence on why the difference matters
- Whether the demo passed and whether the problem repeats in a fresh checkout

Do not attach private repositories, real credentials, customer files,
machine paths, registry data or raw session logs. Use fictional paths and
content. Report sensitive issues privately to the maintainer.

## Propose a change

Discuss the scope in an issue before a large change. Keep patches focused
and compatible with Windows PowerShell 5.1. Add a failing example for a bug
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
right to contribute.
