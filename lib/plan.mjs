import { posix } from 'node:path';
import { linkNeighbors } from './relations.mjs';
import { fail, filesIn } from './scan.mjs';

import { historyHints } from './history.mjs';
import { syntaxHints } from './syntax.mjs';

export const VERSION = '1.15.0';

export function normalizePath(input) {
  if (typeof input !== 'string' || input.length > 4096) fail('Invalid relative path.');
  const value = input.replaceAll('\\','/').replace(/^\.\//,'').replace(/\/+$/,'').normalize('NFC');
  if (/[\p{Cc}\p{Cf}:]/u.test(value) || value.split('/').some(part => !part || part === '.' || part === '..')) {
    fail('Use a project-relative file or directory.');
  }
  return value;
}

export function makePlan(project, options, excluded = [], astPython) {
  const { symbol, task, changes = false, focus, budget = 32768, links = true, depth = 1, history = false } = options;
  if (typeof changes !== 'boolean' || typeof links !== 'boolean' ||
      Number(changes) + Number(task !== undefined) + Number(focus !== undefined) !== 1 ||
      (task !== undefined && (typeof task !== 'string' || !task.trim() || task.length > 2048))) {
    fail('Choose --changes, --focus <file> or a task of 1 to 2048 characters.');
  }
  if (!Number.isInteger(budget) || budget < 1 || budget > 16777216) fail('Budget must be 1 to 16777216 bytes.');
  if (!Number.isInteger(depth) || depth < 1 || depth > 8) fail('Graph depth must be 1 to 8.');
  if (typeof history !== 'boolean') fail('Use a boolean for history.');
  if (symbol !== undefined && (!astPython || !focus || !links || typeof symbol !== 'string' ||
      !symbol.length || symbol.length>128 || /[\p{Cc}\p{Cf}\s]/u.test(symbol))) fail('Use --symbol with --focus, --ast-python and links enabled.');
  const path = focus === undefined ? undefined : normalizePath(focus);
  return plan(filesIn(project, excluded), task || '', budget, { focus: path, links, depth, history, astPython, symbol });
}

export function plan({ records, git, root, truncated = false }, task, budgetBytes, { focus, links = true, depth = 1, history = false, astPython, symbol } = {}) {
  // Scores and relation metadata live for a single request.
  records = records.map(({path, text, changed}) => ({path, text, changed}));
  if (focus && !records.some(f => f.path.normalize('NFC') === focus)) fail('Focus file unavailable or excluded.');
  const filler = new Set(('the a an as at on in of or to for is and from with how do we this it fix bug check review ' +
    'из во на по за от до как он она это или что для при не мы нужно проверь проверить исправь').split(' '));
  const terms = [...new Set(task.toLowerCase().match(/[\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)*/gu) || [])].filter(x => x.length > 1);
  const specific = terms.filter(word => !filler.has(word));
  const words = (specific.length ? specific : terms).slice(0, 16);
  // Terms consist only of letters, numbers, underscores and interior hyphens.
  const exact = words.length && new RegExp('(?<![\\p{L}\\p{N}_])(?:' + words.join('|') + ')(?![\\p{L}\\p{N}_])','u');
  const sources = new Map();
  for (const file of records) {
    const path = file.path.toLowerCase(), text = file.text.toLowerCase();
    file.test = /(^|[/.\-_])(tests?|spec|__tests__)([/.\-_]|$)/.test(path);
    file.stem = posix.parse(path).name.replace(/([._-](test|spec)$|^test_)/g, '');
    const folders = path.split('/').slice(0,-1).filter(part => !/^(?:src|lib|tests?|spec|__tests__)$/.test(part));
    file.scope = folders.join('/');
    file.reasons = [];
    file.score = 0;
    if (words.some(w => path.includes(w))) { file.reasons.push('path match'); file.score += 6; }
    if (words.some(w => text.includes(w))) { file.reasons.push('text match'); file.score += 4; }
    if (file.score && (exact.test(path) || exact.test(text))) file.score += 3;
    if (file.score) {
      const match = exact.exec(text);
      const positions = match ? [match.index] : words.map(word => text.indexOf(word)).filter(p => p >= 0);
      if (positions.length) file.line = 1 + (text.slice(0, Math.min(...positions)).match(/\n/g)?.length || 0);
    }
    if (focus && file.path.normalize('NFC') === focus) { file.reasons.push('focus'); file.score += 12; }
    if (file.changed && !focus) { file.reasons.push('changed or new'); file.score += 2; }
    if (!file.test && !/\.(?:mdx?|txt|rst)$/.test(path)) {
      if (!sources.has(file.stem)) sources.set(file.stem, { all: new Set(), matches: new Set() });
      const entry = sources.get(file.stem);
      entry.all.add(file.scope);
      if (file.score) entry.matches.add(file.scope);
    }
  }
  const scanTruncated = truncated;
  const seeds = new Set(records.filter(f=>f.score>0).map(f=>f.path));
  const syntax = links && astPython && seeds.size ? syntaxHints(astPython,records,focus,symbol,depth,root) : undefined;
  const linksTruncated = links && !symbol && linkNeighbors(records,seeds,depth,syntax?.edges);
  const recent = history ? historyHints(git,records,seeds) : undefined;
  // The standalone history shortlist can include structural hypotheses.
  // Keep the planner, editor and MCP limited to recurring Git evidence.
  if (recent) delete recent.suggestions;
  const matches = new Map(recent?.matches.map(h=>[h.path,h]));
  truncated ||= linksTruncated || !!recent?.truncated || !!syntax?.stats.truncated;
  for (const file of records) {
    const hit = matches.get(file.path);
    if (hit) {
      const {via,count,score} = hit;
      file.cochange = {via,count,score};
      file.reasons.push(count + ' co-edits with ' + via);
      file.score = Math.max(file.score,0.65 + 0.8*score);
    }
    if (!file.test || symbol) continue;
    const source = sources.get(file.stem);
    if (!source?.matches.size) continue;
    // Keep an unambiguous cross-directory match, but never guess between packages.
    if (source.all.size > 1 && !source.matches.has(file.scope)) continue;
    file.reasons.push('related test');
    file.score = Math.max(file.score, file.linked ? 1.9 : 1);
  }
  const files = [], overBudget = [], seen = new Set();
  let usedBytes = 0, duplicateBytes = 0, omittedForBudget = 0;
  records.sort((a,b) => b.score - a.score || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  for (const { path, text, reasons, score, line, trace, direction, cochange } of records) {
    if (!score) continue;
    const bytes = Buffer.byteLength(text);
    if (seen.has(text)) { duplicateBytes += bytes; continue; }
    const pick = { path, bytes, reasons, ...(line ? {line} : {}),
      ...(trace ? {trace,direction} : {}), ...(cochange ? {cochange} : {}) };
    if (usedBytes + bytes > budgetBytes) {
      truncated = true;
      omittedForBudget++;
      if (overBudget.length < 8) overBudget.push(pick);
      continue;
    }
    seen.add(text);
    usedBytes += bytes;
    files.push(pick);
  }
  const scannedBytes = records.reduce((sum, item) => sum + Buffer.byteLength(item.text), 0);
  return { schemaVersion: 1, files, usedBytes, budgetBytes, duplicateBytes,
    scannedCount: records.length, scannedBytes, selectedCount: files.length, omittedForBudget, overBudget, truncated, scanTruncated, linksTruncated,
    ...(recent ? { history: { ...recent, matches: recent.matches.length } } : {}),
    ...(syntax ? { syntax: syntax.stats } : {}) };
}
