// Explicit, separate download step. No local repository content is uploaded.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { verified } from './metrics.mjs';

const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url)));
if (!process.argv[2]) throw new Error('Provide a fresh cache path outside the checkout.');
const cache = resolve(process.argv[2]);
mkdirSync(cache, { mode: 0o700 });

async function download(url, output, digest) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error('Download failed: ' + response.status + ' ' + url);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (digest) verified(bytes, digest);
  const path = join(cache, output);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes, { flag: 'wx' });
}

const github = 'https://raw.githubusercontent.com/';
await download('https://openaipublic.blob.core.windows.net/encodings/o200k_base.tiktoken',
  'o200k_base.tiktoken', '446a9538cb6c348e3516120d7c08b09f57c36495e2acfffe59a5bf8b0cfb1a2d');
await download(github + 'beta-tom2/albert-devcore/eda6d9156ef78a73ac198b4e06d4df57def5e245/devcore.mjs',
  'v0.5.0.mjs', '048aa8b4eebbf739f601727c4daea4f685e20157d4c78ec8b40b07e967a47be2');

for (const [index, item] of cases.entries()) {
  const files = [];
  for (const [phase, rev, paths] of [['before', item.base, item.paths], ['after', item.commit, item.edit]]) {
    for (const path of paths) {
      if (!/^(?:[\w-]+\/)*[\w.-]+\.js$/.test(path)) throw new Error('Unexpected corpus path');
      files.push([github + item.repo + '/' + rev + '/' + path, join('input', String(index), phase, path)]);
    }
  }
  for (let i = 0; i < files.length; i += 4) {
    await Promise.all(files.slice(i, i + 4).map(([url, path]) => download(url, path)));
  }
  console.log('Prepared ' + item.repo);
}
