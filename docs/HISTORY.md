# Finding a companion file in sparse Git history

A small module may change only once per year, even when its repository gets
hundreds of unrelated commits a day. Start with one tracked file and ask
which **other files were edited with it repeatedly**.

```sh
node devcore.mjs history --project ../shop --focus src/pricing.ts --json
```

Look at `matches` first. Every result needs at least two joint edits in
the inspected history. Its `count` is the number of qualifying joint edits
and `score` is used to order them. For the weighting rule and exclusions,
see [the graph guide](GRAPH.md#history-is-a-separate-signal).

## How far back DevCore looks

A query starts with up to 3,000 non-merge commits. For a single starting
file with fewer than three recurring partners, DevCore can read three more
batches of 3,000. It stops after the batch where the file's creation is seen,
three partners are found, the history ends or the total reaches 12,000.
A request with multiple starting files keeps the first batch only. The
planner uses the same rule when you enable `--history`.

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

The standalone command reads tracked names and local Git metadata. It
does not inspect source bodies or run a test. Keep default name filters
for private work. If using `--public-names` on a known public checkout,
treat that as a separate experiment because the eligible files change.
A comparison that counts one-off leads should also report results using
only recurring matches.
