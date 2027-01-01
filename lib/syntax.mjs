// Optional parser is configured at launch. Never look for Python in a checkout,
// search PATH, or accept an executable path from an MCP client.
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, posix, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail } from './scan.mjs';

export function syntaxHints(python, records, focus, symbol, depth, root) {
  if (!isAbsolute(python) || (process.platform === 'win32' && !/^[a-z]:[\\/]/i.test(python)) || /^[\\/]{2}/.test(python) || !/^python(?:3(?:\.\d+)?)?(?:\.exe)?$/i.test(basename(python))) {
    fail('Provide an absolute path to a trusted local Python executable.');
  }
  if (root) {
    // Check both the configured venv location and the final symlink target.
    const outside = path => {
      const rel = relative(root,path);
      return isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep);
    };
    if (!outside(python) || !outside(realpathSync(python)) || !outside(realpathSync(dirname(python)))) {
      fail('Use a trusted Python outside the scanned checkout.');
    }
  }
  const worker = fileURLToPath(new URL('./syntax.py',import.meta.url));
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([name])=>/^(?:SystemRoot|TEMP|TMP|LANG|LC_ALL)$/i.test(name)));
  const input = JSON.stringify({files: records.map(f=>[posix.extname(f.path).slice(1).toLowerCase(),f.text]),
    focus:records.findIndex(f=>f.path.normalize('NFC')===focus),symbol,depth});
  const proc = spawnSync(python,['-I','-B','-X','utf8',worker],{
    cwd:dirname(worker), input, env, timeout:30000, maxBuffer:8*1024*1024, windowsHide:true });
  if (proc.status !== 0) fail('Syntax analysis failed. Check your trusted Python, parser packages and the 30 s limit.');
  const result = JSON.parse(proc.stdout);
  if (result.missing) fail('Symbol absent, ambiguous, or unsupported. Check its declaration and parser.');
  if (symbol) {
    // Symbol traversal stays at declaration granularity, including calls inside
    // a file. File import edges must not bridge two disconnected functions.
    records.find(f=>f.path.normalize('NFC')===focus).line=result.line;
    for (const [chain,direction,line,hops] of result.routes) {
      const file = records[chain.at(-1)];
      const trace = chain.map(i=>records[i].path);
      const incoming = direction === 'consumers';
      file.reasons.push((incoming ? 'possible call to ' : 'possible caller ') + trace.at(-2));
      Object.assign(file,{trace,direction,line,linked:true,score:(file.test ? 1.8 : 1.4) - 0.045*(hops-1)});
    }
  }
  const edges = result.edges.map(([a,b,line,definition])=>({
    from:records[a].path,to:records[b].path,line,definition,call:true
  }));
  return {stats:result.stats,edges};
}
