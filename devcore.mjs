// DevCore portable reading plan. No providers, project scripts or dependency installs.
import { parseArgs } from 'node:util';
import { historyHints } from './lib/history.mjs';
import { UsageError, fail, trackedNames } from './lib/scan.mjs';
import { makePlan, normalizePath, plan, VERSION } from './lib/plan.mjs';

const help = `DevCore | Local file selection with Node.js 20+
  node devcore.mjs demo
  node devcore.mjs plan --project <git-root> (--task <text> | --changes | --focus <file>) [--budget <bytes>] [--json]
  node devcore.mjs history --project <git-root> --focus <tracked-file> [--public-names] [--json]
  node devcore.mjs services --project <git-root> --focus <client-file> [--peer <git-root>] [--json]
  node devcore.mjs impact --project <git-root> --focus <file> (--lines 2,5-9 | --last-commit | --base <sha>)
       (--report test-file=coverage/name.info | --lcov coverage/named.info | --contexts coverage/pytest.json) [--revision <full-HEAD>] [--json]
  node devcore.mjs mcp --project <git-root> [--exclude <path>]
  --focus <file>    Inspect one eligible file and its neighbors, even in a clean checkout.
  --depth <1-8>     Trace consumers and dependencies (one hop by default).
  --symbol <name>   Trace possible calls to/from a unique declaration. Requires --focus and --ast-python.
  --history         Look for repeated Git co-edits in 3,000 commits, up to 12,000 for a single sparse focus.
  --sparse          History only. Show separate one-off leads if recurring evidence is absent.
  --peer <root>     Services only. Add up to four local checkouts in argument order.
  --ast-python <p>  Optional absolute path to a trusted Python with Tree-sitter.
  --no-links        Skip import and call hints. Keep name-based matching.
  --changes         Select edits, new files and related tests without a task.
  --public-names    History only. Include configuration names in a public checkout.
  --exclude <path>  Omit a project-relative file or directory. Repeat as needed.
Use a trusted local Git checkout. Default budget 32768 bytes, maximum 16777216.
Plans contain paths and evidence, no source or task text. Review paths before sharing.
Scans up to 4000 files, 512 KiB each, 32 MiB total. Skips hidden and private names.
Changed files are inferred from the index and raw bytes, without running Git filters.`;
function print(result) {
  console.log('DevCore reading plan | ' + result.usedBytes + ' / ' + result.budgetBytes + ' bytes');
  for (const file of result.files) {
    console.log('  ' + file.path + (file.line ? ':' + file.line : '') + ' (' + file.bytes + ' bytes) - ' + file.reasons.join(', '));
    if (file.trace?.length > 2) console.log('    ' + file.trace.join(file.direction === 'consumers' ? ' <- ' : ' -> '));
  }
  if (result.history) console.log('History: ' + result.history.commits + ' commits, ' + result.history.matches + ' partners' + (result.history.truncated ? ' (partial)' : '') + (result.history.unavailable ? ' (unavailable)' : ''));
  if (result.syntax) console.log('Syntax: ' + result.syntax.parsed + ' parsed, ' + result.syntax.edges + ' possible call links, ' + result.syntax.errors + ' skipped with parse errors.');
  if (!result.files.length) console.log('No matches fit. Try a specific identifier or a larger budget.');
  console.log(`Picked ${result.selectedCount} of ${result.scannedCount} scanned files. Skipped duplicate bytes: ${result.duplicateBytes}`);
  if (result.omittedForBudget) console.log('Candidates over budget: ' + result.omittedForBudget);
  for (const file of result.overBudget) {
    console.log('  Skipped ' + file.path + (file.line ? ':' + file.line : '') + ' (' + file.bytes + ' bytes)');
  }
  if (result.scanTruncated) console.log('Partial scan: file limits or read errors.');
  if (result.linksTruncated) console.log('Partial links: a request, line or graph limit was reached.');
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
  if (command === 'impact' || command === 'services') {
    const many=()=>({type:'string',multiple:true,default:[]});
    const options={project:{type:'string'},focus:{type:'string'},exclude:many(),json:{type:'boolean'}};
    if (command==='impact') Object.assign(options,{lines:{type:'string'},'last-commit':{type:'boolean'},
      revision:{type:'string'},base:{type:'string'},contexts:many(),report:many(),lcov:many()});
    else options.peer=many();
    const {values:v}=parseArgs({args,options});
    if (command==='services') {
      const {serviceTrace}=await import('./lib/services.mjs');
      const r=serviceTrace({project:v.project,focus:v.focus,peers:v.peer,exclusions:v.exclude});
      if (v.json) return console.log(JSON.stringify(r,null,2));
      console.log('Static service candidates | '+r.roots+' roots, '+r.scannedCount+' files'+(r.truncated?' (partial)':''));
      if (!r.calls.length) console.log('No supported requests found in the selected file.');
      for (const c of r.calls) {
        console.log(c.path+':'+c.line+' '+c.method+' ('+c.status+')');
        for (const d of c.candidates) {
          console.log('  Root '+d.root+' '+d.path+':'+d.line);
          for (const s of d.stores) console.log('    '+s.kind+' '+s.table+' at line '+s.line);
        }
      }
      return;
    }
    const {impact}=await import('./lib/impact.mjs');
    const r=impact(v);
    if (v.json) return console.log(JSON.stringify(r,null,2));
    console.log('Recorded execution | '+r.focus+' | revision '+r.revision+(r.truncated?' (partial scan)':''));
    for (const test of r.tests) console.log('  '+test.path+' at lines '+test.lines.join(', '));
    if (r.unattributed.length) console.log('No named evidence for lines '+r.unattributed.join(', '));
    if (r.ignoredRecords) console.log('Ignored unnamed or ineligible records: '+r.ignoredRecords);
    return;
  }
  if (command === 'history') {
    const { values: v } = parseArgs({args, options:{
      project:{type:'string'}, focus:{type:'string'}, exclude:{type:'string',multiple:true,default:[]},
      'public-names':{type:'boolean'}, sparse:{type:'boolean'}, json:{type:'boolean'}
    }});
    if (!v.project || !v.focus) fail('Provide a project root and a tracked focus file.');
    const paths = v.exclude.map(input=>normalizePath(input).toLowerCase());
    const wanted = normalizePath(v.focus);
    const {records,git,truncated} = trackedNames(v.project,paths,v['public-names']);
    const focus = records.find(f=>f.path.normalize('NFC')===wanted);
    if (!focus) fail('Tracked path unavailable or excluded.');
    const data = historyHints(git,records,new Set([focus.path]),undefined,{sparse:v.sparse});
    data.truncated ||= truncated;
    if (v.json) return console.log(JSON.stringify({schemaVersion:1,...data},null,2));
    console.log('History | ' + data.commits + ' commits, ' + data.matches.length + ' partners' + (data.truncated ? ' (partial)' : ''));
    if (data.unavailable) console.log('History unavailable.');
    if (data.extensionFailed) console.log('Older commits unavailable. Earlier batches retained.');
    for (const lead of data.leads) console.log('  Tentative only · '+lead.path+' · one joint edit');
    for (const m of data.matches) console.log('  ' + m.path + ' · ' + m.count + ' co-edits · ' + m.score.toFixed(3));
    return;
  }
  if (command !== 'plan' && command !== 'mcp') fail('Unknown command. Run --help.');
  const options = { 'ast-python': {type:'string'}, project: { type:'string' }, exclude: {type:'string', multiple:true, default:[]} };
  if (command === 'plan') Object.assign(options, {
    symbol:{type:'string'}, depth:{type:'string', default:'1'}, history:{type:'boolean'}, task: {type:'string'}, changes: {type:'boolean'}, focus: {type:'string'},
    budget: {type:'string', default:'32768'}, 'no-links': {type:'boolean'}, json: {type:'boolean'}
  });
  const { values: v } = parseArgs({args, options});
  if (!v.project) fail('Provide a project root.');
  if (v['ast-python'] === '') fail('Provide a trusted Python path.');
  const exclusions = v.exclude.map(input => normalizePath(input).toLowerCase());
  if (command === 'mcp') {
    const { serve } = await import('./lib/mcp.mjs');
    return serve(v.project, exclusions, v['ast-python']);
  }
  if (!/^[1-9]\d*$/.test(v.budget)) fail('Budget must be 1 to 16777216 bytes.');
  if (!/^[1-8]$/.test(v.depth)) fail('Graph depth must be 1 to 8.');
  const result = makePlan(v.project, {
    task: v.task, focus: v.focus, symbol: v.symbol, changes: v.changes, depth: Number(v.depth), history: v.history, budget: Number(v.budget), links: !v['no-links']
  }, exclusions, v['ast-python']);
  if (v.json) console.log(JSON.stringify(result, null, 2));
  else print(result);
}

try { await main(process.argv.slice(2)); }
catch (error) {
  console.error(error instanceof UsageError ? error.message : 'Check local Git project, access and options. Run --help.');
  process.exitCode = 1;
}
