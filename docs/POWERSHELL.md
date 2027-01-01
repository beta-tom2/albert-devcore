# Tracing PowerShell commands

Find the callers of a function defined in a script or module. For example, from
the DevCore checkout on Windows, after [setting up the optional parser](GRAPH.md#optional-function-analysis):

```powershell
$python = "$HOME\.devcore-parser\Scripts\python.exe"
node devcore.mjs plan --project . --focus scripts/devcore-files.ps1 --symbol Get-DevCoreProjectFiles --depth 2 --budget 1048576 --ast-python $python --json
```

Change the focus and symbol to inspect your own project. Use `Name@line`
when two declarations in a single file share the same name. The same calls
work on Linux and macOS with the absolute path to the Python interpreter.
Analysis reads text only. It never imports modules into a shell, runs the
scripts or evaluates manifest expressions.

## Two levels of evidence

- The default file graph accepts literal `$PSScriptRoot` references in dot sourcing
  and `Import-Module`, including `Join-Path` with a literal child path. It can
  reuse a simple variable set earlier in the file. A second assignment disables
  that hint. A manifest can reference its `RootModule` or `ModuleToProcess`.
  File path spelling must match an admitted path, including case.
- With `--ast-python`, the worker reads PowerShell command and function nodes,
  matches names case-insensitively and searches enclosing functions, the file
  and direct imports. It handles simple literal lists in `FunctionsToExport`
  and `Export-ModuleMember -Function`. Conflicting destinations stay ambiguous.
  Without any explicit import it can still suggest a single top-level script
  declaration from another file. These fallback links are weaker evidence.

## Reading the result

The optional grammar can reject valid scripts that contain native arguments
such as `--date=short`, trailing digits in switches, `-cnotin`, property lists
and escaped line breaks. After an initial parse error the worker retries once
with these tokens simplified in memory. Every byte offset and line number
stays fixed. A modified name cannot become a function or call target.
`syntax.powershellNormalized` counts files accepted only on retry. Files that
still contain syntax errors are omitted from the call graph and count toward
`syntax.errors`. The result then carries a partial flag.

These are review hints. The optional parser cannot certify PowerShell validity,
execution order, alias resolution, dynamic command names, computed paths,
scope changes or module availability. Check important links at the reported
locations and use the native PowerShell parser and tests to validate scripts.
