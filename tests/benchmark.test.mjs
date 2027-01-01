import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mergedLength, verified, comparePlan, summarize } from '../bench/metrics.mjs';

test('bench merges adjacent bytes by rank and resolves ties left to right', () => {
  const ranks = new Map([['aa', 1], ['ab', 2], ['bc', 0], ['aab', 4]]);
  assert.equal(mergedLength('aaa', ranks), 2);
  assert.equal(mergedLength('aab', ranks), 1);
  assert.equal(mergedLength('aabc', ranks), 2);
  assert.equal(mergedLength('abca', ranks), 3);
});

test('benchmark rejects a changed corpus or CLI', () => {
  assert.throws(() => verified(Buffer.from('tampered'), '0'.repeat(64)), /digest/);
});

test('benchmark measures held-out tests separately from selected bytes', () => {
  const files = new Map([['fixed.js', { bytes: 11, tokens: 4 }], ['test.js', { bytes: 9, tokens: 2 }]]);
  const sample = { files: [{ path: 'fixed.js' }], usedBytes: 11, budgetBytes: 16, truncated: true };
  const miss = comparePlan(sample, files, 'test.js');
  const hit = comparePlan({ ...sample, files: [{ path: 'test.js' }], usedBytes: 9 }, files, 'test.js');
  assert.equal(miss.targetRank, null);
  assert.equal(hit.targetRank, 1);
  assert.deepEqual(summarize([miss, hit]), { hits: 1, bytes: 20, tokens: 6, files: 2 });
  assert.throws(() => comparePlan({ ...sample, usedBytes: 12 }, files, 'test.js'), /bytes/);
  assert.throws(() => comparePlan({ ...sample, budgetBytes: 10 }, files, 'test.js'), /budget/);
});

test('published replay cases pin separate implementation edits and test targets', () => {
  const cases = JSON.parse(readFileSync(new URL('../bench/cases.json', import.meta.url)));
  assert.equal(new Set(cases.map(c => c.repo)).size, cases.length);
  for (const c of cases) {
    for (const rev of [c.base, c.commit]) assert.match(rev, /^[a-f0-9]{40}$/);
    assert.ok(c.paths.includes(c.target) && !c.edit.includes(c.target));
    assert.ok(c.edit.length && c.edit.every(f => c.paths.includes(f)));
    assert.match(c.sha256, /^[a-f0-9]{64}$/);
  }
});
