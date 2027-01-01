# Which existing test should I open?

We replayed six real JavaScript changes. We showed DevCore the implementation
edits and checked whether its reading plan included the **existing test file**
the maintainer also changed. Both versions ran with `--changes --budget 32768`.
Every plan included all the implementation edits.

| Plan | Tests found | Files selected | Source bytes | Source tokens |
| --- | ---: | ---: | ---: | ---: |
| DevCore 0.5.0 | 3/6 | 10 | 86,499 | 22,691 |
| DevCore 1.1.0 | 5/6 | 34 | 138,983 | 38,650 |
| All files in the six samples, uncapped | 6/6 | 141 | 563,762 | 153,597 |

The new plans found the Chalk and p-limit tests at a cost of **15,959 more
source tokens** across the six cases. In Chalk, 12 of 13 files were selected.
In Size Limit, the plan found the right test using just 3 of 98 files.

## Results by change

Positions start at one. A dash means the test was missing. The last two
columns count tokens in the selected files and in the entire case.

| Upstream change | Test held back | 0.5 rank | 1.0 rank | 1.0 tokens | All tokens |
| --- | --- | ---: | ---: | ---: | ---: |
| [Nano ID](https://github.com/ai/nanoid/commit/0b2cec58ffd5ddc45978bf75a3bab46f53c76128) | `test/index.test.js` | 3 | 3 | 7,564 | 8,916 |
| [Chalk](https://github.com/chalk/chalk/commit/9c93a04eae27fb1801764fbd60eb0811e2068b83) | `test/chalk.js` | — | 4 | 8,834 | 9,840 |
| [p-limit](https://github.com/sindresorhus/p-limit/commit/9df0d27f82ab3cb6d7e1087f5bda94ce911d33ca) | `test.js` | — | 2 | 5,557 | 7,158 |
| [p-map](https://github.com/sindresorhus/p-map/commit/797b1eb3544e9afb02c5ed6f9d1a9eb969962f10) | `test.js` | — | — | 6,483 | 82,987 |
| [rfdc](https://github.com/davidmarkclements/rfdc/commit/8c6bfec5610aa47eee23f624db692c751a56268f) | `test/index.js` | 2 | 2 | 6,555 | 6,555 |
| [Size Limit](https://github.com/ai/size-limit/commit/db5e3de586950abb501aece615fefebe963f5319) | `packages/esbuild/test/index.test.js` | 2 | 2 | 3,657 | 38,141 |

**The miss matters.** The p-map test alone occupies 278,055 bytes, over eight
times the budget. Version 1.0 flagged a partial plan. This single project
accounts for over half the uncapped token total. Pooling everything into a
percentage would reward skipping a useful test.

## Reproduce

Use a trusted checkout of DevCore 1.1.0, Git and Node.js 20+. From the repo
root, choose a fresh cache path outside the checkout. The first command makes
one-time HTTPS requests to OpenAI's public storage and GitHub's raw file host.
It retrieves the tokenizer vocabulary, the 0.5.0 CLI and the pinned JS samples.
It never sends project files. Use the same cache for subsequent offline runs.

```sh
node bench/prepare.mjs ../devcore-replay-cache
node bench/replay.mjs ../devcore-replay-cache
```

Compare stdout to [results.json](results.json). Reference run on Linux, Node
24.24.0. The replay verifies SHA-256 digests, including the 0.5.0 CLI before
running it. It makes a temporary Git repository per case and removes it
afterwards. No JavaScript from the sample projects is executed.

## Method and limits

1. [cases.json](cases.json) pins one hand-picked change per project, the
   parent revision, paths and digests. Each case includes a pre-existing
   JavaScript test edited in the same commit. Samples cover local imports,
   name matches, a monorepo and an oversized test. The sample is small and
   deliberately selected. Broader accuracy cannot be inferred.
2. Start from the listed nonempty JS files at the parent commit. Exclude
   hidden, vendored, executable-bin and config paths. Size Limit uses its
   packages subtree. Apply only the listed implementation edits. No commit
   title, test edit, target name or other hint is supplied to either CLI.
3. Score one hit if the old version of the co-edited test appears anywhere in
   the plan. This measures file retrieval. Other selected files can be useful,
   and matching the test does not prove a fix or successful test execution.
4. Count UTF-8 bytes and ordinary [o200k_base](https://github.com/openai/tiktoken)
   tokens separately per file, then sum them. The small benchmark-only JS
   counter uses the public merge ranks and checks three [OpenAI Cookbook
   examples](https://developers.openai.com/cookbook/examples/how_to_count_tokens_with_tiktoken).
   See [NOTICE.md](NOTICE.md). The CLI itself returns paths and reasons.
   Counts describe reading every selected file in full. They exclude prompt
   wrappers, tools, output and caching. We did not measure paid API usage,
   agent latency, answer quality or another product's performance.
