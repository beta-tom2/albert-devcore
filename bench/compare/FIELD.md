# DevCore 1.2 and Repowise 0.66.0 on the same inputs

[План на русском](../../docs/ROADMAP_RU.md) · [Earlier file import comparison](README.md)

## 1 · Predict another modified path

One query supplies one modified path. A hit means that at least one of the
other files modified in the same commit appeared in the first three results.
An empty answer is a miss. See [eligibility and time split](README.md#history-on-real-repositories).
Both programs used the same six earlier histories and three additional
projects. We chose the three new projects after the history algorithm was
implemented and before looking at their results. All nine are now known
examples. These are JS and TS projects. Multiple queries can share a commit.

| Project | Commits | Queries | Regular | Regular + leads | Public | Public + leads | Repowise |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| sindresorhus/ky | 42 | 280 | 228 | 234 | 228 | 234 | 234 |
| immerjs/immer | 18 | 54 | 36 | 36 | 36 | 36 | 35 |
| fastify/fastify | 23 | 91 | 61 | 62 | 63 | 64 | 60 |
| ai/nanoid | 5 | 14 | 10 | 10 | 10 | 10 | 10 |
| ai/size-limit | 24 | 64 | 20 | 20 | 41 | 41 | 39 |
| tj/commander.js | 9 | 68 | 18 | 18 | 18 | 18 | 28 |
| postcss/postcss | 10 | 25 | 16 | 16 | 16 | 16 | 17 |
| expressjs/express | 18 | 247 | 192 | 195 | 192 | 195 | 197 |
| reduxjs/redux | 3 | 14 | 3 | 3 | 3 | 3 | 2 |
| New projects (first three) | 83 | 425 | 325 | 332 | 327 | 334 | 329 |
| Original six | 69 | 432 | 259 | 262 | 280 | 283 | 293 |
| All nine | 152 | 857 | 584 | 594 | 607 | 617 | 622 |

**Regular** uses the planner's ordinary file filters with history enabled.
**Public** uses tracked names including configuration-related paths, without
opening source. **Leads** allows up to three tentative single-pair commits
when repeated pairs are unavailable. These extra candidates are always
separate in the CLI. They enter only the columns marked with leads.

| Measure on all nine | Regular | Regular + leads | Public | Public + leads | Repowise |
| --- | ---: | ---: | ---: | ---: | ---: |
| Answered | 747 | 761 | 773 | 787 | 806 |
| First result hits | 448 | 458 | 466 | 476 | 486 |
| First three hit rate per query | 68.1% | 69.3% | 70.8% | 72.0% | 72.6% |
| Mean first three hit rate per commit | 57.4% | 57.9% | 62.8% | 63.3% | 62.3% |

Ky contributes 280 new queries. One Express change produces 139 queries.
For the mean per commit, calculate each change's own hit rate first. An
illustrative paired bootstrap samples commits within each fixed repository
10,000 times. Its middle 95% for the difference against Repowise runs from
−8.7 to −1.2 percentage points in regular mode and −1.3 to +3.3 with both
options. This keeps the projects fixed and cannot predict performance on new
projects. The regular score on the original six is unchanged since 1.1.
Changing the eligible paths accounts for more of the difference than
including tentative leads. Never loosen filters on private code to improve
a benchmark.

[Run log](https://github.com/beta-tom2/albert-devcore/actions/runs/53071554003/job/164340001763) ·
[Scores by commit](field-results.jsonl) · [Summary script](summarize.py)

## 2 · Find the HTTP provider in another checkout

[Eight positive requests and two negative probes](routes.py) span three
isolated Git checkouts. DevCore uses `services`. Repowise uses its
workspace HTTP extractor, target annotation and contract matcher.
Both returned all eight expected provider files and no extra files. A
prototype missed two prefixes. The comparison includes same-file mount
support developed on these examples. It does not evaluate router chains
between files, production traffic or database accuracy.
[Tests for the data-store hints](../../tests/services.test.mjs) cover
Supabase, SQL and Prisma separately.

## 3 · Follow a call to a definition

[Ten one-hop probes](symbols.py) use JavaScript, TypeScript, Python,
Java and C#. The target function is the sole relevant definition in the
target file. DevCore selects a scoped symbol. Repowise's indexed symbol
call edges are joined to file paths. Each probe checks one expected caller
file and one named decoy. The first run found 9/10 for DevCore and 10/10
for Repowise. The CommonJS namespace import was the miss. After implementing literal
CommonJS bindings the replay scored 10/10 for each engine on the identical
fixture. Neither tool selected a named decoy in either run. The replay is a
regression check using known examples. [Recorded answers](connections.json).

[First graph run](https://github.com/beta-tom2/albert-devcore/actions/runs/53072308273) ·
[Repeat after CommonJS support](https://github.com/beta-tom2/albert-devcore/actions/runs/53072516660)

## 4 · Select a test that actually ran a changed line

[Two tiny Python scripts](per_test.py) import the same module. Only
`test_double.py` executes the line changed in the last commit. We ran
coverage.py twice with separate test contexts. DevCore read the JSON
export and Repowise read the underlying .coverage database. Both identified
only `test_double.py` as measured. Repowise also proposed `test_triple.py`
through its call graph, separately from the measured answer. DevCore
returns the file and line numbers. Repowise can preserve individual case
IDs. This single check cannot estimate broader recall.
[Shared recording run](https://github.com/beta-tom2/albert-devcore/actions/runs/53071943547/job/164341238821) ·
[Independent Node LCOV check](../../tests/impact.test.mjs)

## Reproduce

For the summary alone use `python bench/compare/summarize.py`. For the full
experiment, use Linux with Node.js 22+, Git and two disposable Python 3.12
environments outside the project. Network access is required for public Git
history and installation. Never substitute private projects. Only the tiny
synthetic coverage scripts run as code. No AI model scores the outputs.

```sh
WORK=$(mktemp -d)
python3.12 -m venv "$WORK/parser"
export DEVCORE_TEST_PYTHON="$WORK/parser/bin/python"
"$DEVCORE_TEST_PYTHON" -m pip install --only-binary=:all: tree-sitter-language-pack==0.13.0 tree-sitter==0.27.0
python3.12 -m venv "$WORK/tools"
. "$WORK/tools/bin/activate"
python -m pip install repowise==0.66.0 coverage==7.6.10
python bench/compare/field.py --both > "$WORK/field.jsonl"
python bench/compare/routes.py --engine both
python bench/compare/symbols.py --both
python bench/compare/per_test.py --both
```

Versions are fixed for the direct packages. Transitive dependencies may change.
The methodology uses [Repowise 0.66.0](https://github.com/repowise-dev/repowise/tree/v0.66.0)
as the comparison point throughout. Neither the parser nor Repowise ships
inside DevCore.
