# Connect a coding assistant to one checkout

The optional stdio server offers one read-only tool, `devcore_plan`.
It runs the same scanner on every call. It does not open a port, build a
persistent index, modify files, run project scripts or call a model.
Install Node.js 20+ and Git. Unpack the whole portable ZIP in a trusted
location outside the target project.

## Configure the client

For a client using JSON, adapt this example. Use absolute paths you control.
On Windows use escaped backslashes or forward slashes.

```json
{
  "mcpServers": {
    "devcore": {
      "command": "node",
      "args": ["/tools/devcore/devcore.mjs", "mcp", "--project", "/work/shop", "--exclude", "fixtures"]
    }
  }
}
```

For Codex, the equivalent entry in your own `config.toml` is:

```toml
[mcp_servers.devcore]
command = "node"
args = ["/tools/devcore/devcore.mjs", "mcp", "--project", "/work/shop", "--exclude", "fixtures"]
```

Restart the client and check its tool list. Ask it to use `devcore_plan`
with `{"changes":true,"budget":8192}` and explain which test to read first
without opening any source. In a clean checkout try `{"task":"InvoiceTotal"}`
or `{"focus":"src/pricing.ts"}` using an existing path.

Choose exactly one of `task`, `focus`, `changes: true`. Optionally set
`links: false` to skip import and call hints. Use `{"focus":"src/pricing.ts","depth":4,"history":true}` to inspect deeper links and repeated co-edits. For function tracing supply `--ast-python` and a trusted absolute Python path at server startup as described in [GRAPH.md](GRAPH.md). Clients may then pass `symbol` with `focus`. They cannot choose an executable or change the checkout. The project and exclusion rules are
fixed at launch. Supply repeatable `--exclude` paths for each trusted project.
To disconnect, remove this server entry from the client and restart it.

## What crosses the boundary

The text response is a JSON [file plan](PORTABLE.md), including relative paths,
line numbers, reasons and byte counts, never file bodies. Treat filenames as
untrusted data. Paths can identify customers or private projects. Connected
clients may forward results to a model or use their own tools to read files.
Check their settings first. DevCore does not restrict those other tools.
Use the CLI by itself if even paths must stay local.

MCP protocol 2025-11-25, newline-delimited UTF-8 JSON-RPC over stdio.
Input limit 64 KiB per message, plan limit 256 KiB serialized. The budget
applies separately to selected source bytes. Check `truncated` before using
a result. To test the handshake and tool offline:

```sh
node --test tests/mcp.test.mjs
```
