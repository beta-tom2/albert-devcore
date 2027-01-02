// DevCore portable reading plan. No providers, project scripts or dependency installs.
import { parseArgs } from 'node:util';
import { historyHints } from './lib/history.mjs';
import { UsageError, fail, trackedNames } from './lib/scan.mjs';
import { makePlan, normalizePath, plan, VERSION } from './lib/plan.mjs';

const help = `DevCore | Local file selection with Node.js 20+
  node devcore.mjs demo
  node devcore.mjs plan --project <git-root> (--task <text> | --changes | --focus <file>) [--budget <bytes>] [--json]
  node devcore.mjs history --project <git-root> --focus <tracked-file> [--explain] [--classic] [--module-tests] [--sparse] [--public-names] [--follow-edits] [--tracked-outputs] [--json]
  node devcore.mjs services --project <git-root> --focus <client-file> [--peer <git-root>] [--target-root <0-4>] [--json]
  node devcore.mjs messages --project <git-root> --focus <publisher-file> [--peer <git-root>] [--json]
  node devcore.mjs impact --project <git-root> (--focus <file>... | --changes) (--lines 2,5-9 | --last-commit | --base <sha>)
       (--report test-file=coverage/name.info | --lcov coverage/named.info | --contexts coverage/pytest.json | --cases coverage/cases.json) [--revision <full-HEAD>] [--capture | --recording <fingerprint>] [--json]
  node devcore.mjs mcp --project <git-root> [--exclude <path>]
  --focus <file>    Inspect one eligible file and its neighbors, even in a clean checkout.
  --depth <1-8>     Trace consumers and dependencies (one hop by default).
  --symbol <name>   Trace possible calls. Use name@line for overloads. Requires --focus and --ast-python.
  --history         Look for repeated Git co-edits in 3,000 commits, up to 12,000 for a single sparse focus.
  --explain         History only. Explain recurring evidence and first-choice changes.
  --classic         History only. Restore the 1.3 order and its optional test lookup.
  --target-root <n> Services only. Match root 0 or a specific peer number.
  --module-tests    History only. Pair an index and a test inside one JS/TS module folder.
  --follow-edits    History only. Let Git compare local blobs to follow similar moves (80%).
  --sparse          History only. Show separate one-off leads if recurring evidence is absent.
  --peer <root>     Services only. Add up to four local checkouts in argument order.
  --ast-python <p>  Optional absolute path to a trusted Python with Tree-sitter.
  --no-links        Skip import and call hints. Keep name-based matching.
  --changes         Select edits, new files and related tests without a task.
  --public-names    History only. Include configuration names in a public checkout.
  --tracked-outputs History only. Admit selected tracked JS/TS names in dist, build
                    and bin. Names can be sensitive. Use on a trusted public repo,
                    separately from --public-names and --follow-edits.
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
  if (result.syntax) console.log('Syntax: ' + result.syntax.parsed + ' parsed, ' + result.syntax.edges + ' possible call links, ' + result.syntax.errors + ' skipped with parse errors.' +
    (result.syntax.powershellNormalized ? ' PowerShell compatibility pass used on ' + result.syntax.powershellNormalized + ' files.' : ''));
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
  if (['impact','services','messages'].includes(command)) {
    const many=()=>({type:'string',multiple:true,default:[]});
    const options={project:{type:'string'},focus:{type:'string'},exclude:many(),json:{type:'boolean'}};
    if (command==='impact') Object.assign(options,{focus:many(),cases:many(),changes:{type:'boolean'},lines:{type:'string'},'last-commit':{type:'boolean'},
      capture:{type:'boolean'},recording:{type:'string'},revision:{type:'string'},base:{type:'string'},contexts:many(),report:many(),lcov:many()});
    else options.peer=many();
    if (command==='services') options['target-root']={type:'string'};
    const {values:v}=parseArgs({args,options});
    if (command==='messages') {
      const {messageTrace}=await import('./lib/messaging.mjs');
      const r=messageTrace({project:v.project,focus:v.focus,peers:v.peer,exclusions:v.exclude});
      if (v.json) return console.log(JSON.stringify(r,null,2));
      console.log('Static message candidates | '+r.roots+' roots, '+r.scannedCount+' files'+(r.truncated?' (partial)':''));
      if (!r.calls.length) console.log('No supported message bindings found.');
      for (const c of r.calls) {
        console.log(c.path+':'+c.line+' '+c.kind+' ('+c.status+')');
        for (const d of c.candidates) console.log('  Root '+d.root+' '+d.path+':'+d.line);
      }
      return;
    }
    if (command==='services') {
      const selected=v['target-root'];
      if (selected!==undefined && !/^[0-4]$/.test(selected)) fail('Choose a numeric target root (0 to 4).');
      const {serviceTrace}=await import('./lib/services.mjs');
      const r=serviceTrace({project:v.project,focus:v.focus,peers:v.peer,exclusions:v.exclude,
        targetRoot:selected===undefined ? undefined : Number(selected)});
      if (v.json) return console.log(JSON.stringify(r,null,2));
      console.log('Static service candidates | '+r.roots+' roots, '+r.scannedCount+' files'+(r.truncated?' (partial)':''));
      if (!r.calls.length) console.log('No supported requests found in the selected file.');
      for (const c of r.calls) {
        console.log(c.path+':'+c.line+' '+c.method+' ('+c.status+')');
        if (c.client) console.log('  Client '+c.client.path+':'+c.client.line);
        for (const d of c.candidates) {
          console.log('  Root '+d.root+' '+d.path+':'+d.line);
          for (const mount of d.mounts||[]) console.log('    Mount '+mount.path+':'+mount.line);
          if (d.handler) console.log('    Handler '+d.handler.path+':'+d.handler.line);
          for (const s of d.stores) {
            const location=s.path ? s.path+':'+s.line : 'line '+s.line;
            if (s.via) console.log('    Data access '+s.via.path+':'+s.via.line);
            console.log('    '+s.kind+' '+s.table+' at '+location+' ['+(s.access||'unknown')+']');
          }
        }
      }
      return;
    }
    const {impact}=await import('./lib/impact.mjs');
    const r=impact(v);
    if (v.capture && !v.json) return console.log(r.fingerprint);
    if (v.json) return console.log(JSON.stringify(r,null,2));
    console.log('Coverage evidence | revision '+r.revision+(r.truncated?' (partial scan)':''));
    for (const file of r.files??[r]) {
      console.log(file.focus+' ('+file.change+')');
      for (const test of file.tests) console.log('  '+test.path+' at lines '+test.lines.join(', '));
      for (const c of file.cases) console.log('  '+c.runner+' '+c.path+' #'+c.id+' at lines '+c.lines.join(', '));
      for (const path of file.hints) console.log('  Indirect hint only | '+path);
      if (file.unattributed.length) console.log('No named evidence for lines '+file.unattributed.join(', '));
      if (!file.lines.length) console.log('No changed HEAD lines to attribute.');
      if (file.deletedLines) console.log('Deleted lines without HEAD coordinates: '+file.deletedLines);
      if (file.ignoredRecords) console.log('Ignored unnamed or ineligible records: '+file.ignoredRecords);
    }
    if (r.deletedFiles || r.unavailableFiles) console.log('Deleted files: '+r.deletedFiles+' | unavailable: '+r.unavailableFiles);
    console.log('Run the full relevant suite. Coverage alone cannot justify skipping tests.');
    return;
  }
  if (command === 'history') {
    const { values: v } = parseArgs({args, options:{
      project:{type:'string'}, focus:{type:'string'}, exclude:{type:'string',multiple:true,default:[]},
      'tracked-outputs':{type:'boolean'}, 'public-names':{type:'boolean'}, 'follow-edits':{type:'boolean'},
      'module-tests':{type:'boolean'}, classic:{type:'boolean'}, explain:{type:'boolean'}, sparse:{type:'boolean'}, json:{type:'boolean'}
    }});
    if (!v.project || !v.focus) fail('Provide a project root and a tracked focus file.');
    if (v['tracked-outputs'] && v['follow-edits']) fail('Choose either --follow-edits or --tracked-outputs.');
    const paths = v.exclude.map(input=>normalizePath(input).toLowerCase());
    const wanted = normalizePath(v.focus);
    const {records,git,truncated,filtered} = trackedNames(v.project,paths,v['public-names'],v['tracked-outputs']);
    const focus = records.find(f=>f.path.normalize('NFC')===wanted);
    if (!focus) fail('Tracked path unavailable or excluded.');
    const data = historyHints(git,records,new Set([focus.path]),undefined,{sparse:v.sparse, followEdits:v['follow-edits'], moduleTests:v['module-tests'],forecast:!v.classic});
    data.truncated ||= truncated;
    if (truncated) data.diagnostics.limits.push('inventory');
    if (v.explain) data.diagnostics.filtered = filtered;
    if (v.json) return console.log(JSON.stringify({schemaVersion:1,...data},null,2));
    console.log('History | ' + data.commits + ' commits, ' + data.matches.length + ' partners' + (data.truncated ? ' (partial)' : ''));
    if (data.unavailable) console.log('History unavailable.');
    if (data.extensionFailed) console.log('Older commits unavailable. Earlier batches retained.');
    if (v.explain) {
      const d = data.diagnostics;
      const explanation = {
        'no-history':'No usable changes in this window.', 'no-seed-edits':'No edits to this file within this limit.',
        solo:'This file only changed on its own.', 'no-partners':'No eligible companions in the observed changes.',
        'no-repeat':'Observed pairs changed together only once.', few:'Fewer than three recurring companions.',
        ready:'At least three recurring companions.', unavailable:'Git history could not be read.'
      };
      console.log('Recurring history (up to 96 paths per change) · '+explanation[d.state]);
      console.log('Focus edits · '+d.seedCommits+' eligible, '+d.soloCommits+' alone, '+d.noPartnerCommits+' without eligible peers, '+d.jointCommits+' with peers');
      console.log('Inventory omitted · '+Object.entries(filtered).map(([k,n])=>n+' '+k).join(', '));
      if (filtered.outputs) console.log('Tracked outputs counted before user exclusions. See --tracked-outputs for public projects.');
      console.log('History · '+data.skippedBroad+' broad changes excluded from recurring pairs, '+d.editedMoves+' edited moves followed');
      if (d.batchEdits) console.log('Large changes involving the focus · '+d.batchEdits+' (201–4096 paths)');
      if (d.firstChoice) {
        const {reason,support,priorSupport,jointEdits,priorEdits,groupEdits,shortEdits,priorShortEdits} = d.firstChoice;
        const {exactPairs,priorPairs,separateEdits,priorSeparateEdits} = d.firstChoice;
        const evidence = reason === 'pair-history' ?
          'companion history, '+d.firstChoice.compact+' of '+d.firstChoice.total+
          ' ordinary focus edits touched up to five paths, '+d.firstChoice.ordinary+
          ' co-edits vs '+d.firstChoice.priorOrdinary+' for the previous lead' :
          reason === 'recent-support' ?
          'recent history and local evidence, '+d.firstChoice.ordinary+' ordinary co-edits vs '+
          d.firstChoice.priorOrdinary+' for the previous lead' :
          reason === 'test-pair' ?
          exactPairs+' exact source/test pair'+(exactPairs===1?'':'s')+' vs '+priorPairs+
          ', '+separateEdits+' separate edit'+(separateEdits===1?'':'s')+' vs '+priorSeparateEdits+' for the previous lead' :
          reason === 'backed-word' ?
          'shared filename word supported by history, '+jointEdits+' joint edit(s) vs '+priorEdits+' for the previous lead' :
          reason === 'short-word' ?
          'shared filename word, '+shortEdits+' joint edit'+(shortEdits===1?'':'s')+' of up to 12 paths vs '+priorShortEdits+' for the previous lead' :
          reason === 'sweep-support' ?
          support+' shared sweeps (97–4096 paths) vs '+priorSupport+' for the previous lead' :
          reason === 'group-support' ?
          groupEdits+' group edit'+(groupEdits===1?'':'s')+' (3–5 files) among '+jointEdits+' joint edits, '+priorEdits+' for the previous lead' :
          reason === 'word-support' ?
          'shared filename word, '+jointEdits+' joint edit'+(jointEdits===1?'':'s')+' vs '+priorEdits+' for the previous lead' :
          reason === 'shared-sweep' ? 'recent shared sweep ('+support+' in history)' :
          (reason === 'file-type' ? 'same extension' : 'matching module name')+' and '+jointEdits+' shared edit(s)';
        console.log('First suggestion · '+evidence);
      }
      for (const {position,ordinary,shortEdits} of [d.shortlistChange,d.pairReplacement].filter(Boolean)) {
        console.log('New suggestion at position '+position+' · '+ordinary+' ordinary co-edits, '+
          shortEdits+' with up to 12 paths');
      }
      if (d.alternative) {
        const {position,ordinary,distinct,priorDistinct}=d.alternative;
        console.log('Alternative at position '+position+' · '+ordinary+' ordinary co-edits, '+
          distinct+' without the other two suggestions vs '+priorDistinct+' for the previous path');
      }
      if (d.activeContext) {
        const {position,independent,linked,local}=d.activeContext;
        console.log('Active context at position '+position+' · '+independent+' small co-edits outside the previous list, '+
          linked+' with a listed file, '+local+' in or alongside this folder');
      }
      if (d.limits.length) console.log('Limits · '+d.limits.join(', '));
    }
    if (data.suggestions.length) console.log('Check first');
    for (const item of data.suggestions) {
      const label = { recurring:item.count+' co-edits', 'test-name':'possible test counterpart by name',
        'package-edit':'tentative, one small group edit in the same package',
        'local-pair':'tentative, one small edit in this folder',
        'context-pair':'one joint edit and '+item.support+' other change'+(item.support===1?'':'s')+' with files in this folder',
        'layout-peer':'tentative, repeated path layout in '+item.support+' shared change'+(item.support===1?'':'s'),
        'batch-local':'tentative, small folder group in '+item.support+' shared change'+(item.support===1?'':'s'),
        'role-pair':'tentative, one small edit and a matching filename',
        'batch-module':'tentative, small package group in '+item.support+' broad change'+(item.support===1?'':'s'),
        'batch-peer':'weak, matching subgroup in '+item.support+' large changes',
        'cross-sweep':'tentative, across scopes, '+item.sweeps+' shared sweep(s) and '+item.support+' separate short edits',
        'sweep-word':'tentative, shared filename word, '+item.support+(item.support===1?' sweep and separate activity':' shared sweeps'),
        'sweep-pair':'tentative, ordinary co-edit and '+item.support+' separate shared sweep(s)',
        'sweep-sibling':'tentative, active sibling in '+item.support+' shared sweep(s)',
        'pair-link':'indirect via '+item.via+', '+item.support+' two-file edit(s) with this peer',
        'sweep-active':'tentative, shared sweep and '+item.support+' separate edits in this scope',
        'word-pair':'tentative, one joint edit and a shared filename word',
        'active-name':'indirect, shared filename word and '+item.support+' separate edits, no direct pair',
        'active-pair':'tentative, one joint edit and '+item.support+' separate edits to this file',
        'active-sibling':'indirect, '+item.support+' separate edits in a small folder',
        'folder-prior':'indirect, '+item.support+' changes with neighbors, no ordinary focus edit',
        'folder-history':'indirect, '+item.support+' edits alongside other files in this folder',
        'active-context':'tentative, '+item.support+' small co-edits away from the focus, '+item.count+' direct co-edit(s)',
        'alternative-pair':'tentative, '+item.count+' co-edit(s) including a short change',
        'broad-pair':'weak evidence including broad changes', 'module-test':'possible test counterpart in this folder',
        'shared-neighbor':'indirect via '+item.via, 'single-pair':'tentative, one joint edit' };
      console.log('  '+item.path+' · '+label[item.kind]);
    }
    if (data.matches.length) console.log('Recurring pairs by historical strength');
    for (const lead of data.leads) {
      if (!data.suggestions.some(s=>s.path===lead.path)) console.log('  Tentative only · '+lead.path+' · one joint edit');
    }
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
