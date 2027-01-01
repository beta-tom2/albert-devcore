# HTTP providers across four frameworks

Run the [service trace](SERVICES.md) from the DevCore folder. This example
checks a web client against a separate API checkout.

```sh
node devcore.mjs services --project ../shop --focus src/orders.ts --peer ../api --target-root 1 --json
```

The client must use a supported HTTP call. For instance, a request to
`/api/orders/7` can match the GET handler in
`app/api/orders/[id]/route.ts`. Check the candidate's `framework`, `path`,
`line` and `root` fields. A root of 1 refers to the first peer. Without
`--target-root`, a second registration in a different checkout can make
the result ambiguous.

## Which registrations are recognized?

| Provider | Example | Important boundaries |
| --- | --- | --- |
| Next.js App Router | `export async function GET() { … }` in `app/api/orders/[id]/route.ts` | JS, JSX, TS and TSX route modules. Simple exported const arrows also work. A single dynamic folder accepts one segment. Simple parenthesized groups are omitted. Catch-all, private, parallel and intercepting paths are skipped. |
| Django | `path("api/orders/<int:id>", read)` in a literal `urlpatterns` list in `urls.py` | A local function or an explicit sibling import from `views.py` needs a supported method decorator. A trailing slash matters. Supports the default, str, int, slug and uuid converters. |
| Spring | `@GetMapping("/orders/{id}")` on a method in a Java `@RestController` with `@RequestMapping("/api")` | Class prefix optional. Simple string values, `value=` or `path=`. GET, POST, PUT, PATCH and DELETE mappings. No composed annotations or method-level generic `@RequestMapping`. |
| ASP.NET | `app.MapGet("/api/orders/{id:int}", …)` or `[Route("api/orders")]` with `[HttpGet("{id:int}")]` | C# minimal APIs on `app` and direct controller attributes. Supports simple parameters, int, long, guid and lowercased `[controller]` substitution. Group builders, multiple class routes and action tokens are outside this subset. |

For Django the method decorators are `@require_GET`, `@require_POST`,
`@require_safe`, `@require_http_methods(["GET"])` and `@api_view(["GET"])`.
Supported sibling imports include `from .views import read as view` and
`from . import views` with `views.read`. A generic view without explicit
method information does not supply an endpoint. Nested `include()`, regular
expression routes and class-based views are skipped.

These are static hints from project files. File layouts, framework
configuration, middleware, deployment prefixes and type conversions can
change runtime routing. Numeric constraints check the shape of the segment,
without checking machine integer limits. A template parameter can only
be checked for position. Multiple plausible registrations remain ambiguous.

The line identifies a declaration or route attribute. For a recognized
Django view, `handler` identifies the function. Direct store hints are
available when a body and a supported data operation can be identified.
An empty list does not establish that the handler never accesses storage.
The shared token, route and candidate caps still apply. No application is
started. Run `node --test tests/frameworks.test.mjs` to check the examples.
