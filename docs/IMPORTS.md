# Which imports can the portable planner follow?

An import hint connects two files in the filtered scan. The line number on
a consumer points to the import. Follow a hint to decide what to read next.
An unused import or a disabled build branch can still appear. An import does
not establish which function actually ran or whether a test covers it.

## Examples and limits

These are **file-level lexical rules**. The language column includes styles,
component formats and schemas. Each row gives a representative input. A
matching file must already be in the scan. The planner will never download a
dependency, execute the project or search the machine for a missing module.

| Source | Example | Resolution and limits |
| --- | --- | --- |
| JavaScript, TypeScript | `import {price} from "./price"` | Relative imports, re-exports, literal `require` and `import()`. Tries exact paths and unique extension or index matches. Can map `.js` to `.ts`. Supports [local workspace exports and TS path aliases](ALIASES.md). Skips computed requests. |
| Python | `from ..money import (amount as total,)`, `from . import receipt` | Relative modules and absolute names under the checkout root or `src/`. Handles aliases, multiline parenthesized lists, explicit backslash continuation, `.py`, `.pyi` and package initializers. Jumps to the first line of the import. Skips ambiguous choices. No interpreter search path. |
| Go | `import "example.org/shop/money"` | Uses the nearest scanned `go.mod` to find local packages, including grouped imports. Suggests eligible non-test Go files in that package. No workspace replacements, platform filtering or build tags. |
| Rust | `pub mod shop;`, `pub use crate::shop::{price::compute as amount, cart::Item};` | Resolves `name.rs` or `name/mod.rs` for `crate`, `super` and `self` paths. Supports renamed items and one flat brace list across lines. Tries each member independently and can remove a trailing item name. Skips nested lists, globs, Cargo dependencies and macro expansion. |
| C, C++, CUDA, GLSL, HLSL | `#include "api.h"` | Exact path relative to the source file. Skips system headers, include directories supplied by the compiler and macros. Assumes quoted includes are enabled by the shader toolchain. |
| Java, Kotlin, Scala, Groovy | `import org.shop.A`, `import static org.shop.A.price;`, `import org.shop.*;` | Matches a declared package and the first recognized type. For a package wildcard, requires a subsequent matching identifier with a unique target across imported packages. Explicit imports take precedence. No classpath or compiler scope analysis. |
| Kotlin declarations | `import prices.total as quote` | Also recognizes ordinary top-level types, functions, properties and type aliases. Simple brace tracking skips members. Overloads in different files are ambiguous. Generic and extension functions, shadowing and complex annotations may be missed. |
| C# | `using static Shop.Price;`, `using Shop;` | Declared namespace and first type. An ordinary namespace import also requires a matching identifier in subsequent code. A duplicate type across imports is ambiguous. No project references or type inference. |
| Ruby | `require_relative "price"` | Relative exact path or `.rb`. Skips computed paths and gem lookup. |
| PHP | `require_once __DIR__ . '/price.php';` | Literal include or require, optionally with `__DIR__`. Plain relative paths assume the source directory. No Composer autoloading. |
| Dart | `export 'money.dart';` | Relative import, export and part statements. Skips `package:` and `dart:` URIs. |
| CSS, SCSS, Less | `@import url("./base.css");`, `@use "palette" as colors;` | Quoted local paths for import, use and forward. SCSS can resolve partials and index files. Skips remote URLs, ambiguous partials and load paths. |
| Vue, Svelte | `<script>import Widget from "./Widget.vue"</script>` | Complete script blocks with the opening tag on one line at the start of a line. Shares the JS/TS rules for multiline imports, re-exports, literal calls, TS aliases and workspace exports. Keeps the first import line. No template binding analysis or plugin configuration. |
| Lua, Luau | `local x = require("util.money")` | Dotted names rooted at the checkout, using the source extension or an init file. No runtime package path or instance hierarchy. |
| PowerShell | `Import-Module "$PSScriptRoot\Price.psm1"` | Import-Module and dot sourcing with a double-quoted script-root path. No module search path. |
| Bash | `source "$(dirname "${BASH_SOURCE[0]}")/util.sh"` | Literal path after a dirname expression for the script. Also accepts dot sourcing with `"$0"` when it names the entry script. No working-directory assumptions for plain relative paths. |
| Elixir | `alias Shop.Fee, as: Amount` | Alias, import or require matched against the first literal `defmodule` name in a file. No macro expansion or nested aliases. |
| Haskell | `import qualified Project.Value as P` | Matches a local module declaration. Skips implicit module names and package-qualified imports. |
| Julia | `include("tools.jl")` | Literal source-relative path ending in `.jl`. No evaluated paths. |
| Zig | `const payment = @import("payment.zig");` | Literal source-relative `.zig` import assigned to a constant. Skips build-system module names. |
| Protocol Buffers | `import public "root/value.proto";` | Uses the checkout root for regular, public and weak imports. No external include directories. |
| F# | `#load "tools.fs"` | Single literal `.fs` or `.fsx` path relative to the source script. Skips assembly and NuGet references. |
| Solidity | `import {Money as Price} from "./Money.sol";` | Direct or selective imports of relative `.sol` paths. No package remapping. |
| D | `import shop.fees : total;` | Matches a single declared module. Skips implicit module names and import lists containing several modules. |

## How to verify

Run `node --test tests/languages.test.mjs tests/graph.test.mjs tests/aliases.test.mjs tests/portable.test.mjs` in the
source checkout. The tests include aliases, duplicate declarations, ambiguous
filenames, excluded paths, repeated imports, comments and oversized input.
See [language fixtures](../tests/languages.test.mjs) and
[the JavaScript and TypeScript cases](../tests/portable.test.mjs).

The line-based rules normally expect one statement per line. Multiline strings,
unusual quoting, generated code and conditional imports can produce false
positives or misses. A file can still be found by task, changed path or other
signals when these rules do not recognize it. File extensions accepted for
text scanning are a broader set than the import table above.

The line-based rules skip lines over 4,096 characters after stripping comments
and bound each file to 512 candidate attempts. Python and Rust groups are limited
to 64 physical lines and 4,096 joined characters. C# and JVM wildcard
matching track up to 512 namespaces and 8,192 distinct identifiers per file.
The declaration index accepts 512 declarations per file and 32,768 qualified
names per scan. JavaScript, TypeScript and Vue/Svelte script blocks share a
token scanner that accepts multiline requests and caps each source file
at 512 requests across all blocks. The component scanner is lexical and can
miss unusual markup, multiline opening tags or generated scripts. Check `linksTruncated` for incomplete searches. A false value
does not guarantee complete dependency coverage.
