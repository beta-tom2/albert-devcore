# Check gRPC contracts and queue consumers

Use the standalone `messages` command for evidence about a publisher or
client. It reads a selected local checkout and up to four peers. No
application starts and no request or message is sent.

```sh
node devcore.mjs messages --project ../shop --focus src/publish.ts --peer ../worker --json
```

Suppose `src/publish.ts` contains
`channel.sendToQueue("orders.ready", data)`. The first peer contains
`channel.consume("orders.ready", processOrder)` on line 10 of `jobs.ts`.
A result for the publish call might look like this.

```json
{
  "path": "src/publish.ts",
  "line": 8,
  "kind": "queue",
  "candidates": [{"root": 1, "path": "jobs.ts", "line": 10}],
  "status": "matched"
}
```

Root 0 is the project. Peers use their positions in the command, starting
at 1. `matched` means a single static candidate. `ambiguous` means multiple
candidates, `unresolved` means none and `partial` means a limit or incomplete
token stream affected the scan. An unsupported call can be absent even in
a complete scan.

## What can be linked?

| Kind | Source | Destination |
| --- | --- | --- |
| gRPC | A full literal method such as `channel.unary_unary("/shop.Orders/Read")` or `client.makeUnaryRequest("/shop.Orders/Read", …)` | An `rpc Read` declaration inside `service Orders` in a `.proto` schema with package `shop`. This identifies the contract. The implementation and deployment remain unknown. |
| AMQP | `sendToQueue` or a Python `basic_publish` with explicit empty exchange and literal routing key | `consume` or a Python `basic_consume` with an explicit queue keyword |
| KafkaJS | `send({topic: "orders.ready", messages: data})` | `subscribe({topic: "orders.ready"})` |

The gRPC lookup also recognizes the other standard Python channel streaming
methods and JavaScript `makeServerStreamRequest`, `makeClientStreamRequest`
and `makeBidiStreamRequest`. It matches the exact package, service and RPC
name. It does not check request types or stream direction.

Queue and topic names must be ordinary string literals with 1–249 ASCII
letters, digits, periods, hyphens or underscores. Matching is case-sensitive
and separate for AMQP and KafkaJS. These checks identify common call shapes.
Unrelated APIs can have the same shape. Generated stubs without a literal
method, computed topics, non-default exchange bindings, broker identity,
consumer groups and delivery guarantees are outside this check.

## Bounds and privacy

Only the filtered local JS, TS, Python and protobuf inventory is considered,
including JS and TS dialects. Repeating `--exclude` applies the exclusions to
every root. The command caps each source at 65,536 tokens, client calls at
256, candidate registrations at 4,096 and results at 16 per call.
The output omits message contents, broker addresses, contract names and
routing keys. Review relative filenames before sharing them.

Run `node --test tests/messaging.test.mjs` to verify these cases locally.
