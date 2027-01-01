# Albert DevCore roadmap

## 1.3 and the next four milestones

[Подробный план на русском](docs/ROADMAP_RU.md) · [Field results and limitations](bench/compare/COHORT.md)

1.3 adds a shortlist, privacy-aware counts, and optional tracking of edited
moves. The shipped default reached 51.75% mean top-three hits per commit
against 59.80% for Repowise across 688 changes in 12 new projects. The
95% interval for the gap was −14.83 to −3.40 percentage points. The
comparison remains open.

1.2 introduced [adaptive history](docs/HISTORY.md), [HTTP service traces](docs/SERVICES.md),
[scoped symbol hints](docs/SYMBOLS.md) and [test execution evidence](docs/IMPACT.md).
The next steps are targets. None of the four broad comparisons has passed its full gate.

| Target | Work | Acceptance on fresh data |
| --- | --- | --- |
| 1.3 · Git | Shipped. Next check sparse links on unseen module layouts | [Default below target](bench/compare/COHORT.md). Repeat all three measures on fresh projects |
| 1.4 · Services | Imported handlers, nested routers, service identity and data access calls | 100 routes plus 50 decoys, ≥95% precision and ≥90% recall. Score 50 complete database traces separately |
| 1.5 · Symbols | Scoped resolution in JS, TS, Python, Java, C#, Go, Rust and Kotlin | ≥95% precision and ≥90% recall per language on 50+ calls and 25+ decoys each |
| 1.6 · Tests | Revision-bound evidence, per-case IDs and multi-file changes | 100 patches across four stacks, ≥98% recall and zero false claims of execution |
| 1.7 · Recheck | Freeze projects, versions and targets before both measurements | Repeat on new projects and publish mistakes, latency, memory, setup costs and three-OS verification |

For each higher-is-better metric, the lower bound of a paired 95% interval
must stay within two percentage points of Repowise or above. Resample projects
then changes. Claim an advantage only when this bound exceeds zero in two
independent rounds without other regressions. Insufficient data leaves the
question open. Keep paid APIs optional and preserve path exclusions.

## Earlier milestones

## v0.1 - Working foundation

- [x] environment doctor and safe project adoption;
- [x] repository map, session context, routing, and prompt packets;
- [x] bounded read-only Ollama runner and local diff review;
- [x] Windows PowerShell 5.1 and zero-paid-API policy.

## v0.2 - Context and repair memory

- [x] change-aware import and test maps;
- [x] repair history and similar-fix search;
- [x] Heat Map, Knowledge Graph, Fix DNA, Night Audit, and handoff;
- [x] ADOS as the single preparation entry point.

## v0.3 - Efficient and evidence-driven ADOS

- [x] Incremental Hash Index and Symbol Index;
- [x] Elastic Context budgets;
- [x] Error Fingerprinting, Regression Memory, ADR Memory, and Negative Memory;
- [x] Log Compressor, Scope Guard, Verification Ladder, and Evidence Gate;
- [x] ATLAS, NAVIRA, BPMN Studio, and generic project adapters;
- [x] Checkpoint/Resume, Queue Engine, and read-only Night Mode;
- [x] local usage analytics and deterministic A/B benchmark;
- [x] PowerShell 5.1 integration smoke test.
- [x] Windows PowerShell 5.1 CI for parser, smoke, and clean-worktree verification.

## v0.3 follow-up

- [x] bounded compiler-backed reference resolution when a project already provides local TypeScript;
- [x] optional, preview-first Windows Task Scheduler management for Night Mode with explicit install and uninstall confirmation;
- [x] project-owned health thresholds and bounded local trend baselines;
- [x] richer test-to-symbol association for monorepos with bounded focused-test execution;
- [x] PR evidence summary generated from the local Evidence Gate artifacts, with repository-state freshness validation.

No roadmap item may require a paid third-party AI API. Ollama remains read-only, and protected work continues to require Codex-level review.

## v0.4 - Autonomous and approval-aware execution

- [x] single-task queue leases with stale-lease recovery and bounded retries;
- [x] central route enforcement for deterministic, Ollama, and Codex work;
- [x] bounded read-only Ollama first pass only after an explicit manual route;
- [x] generated Codex handoff with exact completion and release commands;
- [x] Draft-PR-only background-agent contract with protected-domain stops;
- [ ] revalidate configured project schedules against the accepted runtime revision after promotion.

## Reliability follow-up

- [x] read-only status for actual runtime, installed core file hashes, lineage and existing Windows schedules;
- [x] explicit checkpoint freshness states without promoting old verification evidence;
- [x] MANUAL_ONLY enforcement in the dispatcher route, including negative prefix cases;
- [x] shared skill contract and task-local behavioral scenario definitions;
- [x] record five fresh-agent observations across four task patterns, including saved cloud-router recovery, with original fixtures and independent file-scope checks;
- [ ] verify implicit global skill discovery in a fresh laptop Codex session and complete remaining scenario coverage;
- [ ] promote the reviewed candidate and verify the canonical scheduled runtime.

Checked code capabilities do not imply that a schedule, publisher, external
provider or cloud worker is installed or currently active. Deployment state is
established from actual configuration and recent results.
