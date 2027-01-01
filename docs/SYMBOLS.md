# How DevCore traces a function

Two folders can both define a function called `rate`. Selecting the declaration
in one file now anchors the trace to that file. A declaration with the same
name in another file can coexist with it. Two declarations with that name
in the focus file remain ambiguous.

After [configuring the optional local parser](GRAPH.md#optional-function-analysis),
run from the DevCore folder using a trusted Python outside the target project.

```sh
node devcore.mjs plan --project ../shop --focus src/pay.ts --symbol rate --depth 4 --ast-python "$HOME/.devcore-parser/bin/python" --json
```

In this example, `src/pay.ts` exports `rate`. The first file below imports the
function as `vat`. The second one accepts a callback with that same name.
Only the first function supplies evidence of a call to the export.

```ts
// src/total.ts
import { rate as vat } from "./pay.js"
export function total() { return vat() }

// src/preview.ts
import { rate as vat } from "./pay.js"
export function preview(vat: () => number) { return vat() }
```

## What contributes an edge

| Family | Evidence checked | Important gaps |
| --- | --- | --- |
| JavaScript, TypeScript, TSX | Explicit ESM declarations, named imports, aliases, namespace calls named default function exports and simple CommonJS namespace or destructured imports. File selection reuses [alias rules](ALIASES.md). | Re-exports, anonymous defaults, dynamic CommonJS exports, computed calls and dynamic imports. |
| Python | Root and package-relative imports, `from .pay import rate as vat`, `import shop.pay as prices` followed by `prices.rate()`. | Custom import paths, wildcard imports, re-exports, multi-module import lists and runtime binding. |
| Java and C# | Calls qualified by a simple declared class name, calls within the current class and direct class receivers. | Overload selection, type inference, inheritance and package disambiguation. |
| Other grammars | A unique matching declaration within the language family. | Matching a name can produce a false link. |

The worker checks recognized parameters and simple assignments before using
an outer binding. Bare calls in JavaScript and Python can still fall back to
a single top-level name across the scan. An explicitly imported but missing
target or unknown receiver cannot use this fallback. Local scope is modeled
at function granularity. Nested callbacks, destructuring, block scopes and
rebinding can defeat these heuristics. The parser does not run the project.

## Reading the evidence

The JSON `syntax` object counts imported, local, qualified and fallback edges
across the scan. Their sum equals `edges`, including links inside a file.
`ambiguous` counts multiple possible targets. `shadowed` counts blocked
names. `unresolved` includes unmatched calls to third-party and built-in
functions. These counters describe recognized calls only. Review the
reported lines before assuming a function ran.

The module lookup uses source literals and numeric file identifiers from
the filtered scan. It never searches the checkout for extra files. Limits
are 512 lookup attempts per file, 32,768 across the scan, 100,000 scoped
declarations, 100,000 alias and shadow entries combined, and 32 enclosing
scopes per lookup. A lookup budget overrun marks the scan partial. Beyond
the scope depth, a call remains unresolved.

See the [regression cases](../tests/syntax.test.mjs). Set
`DEVCORE_TEST_PYTHON` to the trusted interpreter before running
`node --test tests/syntax.test.mjs` to include parser-dependent cases.
