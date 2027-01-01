// DevCore portable reading plan. No providers, project scripts or dependency installs.
import { parseArgs } from 'node:util';
import { UsageError, fail } from './lib/scan.mjs';
import { makePlan, normalizePath, plan, VERSION } from './lib/plan.mjs';

const help = `DevCore | Local file selection with Node.js 20+
  node devcore.mjs demo
  node devcore.mjs plan --project <git-root> (--task <text> | --changes | --focus <file>) [--budget <bytes>] [--json]
  node devcore.mjs mcp --project <git-root> [--exclude <path>]
  --focus <file>    Inspect one eligible file and its neighbors, even in a clean checkout.
  --no-links        Skip relative JS/TS import hints. Keep name-based matching.
  --changes         Select edits, new files and related tests without a task.
  --exclude <path>  Omit a project-relative file or directory. Repeat as needed.
Use a trusted local Git checkout. Default budget 32768 bytes, maximum 16777216.
Plans contain paths only, no source or task text. Review paths before sharing.
Scans up to 4000 files, 512 KiB each, 32 MiB total. Skips hidden and private names.
Changed files are inferred from the index and raw bytes, without running Git filters.`;
function print(result) {
  console.log('DevCore reading plan | ' + result.usedBytes + ' / ' + result.budgetBytes + ' bytes');
  for (const file of result.files) console.log('  ' + file.path + (file.line ? ':' + file.line : '') + ' (' + file.bytes + ' bytes) - ' + file.reasons.join(', '));
  if (!result.files.length) console.log('No matches fit. Try a specific identifier or a larger budget.');
  console.log(`Picked ${result.selectedCount} of ${result.scannedCount} scanned files. Skipped duplicate bytes: ${result.duplicateBytes}`);
  if (result.omittedForBudget) console.log('Candidates over budget: ' + result.omittedForBudget);
  for (const file of result.overBudget) {
    console.log('  Skipped ' + file.path + (file.line ? ':' + file.line : '') + ' (' + file.bytes + ' bytes)');
  }
  if (result.scanTruncated) console.log('Partial scan: file limits or read errors.');
  if (result.linksTruncated) console.log('Partial links: more than 512 requests in a module.');
  if (result.truncated) console.log('Partial plan: check reported limits before relying on the list.');
}

async function main([command, ...args]) {
  if (command === '--version') return console.log(VERSION);
  if (!command || command === '--help') return console.log(help);
  if (command === 'demo' && !args.length) {
    console.log('Example: trace an invoice calculation across four in-memory files.');
    const text = 'export const InvoiceTotal = prices => prices.reduce((a,b) => a+b, 0);';
    return print(plan({ records: [
      { path: 'src/pricing.js', text }, { path: 'z/copy.js', text },
      { path: 'tests/pricing.test.js', text: 'test("sum");' }, { path: 'src/colors.js', text: 'const blue = 1;' }
    ] }, 'InvoiceTotal', 32768));
  }
  if (command !== 'plan' && command !== 'mcp') fail('Unknown command. Run --help.');
  const options = { project: { type:'string' }, exclude: {type:'string', multiple:true, default:[]} };
  if (command === 'plan') Object.assign(options, {
    task: {type:'string'}, changes: {type:'boolean'}, focus: {type:'string'},
    budget: {type:'string', default:'32768'}, 'no-links': {type:'boolean'}, json: {type:'boolean'}
  });
  const { values: v } = parseArgs({args, options});
  if (!v.project) fail('Provide a project root.');
  const exclusions = v.exclude.map(input => normalizePath(input).toLowerCase());
  if (command === 'mcp') {
    const { serve } = await import('./lib/mcp.mjs');
    return serve(v.project, exclusions);
  }
  if (!/^[1-9]\d*$/.test(v.budget)) fail('Budget must be 1 to 16777216 bytes.');
  const result = makePlan(v.project, {
    task: v.task, focus: v.focus, changes: v.changes, budget: Number(v.budget), links: !v['no-links']
  }, exclusions);
  if (v.json) console.log(JSON.stringify(result, null, 2));
  else print(result);
}

try { await main(process.argv.slice(2)); }
catch (error) {
  console.error(error instanceof UsageError ? error.message : 'Check local Git project, access and options. Run --help.');
  process.exitCode = 1;
}
