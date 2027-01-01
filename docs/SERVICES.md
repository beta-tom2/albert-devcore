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

## Preview of imported Express handlers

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
  "stores": [{ "kind": "sql", "table": "orders", "line": 2, "path": "orders.ts" }]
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

## Supported patterns

- Client calls in the focus file include JavaScript and TypeScript
  `fetch`, `axios.post` and similar calls, plus Python `httpx` and `requests`
  methods. Paths must be root-relative. Supported verbs are GET, POST, PUT,
  PATCH, DELETE, HEAD and OPTIONS. A plain fetch defaults to GET. Unknown
  options, spreads, escaped paths and computed methods are skipped.
- Route registrations use Express-style `app.get("/orders/:id", handler)`
  or FastAPI-style `@router.get("/orders/{id}")`, with receivers named
  `app`, `router`, `api` or `server`. Data access is scoped to the final JS
  inline callback, a uniquely named function declaration in the same file,
  a supported imported function as described above,
  or a Python function immediately following its decorator.
- Supabase `from` and `table` accept a literal identifier. Prisma operations
  such as `prisma.order.findMany()` return a model name. The physical SQL
  table can have a different name. Driver `query` and `execute` calls accept
  simple literal SELECT, INSERT, UPDATE and DELETE statements, including
  `execute(text(...))`. Only the first recognized table is reported.
- Same-file Express mounts such as `app.use("/v2", router)` and FastAPI
  `APIRouter(prefix="/cart")` with `app.include_router(router, prefix="/api")`
  are recognized for simple local names, with up to 16 mounts each.
- Remaining gaps include default, namespace and dynamic imports, re-exports,
  imported arrow functions, cross-file or nested mounts, proxy rules,
  request wrappers, absolute hosts, escaped and nested templates, regular
  expressions, generated code, control flow, lexical shadowing, SQL joins,
  quoted SQL identifiers and ORM mappings. Nested functions in a recognized
  body can contribute unused stores.

## Limits and privacy

No server, database, model or project code is called. Each selected checkout
uses the ordinary filtered scan. Each repeatable `--exclude` applies to every
root. Blocked names stay excluded. The report includes relative paths and
store identifiers. Review these before sharing. URLs, SQL statements,
query strings and absolute checkout roots are omitted.

The scan allows four peers, 65,536 tokens per file, 256 calls, 4,096 routes,
16 candidates per call and 16 store hints per route. Handler inspection also
has a 65,536-token budget per file. Imported modules get at most one extra
bounded pass each, shared by all requesting routes. Truncated token streams
cannot establish an imported handler. Paths are limited to 1,024 characters
and 32 segments. Unsupported patterns are skipped even when `truncated` is
false. Narrow the set of peers or exclude generated directories to reduce
the chance of truncation.

Run `node --test tests/services.test.mjs` to reproduce the focused cases.
From the repository root, `python -B bench/compare/handlers.py` checks
three complete client → registration → handler → store chains and five
negative examples. These are small synthetic checks for DevCore only.
