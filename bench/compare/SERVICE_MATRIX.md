# HTTP registration and store checks for DevCore 1.4

The [fixture](service_cases.py) models five Git checkouts with **100 distinct
HTTP registration targets** and **50 near misses**. Each consumer makes one
request and each positive provider file registers one HTTP endpoint. This
lets us compare tools that return files with tools that also return lines.
The sources are short static examples. No application or database starts.
These examples are development checks. Their syntax was chosen for the
features under development, so success here cannot establish the same
recall on arbitrary projects.

## What counts as a hit

Both engines receive identical files, including comments and alternate
methods, with the same commit IDs in separate temporary directories.
DevCore gets the web root and all four provider roots. For Repowise 0.66.0
the comparison uses the workspace HTTP extractor, consumer target
annotation and contract matcher. [The runner](service_matrix.py) records
the candidate provider paths for false positives, plus one status for
every case. A reference link is scored at the consumer-file and
provider-file boundary. The registration in that file determines the
expected HTTP method and path. A file match cannot tell us how a tool
internally resolved a template.

| Set | Examples | What is checked |
| --- | ---: | --- |
| Express | 30 | Inline and named functions, imports, service mounts, nested routers and helpers |
| FastAPI | 30 | Decorators, parameters, prefix mounts, included routers and data-access helpers |
| Next.js, Django, Spring, ASP.NET | 10 each | Framework-specific registration files, literal and parameterized paths |
| Incorrect method | 12 | The same or equivalent path exists under a different verb |
| Wrong version or prefix | 18 | Version mismatch or request missing a router prefix |
| Wrong segment count or value | 18 | A plausible route differs in its shape or a literal segment |
| Commented registrations | 2 | Obsolete routes should be ignored |

A positive case earns credit only when exactly one registration file is
returned and it is the expected one. The scorer gives no credit for
returning several candidates that include the correct answer. Precision
divides credited hits by all proposed registration edges across the 150
cases, including every ambiguous candidate. Recall divides credited hits
by 100. An empty answer to a positive is a miss. An empty answer to a
negative counts as a rejection and can also reflect an unsupported client.
The client forms include fetch, Axios, Python requests and httpx, plus
three JavaScript wrapper cases. No partial DevCore scan is accepted.

## Separate controls and data access

Four more requests have two valid providers apiece. Both unbound paths
must be returned for a correct duplicate set. Eight extra DevCore calls
supply an explicit root, checking each provider in isolation. Four
computed requests check whether the tool abstains from creating a
static link. These controls are reported outside the 150-case metric.

For DevCore only, all 60 Express and FastAPI positives have a labeled
SQL, Prisma or Supabase endpoint. A missed or ambiguous registration
fails the whole chain. The scorer requires one store and checks its
kind, table or model, read/write access, relative path and exact line.
The additional evidence count checks the presence of call-site and
helper records, explicit imported handler records, or mount records for
nested and cross-file routers, wherever the example calls for them.
Those intermediate checks measure presence, not the accuracy of every
line. A Prisma model can refer to a different physical table.

The absolute targets are 95% precision, 90% recall and 90% correct store
endpoints. Also compare HTTP precision and recall with the reference, with
a two-percentage-point tolerance. Published point scores on this fixture
do not establish statistical equivalence across projects. The examples
share templates and come from one synthetic workspace.

## Reproduce

For the local check use Git, Node.js 22 and Python 3.12. Run from the
repository root. No package installation is needed for DevCore.

```sh
python -B bench/compare/service_audit.py
python -B bench/compare/service_matrix.py --labels > labels.json
python -B bench/compare/service_matrix.py --engine devcore > devcore.json
```

For the cross-tool run, use a disposable Linux environment without
credentials and install the pinned reference there. The install requires
network access. The measurement itself uses local fixture files.

```sh
python -m pip install repowise==0.66.0
python -B bench/compare/service_matrix.py --engine both > measured.json
```

The [audit](service_audit.py) checks for overlapping routes, verifies the
ambiguity penalty and compares the fixture digest against a fixed value.
It runs DevCore and tests the absolute thresholds and out-of-band controls.
The combined runner additionally compares both sets of Git revisions.
When running separately, compare the fixture digest and all five revisions
before interpreting results. Scores are fractions from zero to one,
and each group reports a correct-count and total-count pair.
