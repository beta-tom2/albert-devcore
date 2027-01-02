# What else should I check after editing this file?

A small module may change only once per year, even when its repository gets
hundreds of unrelated commits a day. Start with one tracked file and ask
which **other files were edited with it repeatedly**.

```sh
node devcore.mjs history --project ../shop --focus src/pricing.ts --explain --json
```

Read `suggestions` first. The standalone command returns up to three paths.

### Why a new neighbor can appear in 1.20

Suppose `core.ts` used to change with the same three files. Recently,
`core-panel.ts` in that folder has changed with other UI files while
`core.ts` stayed untouched. You may want to inspect the panel next.
Run `history --explain --json` and check `diagnostics`.

```json
{"activeContext":{"position":3,"independent":12,"linked":0,"local":12}}
```

The panel entered third place. Twelve small edits involved the panel and
another admitted file, without the focus or any of the old suggestions.
None involved an old suggestion. All twelve touched the focus folder.
The folder count can overlap both categories. The suggestion has
`kind: "active-context"`, `support: 12` and `count: 0`. Zero means
there is no direct co-edit in the counted history. This is a tentative
lead for review. It adds nothing to recurring matches or the reading plan.

Only a full list with at least 70 commits qualifies. DevCore looks for
two or more separate changes with other admitted files. Each can touch
at most 12 paths before filtering. Recent activity outside the old list is
required. A candidate needs a prior ordinary co-edit, a link to the old
list, or activity in or alongside the focus folder. A file with a short
direct co-edit has already had its chance in the previous pass.

DevCore weighs recent and longer-term activity, independent co-edits,
names and folder distance. The candidate must beat the existing score by
more than one point and preserve support from broad changes. Relative to
1.19, only slot two or three can change. Path exclusions, Git reads, the
first pick and list length stay fixed. All evidence comes from the same
filtered history already in memory.

### Why a different group can enter the top three in 1.19

Suppose `core.ts` changed six times alongside `a.ts`, `b.ts` and `c.ts`.
Four other edits paired it with `q.ts` and `z.ts`. Listing only the first
group leaves no clue about the second one. DevCore can keep `a.ts` and
`b.ts`, then put `q.ts` in third place. Run `history --explain --json`
and look for the following entry inside `diagnostics`.

```json
{"alternative":{"position":3,"ordinary":4,"distinct":4,"priorDistinct":0}}
```

Here `q.ts` has four ordinary co-edits with the focus. All four happened
without either retained suggestion. The previous third choice had zero
such edits. These counts describe the history. They cannot predict which
change you will make next.

The pass starts with a full list and at least 70 commits. It compares
the second and third slots separately, always keeping the other two
fixed. Standalone support, short changes, recency, shared words, test
roles and directory distance all contribute. The counts above explain
one part of that comparison. Names alone cannot break identical histories.

At most one lower slot changes. The first suggestion, list length,
recurring matches and eligibility filters stay as in 1.18. Candidates
come from up to 16 direct votes plus up to four strong and three
similarly named co-edits. A challenger needs a shared change touching
at most 12 paths before filtering and at least as much sweep support
as the displaced file. A single joint edit is tentative. The extra
comparison uses the same in-memory history and never opens source files.

### Why a regular partner can beat a busy file in 1.18

Suppose `core.ts` changed with `a.ts` four times and with `z.ts` three
times. The older history also contains many unrelated group edits to
`a.ts`. When most changes involving `core.ts` touch at most five paths,
the more dedicated partner `z.ts` can move up. For a file typically
edited in batches, recent activity and repeated joint work carry
more weight. Run `history --explain --json` to see the counts.

```json
{"firstChoice":{"reason":"pair-history","ordinary":3,"priorOrdinary":4,"compact":7,"total":7}}
```

Here `compact` counts changes touching at most five paths and `total`
counts changes touching at most 96, both involving the focus. Sizes
include excluded paths. A visible pair can be part of a larger commit.
The blend uses the share `(compact / total) ** 1.5`. Changes to a candidate
without the focus count separately. Shared words, location and test roles
help distinguish candidates with different histories.

After the 1.17 pass, only a member of its top three can move to first.
A file among the first 14 direct votes can take one lower place.
`diagnostics.pairReplacement` records that position, ordinary co-edits
and how many touched up to 12 paths. Both the old and new leaders stay.
A challenger needs two ordinary co-edits, at least one of them short,
and at least as much shared sweep support as the path it replaces.
The pass needs 70 commits and two direct candidates. It shares the
previous pass's Git walk and never reopens a filtered file.

### Why recent changes can move a suggestion up in 1.17

Suppose `core.ts` and `plain.ts` changed together four times last year.
The last three fixes touched `core.ts` and `core-b.ts` together. Run
`history --explain --json`. You might see this inside `diagnostics`.

```json
{"firstChoice":{"reason":"recent-support","ordinary":3,"priorOrdinary":4}}
```

An ordinary change touches up to 96 paths. The two counts refer to
the new and previous leaders. The order of commits in the Git walk
determines recency. File names, package scope and the number of admitted
neighbors supply context. A filtered third path still rules out an
exact pair. A small number of visible neighbors cannot override that rule.

After at least 70 commits and with two or more direct candidates, the
first three can exchange places. Only a member of that original list can
become first. At most one candidate from ranks 4–10 can enter position
two or three. The original leader stays. Look for `shortlistChange`
to see the position, ordinary co-edits and `shortEdits` (up to 12 paths).
Both decisions require two ordinary joint changes, including at least
one short one. The list length, recurring matches, planning and path
filters stay the same. Run the tests to confirm coverage.

### Why a test can come first in 1.16

Suppose you edited `src/meter.ts` twice with `src/engine.ts` and twice
with `tests/render.ts`. If the engine also changes on its own, the test
can be a better clue. Run `history --explain --json` and look for
`test-pair` in `diagnostics.firstChoice`. The output compares the new
and previous leaders on two counts.

- `exactPairs` and `priorPairs` count changes to just these two paths.
  A filtered third path, a third deletion or a rename prevents an exact
  pair. Test names and directories indicate a possible counterpart.
  Running a test is the way to check actual behavior.
- `separateEdits` and `priorSeparateEdits` count changes of up to 96
  paths in which the focus did not participate.

Within the direct shortlist the test/source pair gets twice the weight
when it has at least one exact pair, at least as many as the same
original leader, and fewer separate edits. Both directions work. A
second signal, `backed-word`, multiplies weight by 1.5 when the names
share a distinctive word, the candidate has positive direct history
at least as frequent as the leader and there is a short joint edit,
a shared sweep or an independent ordinary edit. The two signals can
combine. A tie keeps the prior order.

Only vacancies can receive a `cross-sweep` lead. Across package scopes
one shared sweep needs three independent changes of up to 12 paths.
With two or more shared sweeps, two independent changes suffice.
`support` counts those separate changes and `sweeps` counts shared
changes of 97–4096 paths. The ordinary evidence list, default path
filters, classic mode and planning behavior are unchanged.

### Why a filename can break a tie in 1.15

Suppose `cartPrice.ts` has two short changes with `a.ts` and two with
`cart-info.ts`. If one larger edit puts `a.ts` just ahead, the shared
word `cart` can move `cart-info.ts` into first place. Use
`history --explain --json` and look for `short-word` in
`diagnostics.firstChoice`. The two counts, `shortEdits` and
`priorShortEdits`, refer to joint changes of at most 12 paths.

This step compares every direct suggestion with the same leader after
the 1.14 ranking. A distinctive whole filename word multiplies weight
by 1.5 only when the candidate has at least one short co-edit and
matches or exceeds the leader on both short co-edits and joint sweeps
of 97–4096 paths. Ties keep their previous order.

If fewer than three suggestions remain, DevCore can use evidence from
separate changes of up to 96 paths without the focus file. A single
ordinary co-edit requires three such changes (`active-pair`). With no
direct co-edit, it takes two and a shared word within the same package
scope (`active-name`). Two files outside named packages share a scope.
These fallback rules run last. Earlier rules can still qualify a file
on stronger evidence from shorter edits. Neither fallback changes the
recurring pairs, planner, path filters or classic mode.

### Why repeated sweeps can change the first suggestion in 1.14

Suppose you usually edit `cart.ts` with both `a.ts` and `z.ts`. In
three large changes, `a.ts` accompanied it once and `z.ts` twice.
DevCore can move `z.ts` up. Run `history --explain` to see why, or
add `--json` and inspect `diagnostics.firstChoice`.

```json
{"reason":"sweep-support","support":2,"priorSupport":1}
```

Only the previous direct shortlist is reordered. A candidate needs at
least two shared changes of 97–4096 paths and at least as many joint
edits of up to five paths as the previous leader. DevCore multiplies
its weight by one plus its sweep count. All candidates face the same
leader. Ties keep their order. A shared sweep is counted once even
when it also appears among direct changes of up to 200 paths.
Never add the sweep and direct counts together.

If a slot is still empty, `sweep-word` can link `cartPrice.ts` and
`cart-info.ts` through the word `cart`. It needs a shared sweep and
either another shared sweep or a separate edit of the candidate in
a change of at most 96 paths. It is a tentative hint. Larger changes
never become recurring pairs. Prior suggestions, path exclusions,
the planner and classic mode are unchanged.

### Why a group edit can change the first suggestion in 1.13

Suppose you edited `core.ts` twice with `a.ts` and twice with `z.ts`.
Both edits with `a.ts` involved only the pair. One edit with `z.ts`
also changed `ui.ts`. The other involved only the pair. Seeing `z.ts`
in both contexts can put it first. Run `history --explain` for the
counts or read `diagnostics.firstChoice` with `--explain --json`.

```json
{"reason":"group-support","jointEdits":2,"groupEdits":1,"priorEdits":2}
```

DevCore compares each direct suggestion with the same 1.12 leader.
A candidate with at least as many joint edits earns twice its weight
once if it has evidence in both of the following settings.

- A change of three to five paths with at least three admitted files.
- Another co-edit of two or six to 200 paths.

The size limit counts changes before filtering. The three admitted
files must include the focus and the candidate. A hidden file cannot
supply the third name. Counts exclude pure renames. Ties keep their
order. `groupEdits` is part of `jointEdits`, so do not sum them.

The old suggestions stay in the top three. If there is a gap, a file
seen just once in a shared change of up to twelve paths with at least
three admitted files can fill it when the two files share a named
package. For example, `packages/shop/src/cart.ts` and
`packages/shop/view/total.ts` share `packages/shop/`. A root folder
alone does not qualify. This tentative hint is called `package-edit`.
The planner, recurring pairs, classic mode and exclusions are unchanged.

### How 1.12 chooses the first file

All 1.11 paths remain in the shortlist. Suppose `cartPrice.ts` has the
same number of co-edits with `a.ts` and `z-cart.ts`. If one joint edit
with `z-cart.ts` touched twelve or fewer paths, the word `cart` can move
that file ahead of `a.ts`. Run with `--explain` to see why the first
suggestion changed. With `--explain --json`, see `diagnostics.firstChoice`.

```json
{"reason":"word-support","jointEdits":2,"priorEdits":2}
```

The adjustment applies to the direct shortlist before fallback hints.
The original leader must have a recorded joint edit. Multiply a candidate's
weight by 1.5 only when it has at least as many joint edits as that
leader, a joint change touching at most 12 paths and a common whole word
with the focus filename. Ties preserve the earlier order. This step
does not promote a fourth candidate or change recurring match counts.
A recent two-file edit alone cannot trigger the new adjustment.

If room remains after all 1.11 rules, `sweep-pair` can suggest a file
seen both in an ordinary co-edit (up to 96 paths) and a separate sweep
(97–4096 paths). Candidates with more ordinary edits come first. The
`support` field counts sweeps. The existing `count` field counts co-edits
up to 200 paths, so the two counts can overlap. Do not add them.
These tentative hints never enter the recurring match list or planner.
The scanner and all opt-in modes retain their access limits.

### How 1.11 fills vacancies

Version 1.11 keeps the entire 1.10 list in its original order, then
fills vacancies. This can produce a first suggestion when 1.10 returned
nothing. It cannot change a first suggestion you already received.
Path filters, the recurring evidence list and reading plans stay the same.

For example, `checkout/tax.ts` and `ui/report.ts` changed together once.
Two smaller changes touched the report without touching the tax module.
If earlier rules left room, you can get this suggestion.

```json
{"kind":"active-pair","path":"ui/report.ts","count":1,"support":2}
```

`count` is the number of direct changes in the candidate history.
`support` is the number of independent changes to the report touching
at most twelve paths each. It is not a second count of joint edits.
A single shared change of up to 96 paths can also qualify when the two
file names contain a common word. Direct leads use the existing co-edit
weight, which discounts older and broader changes. Only then can active
names with no direct pair fill remaining slots, ordered by historical
activity. Those names must share a package scope, which includes the
case where both paths fall outside the recognized workspace roots.

For word matching, `cartPrice.ts` and `cart-view.ts` share `cart`.
`cartridge.ts` does not. The matcher splits camel case and separators,
compares lower-case ASCII words of at least three characters and ignores
numbers and generic terms such as `index`, `utils`, `test` and `spec`.
A related name is a reason to check a file, with no guarantee of a
dependency or a future change.

Two more rules can fill the last vacancies. Suppose `cart.ts` regularly
changes with `price.ts`. If a separate two-file commit touched `price.ts`
and `tax.ts`, the result can include `tax.ts` via `price.ts`. This is a
`pair-link`. The two-file commit must have two admitted paths and no
rename. Only existing recurring suggestions serve as anchors. For a
destination linked to several anchors the newest qualifying pair chooses
the anchor. The count in `support` is for that anchor only. The rule takes
one step and never chains another suggestion through `tax.ts`.

A peer in the same package scope that also shared a sweep can fill a
vacancy if it had two smaller edits without the focus. For this
`sweep-active` rule `support` counts those independent edits. A shared
sweep can involve 97–4,096 paths. A sweep touching at most 200 paths
can already contribute to the observed candidate count.

Version 1.10 keeps all previous suggestions available. For example, two
files often change with `lib/clock.ts`. If only one also shared a recent
large migration with it, that file may now come first. The default uses
exactly the same path filters as 1.9. Use `--explain` to see the last
signal that changed the first choice.

Inside the weighted shortlist, a co-edit with the same extension gets
a 1.6× factor. A shared sweep (97–4,096 paths) multiplies the weight
by `1 + exp(-age / 320)`, where age is the number of newer inspected
commits since the most recent shared sweep. Only this most recent event
sets the multiplier. It cannot exceed 2. Equal scores retain the preceding
order. In JSON, `diagnostics.firstChoice.reason` can be `file-type`
with `jointEdits` or `shared-sweep` with `support` (number of sweeps).
The earlier `module-name` rule applies first.

In 1.9 the same three paths can appear in a different order. A module
named `cart-price.ts` can have a companion called `cart_price.spec.ts`.
DevCore compares lower-case stems after dropping the extension, test
affixes and separators (periods, hyphens and underscores). A distinctive
match gets double weight only if it already has a joint edit. Generic
names such as `index`, `main` and `types` are skipped. The existing test
counterpart cannot collect a second name bonus.

Only the initial weighted shortlist is reordered. Ties keep their previous
order. Fallbacks, recurring pairs and reading plans stay unchanged.
When the winner changes, `--explain` prints why. For that signal the JSON
field `diagnostics.firstChoice` gives the reason (`module-name`) and
`jointEdits`, the winning candidate's observed co-edit count.

Version 1.8 combines recent activity with long-running co-edits. A
commit's contribution falls with the number of paths it touches. This
penalty grows more slowly than in 1.4, so repeated changes across several
layers retain more weight. A shared folder, package or matching test
name can raise a candidate. Matching distinctive filenames get a 1.65×
factor and a pair seen in a two-path change gets 1.17×. These factors
can change the order even when there are three direct candidates. The score is a ranking signal, not a probability.

After two or more edits of the focus touching up to five paths each,
recent activity can break a tie. For instance, two helpers always changed
together with a controller. One helper also changed several times recently
on its own. It can rank first without gaining a single extra co-edit.
Only changes touching at most 32 paths in the newest 1,501 inspected commits
contribute to this activity term. The activity multiplier is capped at
√2. The adjustment also discounts candidates whose shared edits were
mostly old or large. It cannot introduce an unrelated path.

Suppose you just edited `src/fare.ts`. It changed once with `ui/panel.ts`.
Two *other* commits changed the panel with files in `src/`. A
`context-pair` suggestion reports one direct edit and two supporting
changes. With no direct edit at all, the same history can offer a
`folder-history` suggestion in a free slot. This does not establish an
import, dependency or actual execution of a test.

A labeled structural suggestion can rank above a repeated pair.
`--classic` restores the 1.3 order and fills only free slots. The recurring
`matches` list, reading plans and editor continue to use their earlier weights.

| Kind | What supports this suggestion |
| --- | --- |
| `recurring` | Two or more joint edits within the ordinary 96-path cap. |
| `local-pair` | One joint edit of at most eight paths in a shared non-root directory. Check for coincidence. |
| `role-pair` | One shared change of up to five paths across folders with an identical distinctive filename, including extension. Generic names like `index.ts` are skipped. |
| `context-pair` | One shared change of up to five paths plus a separate edit with a neighbor in the same non-root folder, one shared change up to 24 paths plus two other edits with folder peers, or one shared change up to 96 paths in the same non-root folder with independent support. |
| `batch-module` | A change touching 97–4,096 paths included at most four admitted peers under the same package root. The suggested path is in another folder and has a different filename. |
| `batch-peer` | A small subgroup shared at least twice in changes touching 201–4,096 paths. |
| `batch-local` | A shared change of 9–4,096 paths contained at most four other admitted neighbors in this non-root folder. One such event is weak evidence. |
| `layout-peer` | In a shared change of 9–4,096 paths, the same trailing folder and filename occurred across parallel paths. Distinctive filenames can also match across different folders. |
| `folder-prior` | No direct focus edit in the first 200-path tier. A path in this folder or package changed at least three times with others from this folder. |
| `sweep-sibling` | A shared change of 97–4,096 paths and a separate change of at most 96 paths to a file in the same non-root folder. Only fills an open slot after earlier fallbacks. |
| `active-pair` | One joint edit of up to 96 paths plus at least two separate edits to the peer of at most 12 paths each. |
| `word-pair` | One joint edit of up to 96 paths and a common filename word. |
| `active-name` | A common filename word, same package scope and two or more separate edits of up to 12 paths. No direct pair within the 200-path candidate cap. |
| `pair-link` | A recurring partner has an exact two-path change with another admitted file. Check `via` for the intermediate partner. |
| `package-edit` | One group change with a peer in the same named package. Only fills vacancies. |
| `sweep-pair` | An ordinary joint edit and at least one separate shared sweep. |
| `sweep-active` | A shared sweep and two separate edits of up to 12 paths to a file in the same package scope. |
| `active-sibling` | A fallback in a folder with at most twelve other files sharing the extension. At least two independent edits, or three if the focus was unseen. |
| `folder-history` | Zero observed joint edits within the forecast cap. At least two other commits touched the candidate alongside a different file in the exact focus folder. |
| `broad-pair` | At least two co-edits but fewer than two within the 96-path cap. The forecast additionally admits changes touching 97–200 paths. |
| `test-name` | A source and a possible test share a stem, such as `cart.ts` and `cart.spec.ts`. This can appear with zero commits. Generic stems and ambiguous candidates are skipped. The package check uses common folder conventions. |
| `single-pair` | Available only with `--sparse` and without recurring pairs. See the limits below. |
| `shared-neighbor` | A recurring partner in `via` also changed with the suggested file in independent commits without the focus. For changes touching 2–8 files, the sum of 1 / (files touched − 1) must reach 1.5. |

For folder-history and folder-prior, `support` counts independent changes without
the focus. Each contributes at most one vote, regardless of how many
siblings changed. Only changes touching at most 24 paths qualify. The
root folder can supply evidence as well. The prior requires a non-root
folder and sufficient recent activity. Candidate names always come from
the admitted inventory. Change-size limits use all touched paths.

Package roots follow `packages/<name>/`, `apps/<name>/`, `modules/<name>/`,
`libs/<name>/` and `services/<name>/`. This is a path convention. Verify
the link in code before treating it as a dependency.

### How to read large changes

In a repo-wide change, only `packages/cart/view/form.ts` and
`packages/cart/model/total.ts` changed in the cart package. DevCore can
offer the second path as a tentative `batch-module` lead. It only fills
an open slot. Exclusions apply before counting the package group.

If 200 files in one directory changed together, the sweep alone cannot
identify a unique neighbor. A sibling edited in a separate ordinary
commit can fill a spare slot. Its `support` counts shared sweeps and
its `count` counts joint changes up to 200 paths. These counts can
overlap. Siblings are ordered by sweep count, extension match and recency.

A 300-file update might include three paths ending in `src/index.ts` in
three separate packages. This can produce a `layout-peer` suggestion with
`support: 1` and `count: 0`. It fills a spare slot only. The algorithm
inspects peers for the selected file without building every possible pair.
For the older subgroup rules it considers up to eight immediate neighbors or
32 matching filenames. The parallel-layout rule needs at least two
other matches, with a cap of 128 for the trailing folder and filename
or 32 for a distinctive basename. Larger groups cannot qualify on that
criterion. Check `diagnostics.batchEdits` for batches containing the
focus. None of these fallback hints enters a reading plan or the editor.

A forecast count includes direct changes up to 200 paths. Larger changes up to 4,096
supply sweep evidence without increasing this count. Changes above 4,096 supply no hints. `skippedBroad`, `diagnostics` and `matches` continue to
describe the ordinary history list. Its counts may be lower. A pair with
only one broad edit cannot earn a broad-pair hint. For example, two
edits to cart and checkout together, then two edits to checkout and receipts,
can suggest receipts with zero direct cart edits. Inspect the proposed link
before relying on it. The CLI, editor and MCP reading plans continue to use
only recurring history as co-edit evidence.

For the full recurring list, see `matches`. Every result needs at least two joint edits in
the inspected history. Its `count` is the number of qualifying joint edits
and `score` is used to order them. For the weighting rule and exclusions,
see [the graph guide](GRAPH.md#history-is-a-separate-signal).

## Which settings should I use?

Keep the default in a private checkout. Use `--classic` for direct comparison
with 1.3. On a public repository that you trust, our expanded evaluation
combined three independent options.

```sh
node devcore.mjs history --project ../public-shop --focus src/pricing.ts --public-names --follow-edits --sparse --explain
```

This admits config and settings names, lets Git compare local content for
renames and permits one-off leads. Config names can be sensitive. Git may
compare excluded blobs locally. The command keeps protected-name filters
and explicit exclusions. Only share the output after checking its paths.

### Tracked outputs in a public checkout

Some projects commit distribution files alongside their source. By
default DevCore skips `dist`, `build` and `bin` directories anywhere in
the tree, even with `--public-names`. If you trust the repository and have
reviewed its paths, you can explicitly include selected output names
in the standalone history command.

```sh
node devcore.mjs history --project ../public-shop --focus src/pricing.ts --tracked-outputs --exclude dist/legacy --explain
```

Only regular, tracked index entries ending in `.js`, `.jsx`, `.mjs`,
`.cjs`, `.ts`, `.tsx`, `.mts` or `.cts` qualify. Each path component
must use ASCII letters, digits, underscores, hyphens, periods or `@`.
Hidden paths, symlink entries, Git-ignored names, configuration and
sensitive markers, protected directories and explicit exclusions stay
out. Within output paths, the check also catches embedded words such
as `accessToken` and `clientApiKey`. Conservative matching can hide
innocuous names. No name filter can guarantee that paths are safe to share.

The option uses names and commit metadata only. It cannot be combined
with `--public-names` or `--follow-edits`. It grants no additional
access to the planner, MCP or VS Code. For private repositories keep
the default and use `--exclude` for project-specific sensitive paths.

## Why the list can be short

`--explain` prints aggregate counts. With `--json`, see `diagnostics.state`,
the focus edit counts and `limits`. `diagnostics.filtered` is added on request.
It counts user exclusions, path policy, configuration and ignored entries in
the current inventory. If applicable, `outputs` counts omitted output
candidates before user exclusions. This keeps the count unchanged if you
exclude a disabled output by name. It cannot tell which file would have changed
next. No excluded or historical filename is returned. A missing or excluded
focus gets the same generic error.

- `no-history` or `no-seed-edits` means the window had no usable changes
  or none involving the selected path. Check for a shallow checkout.
- `solo` or `no-partners` means only individual edits or no eligible partners.
- `no-repeat` means joint edits were found, but no pair recurred.
- `few` means one or two recurring partners. `ready` means at least three.
- `unavailable` means the first Git query failed. Inspect `limits` for partial
  searches. The shortlist may be incomplete on a truncated inventory.

### Checking a folder with an index and a test

The default shortlist (or `--classic --module-tests`) can suggest a same-folder companion for `src/cart/index.ts`
and `src/cart/test.ts`. It also accepts `index.test` and `index.spec` stems.
Both paths must have the same JS/TS extension. There must be exactly one
eligible index and one such test inside a non-root directory. In classic mode the
`module-test` hint fills a free slot after an ordinary name match. It may
have zero joint edits. Neither the name match nor this option proves that
the test ran. This rule was first explored on the 1.3 measurement, then evaluated on new projects.

### Following a file moved with edits

```sh
node devcore.mjs history --project ../shop --focus src/pricing.ts --follow-edits --explain
```

By default Git follows exact renames. With `--follow-edits` Git may read
local blobs, including those for excluded files, to compare content at an
80% similarity threshold. This opt-in uses Git's rename limit of 128 for
exhaustive comparisons. It disables text conversion and external diffs.
A similar move can join unrelated histories. Edited moves count as edits,
and a move never creates an exact two-path lead. For sensitive projects
keep the default if even local blob comparison is inappropriate.

## How far back DevCore looks

A query starts with up to 3,000 non-merge commits. For a single starting
file with fewer than three recurring partners, DevCore can read three more
batches of 3,000. It stops after the batch where the file's creation is seen,
three partners are found, the history ends or the total reaches 12,000.
A request with multiple starting files keeps the first batch only. The
planner uses the same rule when you enable `--history`.

If one Git log exceeds 8 MiB, DevCore 1.9 retries smaller adjacent
commit ranges against the same revision. The limit per command stays
at 8 MiB. A logical batch has a 15-second deadline, at most 15 attempts
and at most 32 MiB of accepted output. A single oversized commit cannot
be split. If any range fails the batch is discarded. Other Git errors
do not trigger subdivision.

All batches use the same starting Git revision. A pure rename at the very
end of one batch can still connect edits from the next batch to the current
path. An edit during a move can break this chain. Branches with conflicting
path histories may also give incomplete results. Only current allowed paths
appear in the output.

- `commits` gives the number inspected, including unrelated changes.
- `truncated` flags a partial result. Earlier history may be outside the
  window or outside a shallow clone. Other caps can also set this flag.
- `extensionFailed` means the first batch worked but an older batch failed.
  Completed batches still contribute. Discarded batches never contribute.
- `unavailable` means even the initial history query failed.
- `oneOffPairs` counts allowed starting-file and partner pairs seen only
  once. A large number may explain why there are so few recurring matches.

## An optional lead when no pair repeats

```sh
node devcore.mjs history --project ../shop --focus src/pricing.ts --sparse --json
```

With `--sparse`, an empty `matches` list can be accompanied by up to three
low-confidence `leads`. Each lead comes from one joint edit touching exactly
two paths, before filters. An edit touching two source files and an excluded
file is still a three-file edit. Pure moves in the same commit also disqualify
a lead. The first snapshot of a repository cannot generate one.

```json
{
  "path": "tests/cart.ts",
  "via": "src/pricing.ts",
  "count": 1,
  "kind": "single-pair",
  "ageDays": 19
}
```

This example suggests opening the cart test to check for a relationship.
The two files may have changed together by accident. `ageDays` counts full
days back from the newest commit time inspected. The most recent leads
come first, with path order breaking ties. A failed extension suppresses
these tentative leads. They never enter a plan, VS Code or MCP.

By default the command reads tracked names and local Git metadata. It
does not inspect source bodies or run a test. Keep default name filters
for private work. If using `--public-names` on a known public checkout,
treat that as a separate experiment because the eligible files change.
A comparison that counts one-off leads should also report results using
only recurring matches.
