![Albert DevCore](docs/devcore.webp)

# Albert DevCore

[![Tests](https://github.com/beta-tom2/albert-devcore/actions/workflows/ados-windows.yml/badge.svg?branch=main)](https://github.com/beta-tom2/albert-devcore/actions/workflows/ados-windows.yml) · [MIT](LICENSE) · [Download](https://github.com/beta-tom2/albert-devcore/releases/latest) · [Русский](docs/START_RU.md)

**[Настройки для ChatGPT и Codex](docs/START_RU.md)** · [Три примера работы](docs/START_RU.md#примеры) · [Программа для Git](docs/PORTABLE_RU.md)

**You edited a price calculation. Which checkout test should you open?**
DevCore builds a reading list from your Git working tree. It pairs the edit
with consumers and tests, explains each choice and shows what fell outside
your byte budget. Open a file at a matching line in VS Code, read the plan
in your terminal, or ask your coding assistant for it over MCP.

**[Interactive demo](https://beta-tom2.github.io/albert-devcore/)** · [VS Code extension](vscode/README.md) · [MCP setup](docs/MCP.md) · [Comparison with Repowise](docs/COMPARISON.md)

## New in 1.20 · See what changed nearby

Suppose a checkout test has started changing with a new payment panel.
Your price calculation has been quiet. Its old companions may still fill
all three slots. DevCore now checks recent small edits for a neighbor
worth reading. It can replace one lower suggestion. The first suggestion,
list length and privacy filters stay fixed.
[Read the evidence with `history --explain`](docs/HISTORY.md).

Across **512 new JS/TS projects** DevCore found a related file in the
top three on 123,558 of 187,236 queries, up 1,215 from 1.19. Giving each
commit equal weight, DevCore scored 52.56% against 51.17% for Repowise
0.66.0. DevCore led all four point estimates in both cohorts. Three
measures had positive 95% lower bounds in both. The per-commit intervals
still include zero.

For changes to 3–5 files in single projects DevCore gained 61 hits.
Repowise still led 55.46% to 53.19% per commit.
[Read the comparison](bench/compare/RELEASE_120.md) or
[explore the results](https://beta-tom2.github.io/albert-devcore/roadmap/).

Follow a [four-hop chain through Vue and Svelte](docs/GRAPH.md) or
[flat Rust import groups](docs/IMPORTS.md). A [Python study](bench/compare/IMPACT_19.md)
checked changed-line attribution against separate CPython traces on two projects.

## Review a change across files

- [Git suggestions](docs/HISTORY.md) can draw on other changes in the
  same folder. A direct edit count of zero marks an indirect lead. Check
  the [release comparison](bench/compare/RELEASE_117.md).
- [PowerShell](docs/POWERSHELL.md) now follows local scripts, module
  manifests and named functions. The optional parser can recover from
  common grammar errors without running any scripts.
- [Test impact](docs/IMPACT.md) connects changed lines to individual
  cases and detects changes to a saved recording. Use the
  [coverage converter](docs/IMPACT_NATIVE.md) for isolated Jest, Vitest,
  pytest, JUnit or Go reports. Keep your full test suite.

```sh
node devcore.mjs history --project ../shop --focus src/pricing.ts --explain
node devcore.mjs impact --project ../shop --changes --last-commit --cases coverage/cases.json --json
```

The second command requires your own coverage from the current revision.
[Four runners and 100 controlled patches](bench/compare/IMPACT_16.md)
explain how we checked the mapping.

## Trace the right function

If a checkout has three different functions named `price`, select one by file
and declaration line. Find the callers of just that implementation. The
[optional parser](docs/GRAPH.md#optional-function-analysis) runs locally.

```sh
node devcore.mjs plan --project ../shop --focus src/Fee.java --symbol price@23 --depth 4 --ast-python "$HOME/.devcore-parser/bin/python"
```

[See how imports and scopes work](docs/SYMBOLS.md) in JavaScript, TypeScript,
Python, Java, C#, Kotlin, Go and Rust. [Check the line-level results](bench/compare/RELEASE_15.md)
for each language, including TSX separately. These are static hints.
The quick start, Git history and service commands work without a parser.

## Follow a request beyond the route

Which table could a change on the orders screen affect? Start with a client
file, add the API checkout and inspect the path and line at each step.

```sh
node devcore.mjs services --project ../shop --focus src/orders.ts --peer ../api --target-root 1
node devcore.mjs messages --project ../shop --focus src/publish.ts --peer ../worker
```

- Follow [Express or FastAPI routes](docs/SERVICES.md) through supported
  router mounts, handlers and one data-access helper to SQL, Prisma or
  Supabase hints. Select a root explicitly when two APIs use the same path.
- Find [Next.js, Django, Spring and ASP.NET registrations](docs/FRAMEWORKS.md).
  The depth differs by framework. Review candidate locations before relying on them.
- Match [literal gRPC contracts and selected queue clients](docs/MESSAGING.md).
  No request is sent. A gRPC declaration does not identify a running server.
- See [the HTTP and Git evaluation](bench/compare/RELEASE_14.md) and
  [руководство на русском](docs/PORTABLE_RU.md).

## Which other file should I check?

```sh
node devcore.mjs history --project ../shop --focus src/pricing.ts --explain
```

The three suggestions now use commit distance, edit size, folder structure
and test naming. Weak hints are labeled. Use `--classic` to restore the
1.3 order, or inspect [the full recurring list](docs/HISTORY.md).
The history command keeps default path filters and works offline.

## From the client to the test

If the order total changes in your web app, where should you look next?
DevCore can suggest a matching API handler in another checkout. When you
have a coverage recording it can also name the tests that ran a changed line.

| Question | Command or guide |
| --- | --- |
| Which files tend to change together? | [Git history](docs/HISTORY.md) · up to 12,000 commits for a single sparse focus |
| Which API handler and table might this page use? | [Service traces](docs/SERVICES.md) · one local project and up to four peers |
| Which of two identically named functions might be called? | [Optional symbol analysis](docs/SYMBOLS.md) · modules, aliases and local names |
| Which test cases executed a changed line? | [Test impact](docs/IMPACT.md) · LCOV, coverage.py contexts and isolated case reports |

`services`, `messages`, `impact` and the forecast shortlist are CLI features.
Cross-project scanning and report import require explicit paths.
[Earlier 1.2 results on nine repositories](bench/compare/FIELD.md) ·
[Дорожная карта и критерии сравнения](docs/ROADMAP_RU.md)

## Trace a change beyond the first import

```sh
node devcore.mjs plan --project ../shop --focus src/pricing.ts --depth 4 --history
```

Follow a chain up to eight links, locate a test in a different
package and spot files that repeatedly changed together. The same controls
are available in VS Code and MCP. A one-hop plan remains the default.

- [Graph and history](docs/GRAPH.md) · Bidirectional search, trace paths and Git evidence.
- [Import rules](docs/IMPORTS.md) · 35 language and format families, including Python, Go, Rust, Java and C#.
- [Optional Tree-sitter](docs/GRAPH.md#optional-function-analysis) · Inspect possible calls to a selected function in a trusted Python environment.
- [Side-by-side runs with Repowise](bench/compare/README.md) · Two synthetic projects and a separate history replay.

## Earlier measurements

The planner can now connect `pricing.ts` to `checkout.test.ts` through an
import, even if the test never mentions the name of the function you edited.
It follows direct relative JS/TS links within eligible files. No persistent
index, telemetry or network service is required by the planner.

On [six historical JavaScript changes](bench/README.md), DevCore 1.0
selected the co-edited test **5 times**, up from **3** in 0.5. Both used a
32 KiB limit per change. The larger plans cost an extra 15,959 source tokens
in total. A 278,055-byte test exceeded the limit. The benchmark includes
that miss and a reproducible offline replay.

## Try it in a terminal

With Node.js 20+ installed, unpack [the portable CLI](https://github.com/beta-tom2/albert-devcore/releases/download/v1.20.0/devcore-portable-1.20.0.zip) or clone the repo.
From its root, run the in-memory example. No install step, account or API key.

```sh
node devcore.mjs demo
```

![Terminal replay showing the invoice demo and a change review](docs/demo.gif)

The demo selects the implementation and test (81 bytes together) and skips
a 69-byte copy. Those are source bytes in a four-file fixture. Your results
will depend on your project.

<details>
<summary><strong>View three terminal examples</strong> · search, review and byte limits</summary>

### 1. Find the implementation

The demo looks for `InvoiceTotal`. Its name appears in the source, while
the test has a matching file name. The planner skips an identical copy.

![Invoice lookup selects two files and skips a duplicate](docs/screens/lookup.png)

### 2. Spot a test outside the diff

In a six-file sample shop, Git shows one modified file. DevCore suggests
a second file to read, the existing cart test. Check what it actually covers.

![A changed shopping cart and its unchanged test](docs/screens/changes.png)

### 3. See what the budget leaves out

Set the limit to 100 bytes. The 64-byte implementation fits. The 76-byte
test no longer fits, so the planner flags the result as partial.

![One candidate exceeds the remaining budget](docs/screens/budget.png)

These panels use real CLI output from sample projects. The colors and
summary captions are for presentation.

</details>

## ChatGPT instructions and Codex skills

The [Russian starter guide](docs/START_RU.md) includes a short block to
paste into a ChatGPT project and an example for testing it. It adapts the
review principles for chat. It does not install software or grant file access.

For local Codex, [download the three skills](https://github.com/beta-tom2/albert-devcore/releases/download/v1.20.0/devcore-skills-1.20.0.zip)
([SHA-256](https://github.com/beta-tom2/albert-devcore/releases/download/v1.20.0/devcore-skills-1.20.0.sha256)).
Review the three folders in `skills/` before copying them into
`.agents/skills/` in a trusted checkout. Preserve any existing customizations.
The [router](skills/albert-skill-router/SKILL.md), [architecture reviewer](skills/albert-architecture-review/SKILL.md)
and [design director](skills/albert-design-director/SKILL.md) are separate
from the portable CLI. See [Codex skill discovery](https://developers.openai.com/codex/skills/).

## Use your own repository

Replace `../my-project` with the root of a trusted local Git checkout.
Use a symbol for a focused search, or review the changes since HEAD.

```sh
node devcore.mjs plan --project ../my-project --task InvoiceTotal
node devcore.mjs plan --project ../my-project --focus src/pricing.ts
node devcore.mjs plan --project ../my-project --changes --budget 8192
node devcore.mjs plan --project ../my-project --changes --exclude fixtures --json
```

The portable command reads files locally. It prints relative paths, reasons
and sizes, leaves the working tree alone and never calls a model. Review the
paths before sharing. Check the suggested tests for actual coverage.

| Goal | Start here |
| --- | --- |
| Install in VS Code | [Download VSIX](https://github.com/beta-tom2/albert-devcore/releases/download/v1.20.0/albert-devcore-1.20.0.vsix) · [Commands and requirements](vscode/README.md) |
| Use one read-only tool in an assistant | [Local MCP](docs/MCP.md) |
| Help improve the planner | [Share a real review outcome](https://github.com/beta-tom2/albert-devcore/issues/new?template=field-report.md) |
| Review a change on Linux, macOS or Windows | [Portable CLI](docs/PORTABLE.md) · [Русский](docs/PORTABLE_RU.md) |
| Save Markdown context, checkpoints or verification results on Windows | [PowerShell setup](#windows-toolkit) · [Русский](docs/QUICKSTART_RU.md) |
| Report a missed file or contribute a test | [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) |
| Inspect the release | [Changelog](CHANGELOG.md) · [Third-party notices](THIRD_PARTY_NOTICES.md) |

## Windows toolkit

The full toolkit runs independently of the portable CLI. DevCore builds
Markdown reading lists. ADOS adds checkpoints and verification across sessions.

From the repository root in **Windows PowerShell 5.1** with **Git for Windows**
on PATH, review and run the [self-contained demo](scripts/devcore-demo.ps1).

```powershell
.\scripts\devcore-demo.ps1
```

The example asks DevCore to check `InvoiceTotal`. It runs the actual packet
builder in a temporary Git repository. Of four example files, it should choose
one implementation and its test, skip a byte-identical copy and leave out
unrelated code. It also checks that ignored local notes stay out of the list.
The demo removes the temporary project. No ChatGPT account, model, API key,
Node.js, global skill installation or project registration is required.
The byte count measures only the identical content skipped in this example.

### Check an existing project

Check a trusted local checkout first. The second command previews adoption.

```powershell
.\scripts\devcore-check.ps1 -ProjectPath "C:\path\to\repo"
.\devcore.ps1 adopt -ProjectPath "C:\path\to\repo" -DryRun
```

To build a reading list directly, replace both the path and the example task.

```powershell
.\devcore.ps1 packet -ProjectPath "C:\path\to\repo" -Task "Check InvoiceTotal"
Get-Content "C:\path\to\repo\.ai\context\prompt-packet.generated.md"
```

`packet` writes local reports in `.ai\context` and appends missing ignore
rules to Git's local exclude file. It does not send files to a model.
Review reports before sharing. They can contain local paths, file names and
commit metadata. Explicit project entry points, tracked files and changed
files can still appear. Git ignore rules are not a confidentiality filter.
Only run verification on code you trust, as project tests can execute code.

[Report a problem or contribute](CONTRIBUTING.md) · [На русском](docs/QUICKSTART_RU.md)

<details>
<summary><strong>Full Windows command reference, automation and trust boundaries</strong></summary>

## Principles

- no paid AI APIs;
- Codex is used for architecture, critical code, and final verification;
- Ollama is limited to bounded read-only tasks;
- deterministic tools run before model work;
- context is assembled incrementally instead of rereading the repository;
- existing AGENTS.md and repository-specific rules remain authoritative;
- generated memory and analytics remain local by default;
- Windows PowerShell 5.1 compatibility is required.

## DevCore command reference

The commands below are independent examples. Start with the demo above.
`adopt` can modify a target project and its local registration. `local` uses
an explicitly selected local model. Review the arguments before running either.

```powershell
.\devcore.ps1 doctor
.\devcore.ps1 adopt -ProjectPath "C:\path\to\repo"
.\devcore.ps1 register -ProjectPath "C:\path\to\repo"
.\devcore.ps1 projects
.\devcore.ps1 registry-repair
.\devcore.ps1 update -ProjectPath "C:\path\to\repo"
.\devcore.ps1 route -Task "Review README wording"
.\devcore.ps1 packet -ProjectPath "C:\path\to\repo" -Task "Fix a friends bug"
.\devcore.ps1 local -ProjectPath "C:\path\to\repo" -Task "Review documentation" -Files @("README.md")
.\devcore.ps1 review -ProjectPath "C:\path\to\repo"
```

## ADOS commands

ADOS orchestrates DevCore, incremental indexes, project memory, verification evidence, local queues, audits, and handoffs. It prepares work and verifies evidence; it does not silently edit product code or call a paid model API.

```powershell
.\ados.ps1 doctor

.\ados.ps1 status -ProjectPath "C:\path\to\repo" -IncludeSchedules -Json

.\ados.ps1 start `
  -ProjectPath "C:\path\to\repo" `
  -Task "Fix the error when adding a found user as a friend"

.\ados.ps1 analyze `
  -ProjectPath "C:\path\to\repo" `
  -Task "Prepare the next safe project stage"

.\ados.ps1 night `
  -ProjectPath "C:\path\to\repo"

.\ados.ps1 scheduler `
  -ProjectPath "C:\path\to\repo" `
  -SchedulerAction preview `
  -DailyAt "03:00"

.\ados.ps1 dispatch `
  -ProjectPath "C:\path\to\repo" `
  -DispatchAction run

.\ados.ps1 health `
  -ProjectPath "C:\path\to\repo"

.\ados.ps1 handoff `
  -ProjectPath "C:\path\to\repo"

.\ados.ps1 resume `
  -ProjectPath "C:\path\to\repo"

.\ados.ps1 checkpoint `
  -ProjectPath "C:\path\to\repo" `
  -Task "Fix the friends flow" `
  -CheckpointPhase handoff

.\ados.ps1 verify `
  -ProjectPath "C:\path\to\repo" `
  -Task "Fix the friends flow" `
  -AllowedScope @("src\friends", "tests\friends") `
  -MaxVerificationLevel 3

.\ados.ps1 pr-summary `
  -ProjectPath "C:\path\to\repo"

.\ados.ps1 queue `
  -ProjectPath "C:\path\to\repo" `
  -QueueAction add `
  -Task "Prepare the next read-only audit" `
  -Priority normal

.\ados.ps1 benchmark `
  -ProjectPath "C:\path\to\repo" `
  -Task "Fix the friends flow"

.\ados.ps1 stats `
  -ProjectPath "C:\path\to\repo"

.\ados.ps1 failure `
  -ProjectPath "C:\path\to\repo" `
  -Task "Fix the friends flow" `
  -LogPath ".\test-output.log"

.\ados.ps1 remember-regression `
  -ProjectPath "C:\path\to\repo" `
  -Task "Fix the friends flow" `
  -RegressionCommand "npm test -- friends" `
  -Files @("src\friends.ts", "tests\friends.test.ts")

.\ados.ps1 remember-negative `
  -ProjectPath "C:\path\to\repo" `
  -Task "Fix the friends flow" `
  -Attempt "Change RLS" `
  -Outcome "Not the root cause" `
  -Files @("src\friends.ts")
```

`start` saves a pre-change checkpoint, detects the project adapter, refreshes local memory, builds symbol-aware elastic context, and creates the prompt packet and handoff. `verify` refreshes deterministic indexes, runs Scope Guard, the bounded Verification Ladder, and Evidence Gate, then writes a bounded PR evidence summary. When a current test-to-symbol map finds at most 12 JavaScript or TypeScript tests under a recognized package runner, level 3 runs those package-local tests; otherwise it safely falls back to the existing full-suite behavior. `pr-summary` regenerates that summary without rerunning checks and marks it `NOT_READY` if the repository changed after Evidence Gate. A task is reported as `VERIFIED` only when required evidence was actually observed.

### Observed runtime, skills and memory status

`status` is read-only, including outside a project. It reports the actual runtime
path, Git revision and dirty state; verifies the installed owned skill files
against this runtime's lock; and compares package lineage with the shared skill
contract. Use `-SkillsRoot` for an explicit installation and
`-ExpectedRuntimeCommit` for an explicit expected local ref or commit.

`-IncludeSchedules` inspects existing ADOS Night task metadata and the script
path/revision each task actually invokes. It never runs or changes those tasks.
Configuration, a local snapshot and a publication receipt are separate
observations. This local status command does not verify current cloud freshness.

`checkpoint` records a meaningful decision, implementation boundary, blocker or
handoff in the existing task record. It does not run verification. `resume`
reports branch, revision and worktree changes, including legacy unknown
baselines, and keeps old evidence separate from the current verification state.

The three owned skills share [behavior contract 1.2.0](docs/SKILL_BEHAVIOR_CONTRACT.md).
Package metadata, exact file hashes and observed behavior are separate evidence.

Use the [owned-skill update manager](docs/SKILL_UPDATES.md) to preview an upgrade
or restore. It compares the exact installed and proposed files, checks both
reviewed digests, and saves a verified backup before replacing the three owned
packages. Other installed skills and their vendor lock remain outside its scope.

## ADOS modules

### Portable project memory

Use the [project-state contract](docs/ADOS_PROJECT_STATE.md) to export a bounded,
revision-addressed checkpoint for another session. Configure explicit document
sources in `.ados/state-export.json`, then run:

```powershell
.\ados.ps1 state-export -ProjectPath "C:\path\to\repo"
.\ados.ps1 state-validate -SnapshotPath "C:\path\to\repo\.ai\local-output\project-state.json"
.\ados.ps1 state-read -SnapshotPath "C:\path\to\repo\.ai\local-output\project-state.json"
```

The default output stays local. Export does not push data or start an external
service. Publish a reviewed snapshot in its own project's authorized repository;
keep private project data out of public DevCore. Accepted main, observed drafts,
checkpoint verification and release readiness remain separate claims.

The optional [state publisher](docs/ADOS_STATE_PUBLISH.md) has a read-only default:

```powershell
.\ados.ps1 state-publish -ProjectPath "C:\path\to\repo" `
  -ExpectedRemoteCommit '<observed full destination branch SHA>'
```

It requires an explicit project configuration and an existing non-default review
branch. `-ConfirmPublish` adds the reviewed snapshot to that branch; the command
reports verified publication only after checking the remote commit and exact
file bytes. It does not enable continuous synchronization or change a scheduler.

Queue completion now requires current evidence for the claimed task. Renew a
still-valid lease using `dispatch -DispatchAction renew -QueueId ...
-DispatchLeaseId ...`; expiry never grants the old worker permission to continue
writing shared files. Skill installation uses the policy and hash-locked local
artifacts; it no longer performs unpinned package-manager downloads.

### Available modules

- Dispatcher: selects Codex, deterministic-first, or local-first execution.
- Change Detector: reads current Git state before broad repository context.
- Context Engine: generates maps, focused checks, and task packets.
- Repair Memory: indexes commit subjects and changed paths locally.
- Heat Map: ranks frequently and recently changed areas.
- Knowledge Graph: creates a lightweight import relationship graph.
- Fix DNA: records task terms, route, domains, and changed files.
- Night Audit: reports conflict markers, large files, TODOs, and repository status without editing code.
- Handoff: creates a resumable continuation packet.
- Incremental Hash Index: hashes source files and reuses imports and symbols when content did not change.
- Symbol Index: maps functions, classes, types, and other language-level declarations to files and lines.
- Compiler Reference Resolver: optionally uses a project-local TypeScript language service with strict time and result limits; it never installs dependencies.
- Test-to-Symbol Map: associates tests with source files using relative imports, unique symbols, matching stems, and monorepo package boundaries.
- Elastic Context: chooses a risk-based budget, prioritizes repository entrypoints, and removes duplicate file content by SHA-256.
- Error Fingerprinting: normalizes failures into stable local signatures and recurrence counts.
- Regression Memory: links bugs, related files, and approved deterministic regression commands.
- ADR and Negative Memory: retrieves accepted decisions and rejected approaches relevant to the current task.
- Log Compressor: keeps the first root failure, useful stack frames, and repeat counts instead of full noisy logs.
- Scope Guard: compares post-checkpoint changes with explicit allowed scope and protected paths.
- Verification Ladder: stops at the requested level and records each observed check.
- Evidence Gate: refuses a verified status when diff, checks, scope evidence, or secret scanning is missing.
- PR Evidence Summary: creates a copy-ready local Markdown report and rejects stale Evidence Gate artifacts using a repository-state fingerprint.
- Project Adapters: detects ATLAS, NAVIRA, BPMN Studio, and generic web/mobile boundaries, supplies repository entrypoints, and never rewrites project settings.
- Checkpoint and Resume: records task, branch, HEAD, baseline changes, and continuation phase.
- Queue Engine: maintains a local priority queue; queue inspection never executes a task by itself.
- Night Mode: refreshes indexes, decisions, audits, queue status, and usage summaries without model calls or product-code changes.
- Night Mode Scheduler: previews, installs, inspects, or removes one project-scoped Windows task; install and uninstall require explicit confirmation and use the current interactive user with Limited privileges.
- Autonomous Dispatcher: leases one queued task, applies the central route policy, optionally runs bounded read-only Ollama, prepares Codex context, and requires the exact lease for completion or release.
- Project Health and Trends: compares deterministic metrics with optional project-owned `.ados/health.json` thresholds and keeps a bounded local trend history.
- Usage Analytics: records local stage duration and byte-selection estimates, not claimed billing data.
- A/B Benchmark: compares fixed lexical selection with elastic symbol-aware selection using deterministic proxy metrics.

Architecture details are in `docs/ADOS_ARCHITECTURE.md`.

### Autonomous queued work

Add work to the local queue, then let a Codex or ChatGPT Scheduled Task call the dispatcher:

```powershell
.\ados.ps1 queue -ProjectPath "C:\path\to\repo" -QueueAction add -Task "Review README wording" -Priority low
.\ados.ps1 dispatch -ProjectPath "C:\path\to\repo" -DispatchAction run
```

The dispatcher claims at most one task with a time-bounded lease and writes `.ai/queue/dispatch.generated.json` plus a concise agent handoff. A second run returns `BUSY` until the lease is completed, released, or expires. MANUAL_ONLY routing keeps work in Codex unless the task explicitly requests Ollama; an explicit local first pass remains bounded and read-only. Protected work remains Codex-owned. The dispatcher rejects unsupported external API routing before leasing a task. Completion and release require the exact queue ID and lease ID. The dispatcher never merges, deploys, or changes production.

The recommended background agent prompt and lifecycle are documented in `docs/ADOS_AUTONOMOUS_DISPATCHER.md`. For local-project Scheduled Tasks, keep the computer on, ChatGPT desktop running, and the repository available at its configured path.

### Optional Windows schedule

Start with a non-mutating preview. It writes a local plan under `.ai/analytics/` and does not touch Windows Task Scheduler:

```powershell
.\ados.ps1 scheduler `
  -ProjectPath "C:\path\to\repo" `
  -SchedulerAction preview `
  -DailyAt "03:00"
```

After reviewing the preview, installation still requires an explicit confirmation flag. It creates one stable project-scoped task, runs only while the current user is logged on, uses Limited privileges, stores no password, and refuses to replace an existing task by default:

```powershell
.\ados.ps1 scheduler `
  -ProjectPath "C:\path\to\repo" `
  -SchedulerAction install `
  -DailyAt "03:00" `
  -ConfirmSchedulerInstall
```

Use `-SchedulerAction status` to inspect it. Removal is exact-name only and requires `-ConfirmSchedulerUninstall`. Replacing an existing task additionally requires `-ReplaceScheduledTask`. Moving the DevCore directory after installation requires reinstalling the task because the action stores the absolute local path to `ados.ps1`.

## Generated local files

ADOS may create files under:

```text
.ai/context/
.ai/memory/
.ai/analytics/
.ai/local-output/
.ai/index/
.ai/evidence/
.ai/checkpoints/
.ai/queue/
```

The orchestrator adds them to `.git/info/exclude` so they remain local even when a project does not yet contain shared ignore rules.

## Trust boundary

DevCore and ADOS do not give local models permission to modify product code. Local-model output, generated dependency maps, historical similarity, Heat Map scores, and audit findings are advisory until verified against source code, deterministic checks, and Codex review.

Security, authentication, permissions, RLS, migrations, production, releases, financial logic, dependencies, and architecture remain protected domains.

Built-in adapters add project-specific protected boundaries. ATLAS keeps live trading, broker access, real money, and risk gates protected. NAVIRA keeps Supabase RLS, SQL migrations, authentication, notifications, and production EAS builds protected. These adapters are advisory and do not modify the projects. A future project can provide `.ados/adapter.json` using `template/.ados/adapter.example.json` as a starting point.

Projects may also copy `template/.ados/health.example.json` to `.ados/health.json` and tune known thresholds. ADOS never creates or edits that project-owned file. Without it, conservative built-in thresholds are used. Health snapshots and reports remain local under `.ai/analytics/`; identical consecutive states replace the latest snapshot instead of growing history.

## Verification

Run the deterministic integration fixture under Windows PowerShell 5.1:

```powershell
.\tests\ados-smoke.ps1
```

The test creates an isolated Git fixture under `tests/.work/`, exercises the complete v0.4 pipeline, and expects `ADOS v0.4 smoke test: PASS`.

Pull requests that touch ADOS code run the same parser and smoke checks on a standard Windows runner using Windows PowerShell 5.1. The workflow is deterministic, read-only outside its disposable fixture, and does not call a model or paid API.

`rg` remains the preferred fast search path. When it is unavailable, prompt-packet candidate discovery falls back to bounded native PowerShell scanning, so a clean Windows machine can still run ADOS without installing another tool.

</details>
