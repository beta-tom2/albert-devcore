# Release notes

## 0.5.0 · 2026-12-31

Choose a few files to read before reviewing a change. The new portable CLI
works from an unpacked ZIP with Node.js 20+ and uses Git for real projects.

```sh
node devcore.mjs demo
node devcore.mjs plan --project ../my-project --changes --budget 8192
```

- Find paths by task or by local changes. See selection reasons, matching test
  names, duplicate bytes, omitted files and a machine-readable JSON plan.
- Exclude specific paths. Separate same-named sources in different packages.
  Read [the portable guide](https://github.com/beta-tom2/albert-devcore/blob/v0.5.0/docs/PORTABLE.md)
  or [начать на русском](https://github.com/beta-tom2/albert-devcore/blob/v0.5.0/docs/PORTABLE_RU.md).
- Try the Windows toolkit with a self-checking demo and a read-only project
  readiness check. Download the full source for PowerShell and ADOS.
- Fix scans of ignored untracked files during indexing, graph construction
  and night audits. Respect explicit context budgets, handle new Git
  repositories and reduce repeated work when counting deleted files.
- Add an MIT license, contribution guide, private security reporting and
  regression checks for the CLI and Windows toolkit.

Test selection is a filename heuristic. Use a trusted primary Git checkout.
Inspect paths before sharing. The portable tool reads UTF-8 text with size
limits and does not run project tests or send files to a model.

[Report a missed file](https://github.com/beta-tom2/albert-devcore/issues/new/choose)
with a small, fictional example. Please leave out private paths and code.
