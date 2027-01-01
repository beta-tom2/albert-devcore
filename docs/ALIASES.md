# Local JavaScript and TypeScript aliases

When a JS or TS file imports a bare specifier, DevCore looks for a TypeScript
path mapping and then a declared local workspace export. Both the metadata and
the destination must already be in the filtered scan. The planner uses no
package manager, module loader, registry or build scripts. Use `--no-links`
to skip dependency hints.

## TypeScript paths

Given a root `tsconfig.json` with these options, an import of
`@domain/payment` can link to `src/domain/payment.ts`.

```json
{
  "compilerOptions": {
    "baseUrl": "./src",
    "paths": { "@domain/*": ["domain/*"] }
  }
}
```

The nearest scanned `tsconfig.json` applies, including comments and trailing
commas. Paths are relative to its directory unless `baseUrl` is set. Exact
keys take priority over a single wildcard, then the longest matching literal
prefix wins. An unresolved or ambiguous matching rule blocks package fallback.
The resolver considers extension and directory-index candidates, and can link
a `.js` import to `.ts` or `.tsx`. If multiple distinct files fit, DevCore
abstains even when a compiler would choose the first one.

The planner does not load inherited configs, follow project references, apply
`include` or `exclude` as compiler scopes, or infer implicit aliases from
`baseUrl` alone. See the [TypeScript resolution rules](https://www.typescriptlang.org/docs/handbook/modules/reference.html#paths)
for the full compiler behavior.

## Workspace packages

A local workspace hint needs all three declarations below.

1. The workspace root declares `"workspaces": ["packages/*"]` in
   `package.json`. Literal paths and single-directory `*` segments work.
   The object form with a `packages` list also works.
2. The importing package belongs to that workspace or is its root. It
   declares the target in dependencies, devDependencies, optionalDependencies
   or peerDependencies. The recognized requests are `*`, `workspace:*`,
   `workspace:^`, `workspace:~` and an exact matching numeric x.y.z version.
3. Exactly one workspace member declares that name with a matching export.
   For instance, `{"name":"@shop/money","exports":{".":"./src/price.js"}}`
   in `packages/money/package.json` exposes `packages/money/src/price.js`
   to an import of `@shop/money`.

A string export, explicit subpath or single-star mapping such as
`"./helpers/*": "./src/helpers/*.js"` must point to an existing file in that
package. Private subpaths, conditional exports, unsupported globs, duplicate
names, URL imports and external installs are skipped. There is no implicit
`main` fallback. See [npm workspaces](https://docs.npmjs.com/cli/using-npm/workspaces/)
and [Node package exports](https://nodejs.org/api/packages.html#package-entry-points).

## Limits

Alias analysis caps metadata at 131,072 UTF-16 code units per file, maps at
128 keys, key and specifier lengths at 1,024 code units, fallback lists at
eight entries, workspace declarations at 64 patterns of 512 code units each,
and requests at 32,768 per scan. Check `linksTruncated` for incomplete analysis.
An unrecognized declaration can silently miss a link. Absence of a hint
does not establish that a dependency is unused.

Run `node --test tests/aliases.test.mjs` from the source checkout.
