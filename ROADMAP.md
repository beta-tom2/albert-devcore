# Albert DevCore roadmap

## 1.20 · Recent work outside the shortlist

[Русская дорожная карта](docs/ROADMAP_RU.md) · [Study](bench/compare/RELEASE_120.md) · [Ranking](docs/HISTORY.md)

On AM and AN, 1.20 corrected 62 of the 1,834 answered misses
on 3–5 files in single projects. It also lost 12 old hits, leaving
1,784 misses. The 512 fresh projects gave 1,215 additional top-three
hits over 1.19 overall. Both fresh cohorts passed parity against Repowise.
The per-commit intervals in both groups still include zero.

The new single projects gained 61 hits on 3–5 files. Repowise stayed
ahead by 2.28 points per commit. With the current focus filter, even
perfect answer coverage on eligible inputs would leave a gap of 213
answers on this slice. Keep that limit visible when evaluating ranking.

## 1.19 · Top three per commit

[Русская дорожная карта](docs/ROADMAP_RU.md) · [Study](bench/compare/RELEASE_119.md) · [Ranking](docs/HISTORY.md)

On 192 fresh projects the top three gained 221 hits over 1.18. With equal
weight per commit the improvement was 0.525 percentage points (95%
interval +0.23 to +0.85). The first suggestion and list length stayed
fixed. Both cohorts passed parity against Repowise and led on all four
estimates after each project omission. Neither established a stable lead.

Single projects gained 28 hits on changes to 3–5 files. Repowise remained
ahead by 4.84 points per commit. Among 4,767 queries with an eligible
focus and target, 1,834 received a list that missed and eight got no list.
The next ranking experiment should focus on the 1,834 misses.

## 1.18 · File pairs and single projects

[Русская дорожная карта](docs/ROADMAP_RU.md) · [Comparison](bench/compare/RELEASE_118.md) · [Ranking](docs/HISTORY.md)

On 96 new projects, 1.18 gained 104 first hits over 1.17. The paired
95% interval was +0.13 to +0.54 percentage points. Single projects
gained 72 first hits, including eight on two-file changes. That gain
remained positive after each single-project omission. The two-file
deficit to Repowise in single projects was 125 first hits. Neither
cohort met the four-measure stability criterion. Even perfect coverage
of admitted paths would leave AK below the required lower bound.

## 1.17 · Recent co-edits and the first three suggestions

[Русская дорожная карта](docs/ROADMAP_RU.md) · [Comparison](bench/compare/RELEASE_117.md) · [Ranking](docs/HISTORY.md)

On 48 new projects, DevCore led Repowise on all four pooled estimates.
AJ passed the stability test, AI missed parity. Compared with 1.16,
small edits in single projects gained 22 top-three hits and four first
hits. The top-three rate per commit improved after every single-project
omission. The first-hit gain disappeared without one contributor.
The earlier AG and AH windows recovered 26 of 29 lost first hits.

## 1.16 · Source and test pairs

[Русская дорожная карта](docs/ROADMAP_RU.md) · [Comparison](bench/compare/RELEASE_116.md) · [Ranking](docs/HISTORY.md)

DevCore led on three of four pooled estimates against Repowise. Neither
cohort met the parity threshold. The 24 single projects lost three first
hits against 1.15 overall, including a loss of 16 on 2–5 files. The 24
monorepos gained ten overall. All 30 new top-three hits came from
monorepos. Two of the 33 earlier first hits lost on 2–5 files returned.

## 1.15 · Short co-edits and the first suggestion

[Русская дорожная карта](docs/ROADMAP_RU.md) · [Comparison](bench/compare/RELEASE_115.md) · [Ranking](docs/HISTORY.md)

Both independent groups missed parity with Repowise. Of eight lower
95% bounds, none cleared zero. Pooled first hits improved by eight over
1.14, including four on edits of 2–5 files. On the earlier AC and AD
windows the 19-hit deficit against 1.13 for 2–5 files remains. The
97+ slice kept 95 of the previous 97 net additional first hits.

## 1.14 · Repeated mass changes and first suggestions

[Русская дорожная карта](docs/ROADMAP_RU.md) · [Comparison](bench/compare/RELEASE_114.md) · [How to read the counts](docs/HISTORY.md)

In two fresh groups DevCore led Repowise on all four estimates with
default filters. Seven of eight lower confidence bounds were positive.
The exception was the top-three rate by commit in AC. Both groups
passed parity. In the 97+ slice DevCore gained 97 first hits on 1.13,
and at least 62 remained after omitting any one eligible project.
The independent stress sample gained 38 first hits in the same slice.

## 1.13 · Changes to three to five files

[Русская дорожная карта](docs/ROADMAP_RU.md) · [Comparison](bench/compare/RELEASE_113.md) · [Ranking](docs/HISTORY.md)

First hits on changes to 3–5 eligible files increased by seven compared
with 1.12. Removing any one project leaves at least two extra first hits.
On all sizes, DevCore gained 22 first hits over 1.12 and trailed Repowise
by 55. AB cleared all four comparison thresholds. AA missed all four.

## 1.12 · Two-file changes

[Русская дорожная карта](docs/ROADMAP_RU.md) · [Both comparisons](bench/compare/RELEASE_112.md) · [Default ranking](docs/HISTORY.md)

The first candidate lost 87 first hits on V/W. The final rule requires
at least as many co-edits as the original leader before a filename word
can promote a candidate. It preserves previous shortlist membership.

In 1,245 independent X/Y commits the final version gained one first hit
on two-file queries, lost two for 2–5 files combined and gained 33 across
all sizes versus 1.11. Both versions led Repowise on four estimates in
each group. The confidence intervals remain too wide for either group
to pass the predefined thresholds.

## 1.11 · Small edits and default Git suggestions

[Русская дорожная карта](docs/ROADMAP_RU.md) · [Both comparisons](bench/compare/RELEASE_111.md) · [History](docs/HISTORY.md)

The first candidate gained 164 first hits on R/S and missed Repowise
by 0.35 points on top-three accuracy per commit. The final candidate
keeps earlier suggestions in order and can fill a vacancy through an
exact two-file change with a recurring partner. Filters are unchanged.

On 24 separate T/U projects, 1.11 gained 55 first hits over 1.10.
Both versions led Repowise on the four pooled estimates. The final
candidate led on three estimates in T and four in U. Only U passed
the predefined parity thresholds. For 2–5 files, we gained two first
hits and four top-three hits. All four of these extra top-three hits
came from changes with three to five files.

## 1.10 · Mass changes and output files

[Русская дорожная карта](docs/ROADMAP_RU.md) · [Study and intervals](bench/compare/RELEASE_110.md) · [History options](docs/HISTORY.md)

On 24 new projects the default gained 71 first hits over 1.9 on 9,443
queries. Changes with 97 or more eligible files gained 31. Small commits
lost five. Every previous top-three suggestion survived. Repowise led on
the primary metric by 1.20 percentage points. The default led on the other
three pooled measures. P passed the parity check and Q missed it.

The separate `--tracked-outputs` flag allows selected JS/TS names in build
folders for trusted public repositories. It led on all four estimates in
P and Q, with 382 of its 430 extra first hits coming from DOMPurify.
The paired intervals leave uncertainty in both groups.

## 1.9 · First suggestions, large Git logs and import chains

[Русская дорожная карта](docs/ROADMAP_RU.md) · [Git comparison](bench/compare/RELEASE_19.md) · [Python line attribution](bench/compare/IMPACT_19.md)

On 23 new histories 1.9 gained 22 first hits over 1.8 on 8,013 queries,
including 10 on small changes. Large edits lost eight. Repowise led by
731 first hits overall. The two largest deficits came from Fuse and
webpack-cli. Keep both in the study. A bounded subdivision of Git logs
restored the missing Puppeteer window in a separate run.

Vue and Svelte now share JS/TS alias resolution across complete script
blocks. The graph handles renamed members of flat Rust use groups. In
two Python projects 1,679 links between tests and changed lines matched
a separate CPython trace.

## 1.8 · Small edits and large-change checks

[Русская дорожная карта](docs/ROADMAP_RU.md) · [Results and limitations](bench/compare/RELEASE_18.md)

On two new Git cohorts the default ranked a correct partner in its first
three suggestions on 57.12% of queries averaged by commit. The comparison
was 56.77% for 1.7 and 50.64% for Repowise. All four pooled intervals
against Repowise were positive. Each group separately included zero for
first hits. Keep small-change first hits under review. The separate mass
sample had 32 qualifying changes across 12 projects.

## 1.7 · Git history and review evidence

[Подробный план на русском](docs/ROADMAP_RU.md) · [Measurements and limitations](bench/compare/RELEASE_17.md)

Version 1.7 handles small subgroups in large changes and adds tentative
leads for sparse files. On 6,457 new queries the default led on all four
pooled estimates. The top-three rate by commit was 62.13% vs 61.57%.
Group F favored the reference and G favored DevCore. The lower bound
on the pooled commit rate fell below the parity threshold.

Version 1.6 connects changed lines to [individual test cases](docs/IMPACT.md)
and [follows PowerShell imports](docs/POWERSHELL.md). On 1631 changes in
24 new projects the [Git evaluation](bench/compare/RELEASE_16.md) measured
57.51% for the default shortlist, 59.42% for expanded settings and
56.88% for Repowise 0.66.0. The comparison remains open.

Version 1.5 follows [calls and imports](docs/SYMBOLS.md) in eight languages.
On [generated programs](bench/compare/RELEASE_15.md), DevCore found 450 of
450 exact targets and Repowise found 440. All ten misses shared a single
Go package naming pattern. Both tools rejected all 225 local decoys.

Version 1.4 introduced [ranked Git suggestions](docs/HISTORY.md), [service traces](docs/SERVICES.md)
and [message links](docs/MESSAGING.md). On 511 changes in 12 new projects
the mean hit rate per commit improved from 49.92% to 53.68%. The expanded
public profile reached 55.89% and Repowise 56.12%. The Git comparison remains open.

| Target | Work | Acceptance on fresh data |
| --- | --- | --- |
| 1.4 · Git | Shipped. Compare edit size, recency, package and test-name hints | Improve coverage on filtered and sparse histories without exposing excluded names. Repeat all three measures on fresh projects |
| 1.4 · Services | Shipped. Imported handlers, nested routers, service identity and data access calls | [Synthetic targets met](bench/compare/SERVICE_MATRIX.md). 100 hits, 50 rejected decoys, 60 traces. Check independent projects next |
| 1.5 · Symbols | Shipped. Scoped resolution for JS, TS, Python, Java, C#, Go, Rust and Kotlin | Controlled thresholds met. Check independent projects and harder dispatch cases |
| 1.6 · Tests | Shipped. Revision fingerprints, per-case IDs and multi-file changes | [100 controlled patches](bench/compare/IMPACT_16.md) across four stacks. 136/136 links, zero false attributions. Compare independent projects and competing selectors next |
| 1.7 · Recheck | Shipped. Two fresh Git groups, a replay and an integrated check of services, calls and coverage | Group G cleared the default parity thresholds. Group F and the pool did not. The other three areas still need independent paired field measurements |
| 1.8 · Git suggestions | Shipped. Bounded activity adjustment, small package clusters and a separate mass stress test | J and the pool met the parity thresholds. K missed by 0.07 points on the first suggestion |
| 1.9 · First suggestions and graph | Shipped. Module names, bounded Git retries and component imports | N led on four estimates, O was incomplete. Parity unproven |
| 1.10 · Git | Shipped. Prioritize shared mass changes and offer a history-only switch for tracked outputs | P passed parity. Q missed it. The default retained the 1.9 top three on all measured queries |
| 1.11 · Default Git history | Shipped. Retain all earlier choices, link exact pairs and show supporting evidence | T/U led on all four pooled estimates. T missed parity. No additional first hits on exact two-file changes |
| 1.12 · First suggestions | Shipped. Preserve earlier files and use co-edit support to rank name matches | 528 of 1,120 first hits for pairs, versus 527 for 1.11 and 454 for Repowise |
| 1.13 · Group edits | Shipped. Retain prior hints and check evidence from different edit sizes | 1,203 first hits for 3–5 files vs 1,196 for 1.12 and 1,190 for Repowise. Overall lead remains unproven |
| 1.14 · Mass changes | Shipped. Use repeated sweeps, keep earlier choices and measure filtered queries separately | 3,212 first hits vs 3,115 in 1.13 and 2,600 for Repowise on 97+ files. Lost 19 vs 1.13 on 2–5 files |
| 1.15 · Short edits | Shipped. Check short co-edits and sweep evidence independently, record gains and losses | 2,054 first hits on 2–5 files against 2,050 for 1.14 and 2,308 for Repowise. No earlier top-three hit lost |
| 1.16 · Source and test pairs | Shipped. Check exact pairs before filtering and separate open and excluded queries by project structure | 8,537 first hits, up seven on 1.15. No prior top-three hits lost. Single projects still trail on four measures |
| 1.17 · Recent co-edits | Shipped. Reconsider one lower position while retaining the former leader | 15 more first hits and 26 more top-three hits on 2–5 files. Only AJ cleared all four stability checks |
| 1.18 · File pairs | Shipped. Weight small edits by the focus file's own history | 18 additional first hits on pairs, three more top-three hits. Repowise led the overall per-commit metric by 0.14 points |
| 1.19 · Top three | Shipped. Vary one lower suggestion using earlier co-edits | 221 more hits, including 28 on changes to 3–5 files in single projects |
| 1.20 · Recent neighbors | Shipped. Check activity outside the previous group | +1,215 top-three hits overall and +61 in the target subgroup on 512 new projects |
| Next | Investigate 5,377 answered misses with eligible targets in the new single projects on 3–5 files | Separate unseen pairs from displaced candidates. Check both fresh cohorts with the same exclusions |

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
