# Security

Please [report a vulnerability privately](https://github.com/beta-tom2/albert-devcore/security/advisories/new).
Include the DevCore version or commit, operating system, affected command,
expected boundary and a minimal reproduction with invented data. Remove
credentials, real source, personal paths and raw logs. Please keep sensitive
details out of public issues and pull requests.

The maintainer reviews reports against the latest release and main branch.
Older snapshots may require an upgrade. Fixes and advisories are coordinated
through GitHub.

## Before running a command

- Use trusted local repositories. Inspect scripts and optional dependencies.
  Verification may execute project code. TypeScript helpers can load project
  dependencies. Optional provider and publication workflows have separate
  permissions and may access services.
- The portable planner reads source locally and emits file names and counts.
  Review paths before sharing. Names, shell history and Git metadata can reveal
  information even when the file contents are omitted.
- The full Windows toolkit can write reports under `.ai/` and update Git's
  local exclusion file. Check `git status` before committing. Already tracked
  files can remain visible in Git. Ignore rules and name filters cannot reliably
  identify secrets.
