# Which implementation does this call use?

Two modules can both define `rate`. A search for the name finds both. DevCore
uses the selected declaration and looks for callers and dependencies that
lead back to it. Try this in a trusted checkout after
[setting up the optional parser](GRAPH.md#optional-function-analysis).

```sh
node devcore.mjs plan --project ../shop --focus src/pay.ts --symbol rate --depth 4 --ast-python "$HOME/.devcore-parser/bin/python" --json
```

If multiple declarations in the same file have the same name, append the
**one-based line of the declaration**. For a method called `price` on line 23,
use `--symbol price@23` in the CLI or `"symbol":"price@23"` in MCP. A wrong
line or two matching declarations on the same line leaves the query unresolved.
The VS Code selection command accepts a unique function name.

## Follow an export

```ts
// src/pay.ts
export function rate() { return 7 }

// src/index.ts
export { rate as vat } from "./pay.js"

// src/cart.ts
import { vat } from "./index.js"
export function cart() { return vat() }
export function preview(vat: () => number) { return vat() }
```

Selecting `rate` reaches the call inside `cart`. The parameter inside
`preview` hides the imported name. The export in `index.ts` forwards a name
without making a call, so the trace links the caller directly to `pay.ts`.
A result is a static suggestion. Check the reported line before assuming
the function actually ran.

## Evidence by language

| Language | Import and call evidence | Remaining limits |
| --- | --- | --- |
| JavaScript | Named, namespace and default imports, export lists, star exports, literal CommonJS module forwarding, destructured or selected members, callback and block shadows | Runtime keys and module factories, arbitrary assignments, bundler-specific resolution |
| TypeScript and TSX | Same evidence, selected import aliases, removal of type-only bindings, calls in JSX expressions | No project-wide type inference, JSX tags alone do not prove calls |
| Python | Multiple imports, dotted module calls, aliases, root or src layout, relative packages, named forwarding, comprehension and lambda shadows | Wildcards, dynamic imports, runtime rebinding and custom search paths |
| Java | Packages, static imports, named classes and explicit receivers, simple base classes, argument count and selected literals | Generic inference, interface dispatch, boxing and implicit conversions |
| C# | Block and file namespaces, using aliases, named receivers, simple base classes, argument count and selected literals | Extension method selection, dynamic dispatch and partial types |
| Kotlin | Packages, aliases, top-level functions, typed receivers, simple base classes, argument count and selected literals | Extension receivers, defaults, implicit receivers and complex delegation |
| Go | Directory and package identity, local go.mod imports, named imports, typed receivers and scope shadows | Build tags, workspaces, replace directives and interface dispatch |
| Rust | Explicit modules, crate, self and super paths, grouped imports, aliases and selected associated functions | Inline modules, wildcard imports, macros, traits and conditional compilation |

These eight languages support call hints and import-aware resolution for the
forms above. None provides full compiler type checking. For other languages,
the [import guide](IMPORTS.md) and [grammar smoke tests](../tests/syntax.json)
describe narrower support. Other parsed languages can use unique-name matches.
Files without a grammar can still contribute Git history within the path policy.

## Interpret the result

- `syntax.imported`, `local`, `qualified` and `fallback` count accepted edges
  across the whole scan, including calls within a file. Their sum is `edges`.
  Unqualified JS and Python calls can still fall back to a unique top-level
  name. This may pick an unrelated declaration.
- `ambiguous` counts multiple possible targets. `shadowed` counts blocked
  names. `unresolved` includes third-party and built-in calls. Unknown syntax
  can also escape recognition entirely.
- `truncated` flags a partial analysis. A missing edge is inconclusive,
  especially in a partial scan or with omitted files.

Only filtered text, language extensions and numeric module destinations reach
the isolated worker. The worker loads its shipped adapters from the installation
directory. It never imports or runs the checkout. The module table allows 512
lookups per file and 32,768 overall. Named export forwarding allows 24 hops
and 250,000 lookups per scan. Local lookup stops at 32 enclosing scopes.
Nominal resolution bounds ancestry, parameters, overload candidates and base
steps. See the [overall parser limits](GRAPH.md#optional-function-analysis).

[Read the line-level comparison](https://github.com/beta-tom2/albert-devcore/blob/v1.5.0/bench/compare/RELEASE_15.md) or inspect
the regression tests for [bindings](../tests/bindings.test.mjs),
[class receivers](../tests/nominal.test.mjs) and [packages](../tests/systems.test.mjs).
