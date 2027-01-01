import { createHash } from 'node:crypto';

export function verified(data, expected) {
  if (createHash('sha256').update(data).digest('hex') !== expected) {
    throw new Error('Benchmark digest mismatch. Use a freshly prepared cache.');
  }
  return data;
}

// o200k_base pre-tokenization, adapted for Node 20. See NOTICE.md.
const lower = String.raw`[\p{Ll}\p{Lm}\p{Lo}\p{M}]`;
const upper = String.raw`[\p{Lu}\p{Lt}\p{Lm}\p{Lo}\p{M}]`;
const prefix = String.raw`[^\r\n\p{L}\p{N}]?`;
const suffix = "(?:'[sStTmMdD]|'[rR][eE]|'[vV][eE]|'[lL][lL])?";
const pieces = new RegExp([
  prefix + upper + '*' + lower + '+' + suffix,
  prefix + upper + '+' + lower + '*' + suffix,
  String.raw`\p{N}{1,3}`,
  String.raw` ?[^\p{White_Space}\p{L}\p{N}]+[\r\n/]*`,
  String.raw`\p{White_Space}*[\r\n]+`,
  String.raw`\p{White_Space}+(?!\P{White_Space})`,
  String.raw`\p{White_Space}+`,
].join('|'), 'gu');

// Latin-1 is a lossless map from a byte sequence to a JS string.
export function mergedLength(bytes, ranks) {
  const tokens = bytes.split('');
  while (tokens.length > 1) {
    let best = Infinity, index;
    for (let i = 0; i + 1 < tokens.length; i++) {
      const rank = ranks.get(tokens[i] + tokens[i+1]);
      if (rank < best) { best = rank; index = i; }
    }
    if (best === Infinity) break;
    tokens.splice(index, 2, tokens[index] + tokens[index+1]);
  }
  return tokens.length;
}

export function tokenCounter(vocab) {
  const ranks = new Map(vocab.toString('ascii').trim().split('\n').map(line => {
    const [key, rank] = line.split(' ');
    return [Buffer.from(key, 'base64').toString('latin1'), Number(rank)];
  }));
  const counts = new Map();
  return text => {
    let total = 0;
    for (const [piece] of text.matchAll(pieces)) {
      if (!counts.has(piece)) {
        const bytes = Buffer.from(piece).toString('latin1');
        counts.set(piece, ranks.has(bytes) ? 1 : mergedLength(bytes, ranks));
      }
      total += counts.get(piece);
    }
    return total;
  };
}

export function summarize(rows) {
  const result = { hits: 0, bytes: 0, tokens: 0, files: 0 };
  for (const row of rows) {
    if (row.targetRank) result.hits++;
    for (const key of ['bytes', 'tokens', 'files']) result[key] += row[key];
  }
  return result;
}

export function comparePlan(plan, files, target) {
  const paths = plan.files.map(f => f.path);
  const bytes = paths.reduce((total, path) => total + files.get(path).bytes, 0);
  const tokens = paths.reduce((total, path) => total + files.get(path).tokens, 0);
  if (bytes !== plan.usedBytes) throw new Error('Selected bytes differ from the plan.');
  if (bytes > plan.budgetBytes) throw new Error('Exceeded budget.');
  return { targetRank: paths.indexOf(target) + 1 || null, files: paths.length,
    bytes, tokens, partial: plan.truncated };
}
