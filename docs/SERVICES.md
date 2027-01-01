# Trace an HTTP request to a handler and a data store

A change to the order page may affect a handler in another checkout. From
the DevCore folder, point the CLI at a client file and the Git roots you
trust. For a single repository, omit `--peer`.

```sh
node devcore.mjs services --project ../shop --focus src/order.ts --peer ../api --exclude generated --json
```

Suppose `src/order.ts` in the shop contains this request.

```ts
const order = await fetch(`/orders/${id}`)
```

In the API checkout, `routes.py` contains a matching FastAPI handler.

```py
@app.get("/orders/{id}")
def read_order(id: int):
    return db.execute(text("SELECT total FROM orders WHERE id = :id"), {"id": id})
```

Look at the first entry in `calls`. The client line points to the request.
Its GET candidate in root 1 points to line 1 of `routes.py`. The candidate's
`stores` lists the SQL table `orders` at line 3. Check those lines against
the running application's base URL, router mounts and database mapping.

## Shared HTTP clients

For a one-argument wrapper, use a literal root-relative path in a top-level
call or a simple module-level function body. For example, both calls below request `/billing/orders`.

```ts
function load(path) { return fetch("/billing" + path) }
load("/orders")

const billing = axios.create({baseURL: "/billing"})
billing.get("/orders")
```

The wrapper can also be a simple arrow function. Supported fetch wrappers
pass the argument directly or prepend a literal prefix. DevCore follows
one relative named ES module import to a direct export, checking at most
32 distinct imported files. In JSON, the call's `client.path` and
`client.line` identify the wrapper declaration. Computed hosts, wrapper
chains, nested closures and ambiguous parameter bindings are skipped.
Use a distinct client name to avoid local shadowing.

## Imported Express handlers

The route and its handler can live in separate files in the same checkout.
For example, the client can request `GET /orders/42` from this API.

`api/routes.ts`

```ts
import { getOrder as show } from "../orders.js"
app.get("/orders/:id", checkSession, show)
```

`orders.ts`

```ts
export async function getOrder(req: Request, res: Response) {
  const rows = await db.query("SELECT total FROM orders WHERE id = $1", [req.params.id])
  res.json(rows)
}
```

In the JSON candidate, `path` and `line` still locate the route registration.
`handler` locates the imported function. Each store in that function also
includes a path. All three locations belong to the candidate's root.

```json
{
  "root": 1,
  "path": "api/routes.ts",
  "line": 2,
  "handler": { "path": "orders.ts", "line": 1 },
  "stores": [{ "kind": "sql", "table": "orders", "access": "read", "line": 2, "path": "orders.ts" }]
}
```

DevCore checks one relative named ES module import, including an optional
`as` alias, for the last argument of a top-level registration. The target
must have a direct top-level `export function` or `export async function`
declaration. Simple TypeScript return names and `Promise<Name>` are supported.
An explicit `.js` import can point to a unique TypeScript source when the
JavaScript file is absent. Resolution only uses the files admitted in that
checkout. An excluded, missing or ambiguous target leaves the route visible
without imported handler evidence. A matched route alone does not confirm
its handler. Same-file store locations keep the original line-only format.

## Following a data access function

DevCore can look through one extra named function call inside an Express
or FastAPI handler. For example, replace the direct query in `orders.ts`
with this code.

```ts
import { lookup as findOrder } from "./queries"
export async function getOrder(req, res) {
  res.json(await findOrder(req.params.id))
}
```

In `queries.ts`, export the function directly.

```ts
export function lookup(id) {
  return prisma.order.findUnique({ where: { id } })
}
```

In the candidate's `stores` array, `call` points to line 3 in `orders.ts`,
`via` points to the function declaration on line 1 in `queries.ts`, and
`path` and `line` identify the Prisma operation on line 2. `access` is
`read`, `write` or `unknown`. Prisma returns the model name. Supabase
selects and mutations are classified when the relevant operation directly
follows the literal table selector. SQL access is inferred from the leading
verb. This describes syntax, not the side effects of a running query.

The extra hop supports a unique top-level function in the current file
or a named import within the same checkout. Python supports unqualified
calls after explicit `from .queries import lookup as find_order` and
simple absolute module paths rooted at the checkout. The scan does not
use Python's module search path. Receivers such as `repository.lookup()`,
runtime dispatch and further helper chains remain unresolved.

## Nested mounts and service identity

A router can be mounted on another router. For example, a request to
`/v2/shop/products/7` can reach the last line below.

```ts
const shop = express.Router()
const products = express.Router()
app.use("/v2", shop)
shop.use("/shop", products)
products.get("/products/:id", show)
```

The candidate's `mounts` list points to lines 3 and 4, outer mount first.
Express can also place routers in literal middleware arrays or before
a trailing error handler. FastAPI uses `APIRouter(prefix=...)` and `include_router(..., prefix=...)`.
Explicit imports can cross files inside a checkout. For Express, use
`export const products = express.Router()` with a relative named import
or a default import paired with `export default products`. For FastAPI,
use `from .products import router as products`. Unresolved dynamic prefixes
do not establish a static mount. An isolated route can still appear without
a prefix if its mounting code was excluded, omitted or unsupported.

When two services register the same method and route, keep all candidates
until you know which service the client uses. You can then explicitly
select a single destination for every request in the focus file.

```sh
node devcore.mjs services --project ../shop --focus src/order.ts --peer ../billing --peer ../catalog --target-root 1
```

Here, `1` selects billing. Omitting `--target-root` includes all roots.
This option narrows the reported destinations. All supplied directories
must still be trusted local checkouts. A shared client that calls more than
one service may need separate runs.

## Read the evidence

Root 0 is the project. Roots 1–4 correspond to peers in argument order.
All paths are relative to their own root and lines start at 1. A route
matches by HTTP verb and path segments. Query strings and fragments are
ignored. A template segment like `${row.id}` requires a declared parameter.
A literal such as `me` can match both `/users/me` and `/users/:id`.

| Status | Meaning |
| --- | --- |
| `matched` | One static candidate in the selected files. Verify it manually. |
| `ambiguous` | Multiple candidates. All remain visible up to the output limit. |
| `unresolved` | A recognized request has no candidate in this scan. |
| `partial` | A scan or result bound was hit. The number of matches may change with a narrower scope. |

An empty call or store list can mean unsupported syntax. Server names,
data access and handler scope are lexical hints. A match does not establish
that code ran or that a test exercised it.

See [additional HTTP providers](FRAMEWORKS.md) for Next.js, Django,
Spring and ASP.NET. Use the separate [gRPC and queue guide](MESSAGING.md)
for non-HTTP contracts.

## Supported patterns

- Client calls in the focus file include JavaScript and TypeScript
  `fetch`, `axios.post` and similar calls, plus Python `httpx` and `requests`
  methods. Paths must be root-relative. Supported verbs are GET, POST, PUT,
  PATCH, DELETE, HEAD and OPTIONS. A plain fetch defaults to GET. Unknown
  options, spreads, escaped paths and computed methods are skipped.
- Route registrations use Express-style `app.get("/orders/:id", handler)`
  or FastAPI-style `@router.get("/orders/{id}")`, with receivers named
  `app`, `router`, `api` or `server`, or a recognized router binding.
  Data access is scoped to the final JS inline callback, a uniquely named
  function declaration in the same file, a supported imported function,
  or a Python function immediately following its decorator.
- Supabase `from` and `table` accept a literal identifier. Prisma operations
  such as `prisma.order.findMany()` return a model name. The physical SQL
  table can have a different name. Driver `query` and `execute` calls accept
  simple literal SELECT, INSERT, UPDATE and DELETE statements, including
  `execute(text(...))`. Only the first recognized table is reported.
- Remaining gaps include default handler imports, namespace and dynamic
  imports, re-exports, imported arrow functions, proxy rules, computed
  wrappers, absolute hosts, escaped and nested templates, regular
  expressions, generated code, control flow, lexical shadowing, SQL joins,
  quoted SQL identifiers and ORM mappings. Nested function declarations and
  arrow bodies are skipped, including callbacks that might run at runtime.

## Limits and privacy

No server, database, model or project code is called. Each selected checkout
uses the ordinary filtered scan. Each repeatable `--exclude` applies to every
root. Blocked names stay excluded. The report includes relative paths and
store identifiers. Review these before sharing. URLs, SQL statements,
query strings and absolute checkout roots are omitted.

The scan allows four peers, 65,536 tokens per file, 256 calls, 4,096 routes,
16 candidates per call and 16 store hints per route. Handler inspection also
has a 65,536-token budget per file. Within a checkout, the mount graph allows
8,192 nodes, 8,192 edges, eight levels and 16 prefixes per router.
The data pass permits 8,192 handler and helper requests per checkout.
It groups requests by module, with one additional bounded parsing pass
per requested file per hop. Truncated token streams cannot establish
an imported handler. Paths are limited to 1,024 characters
and 32 segments. Unsupported patterns are skipped even when `truncated` is
false. Narrow the set of peers or exclude generated directories to reduce
the chance of truncation.

Run `node --test tests/services.test.mjs` to reproduce the focused cases.
From the repository root, `python -B bench/compare/handlers.py` checks
three complete client → registration → handler → store chains and five
negative examples. These are small synthetic checks for DevCore only.
