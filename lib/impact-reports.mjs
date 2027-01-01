// Report labels never supply paths to open. Only use objects from the caller's
// admitted inventory. Hash case labels in the reader before building output.
import { createHash } from 'node:crypto';
import { fail } from './scan.mjs';

const malformed = () => fail('Invalid coverage data or conflicting test identity. Run the full suite.');
const json = text => { try { return JSON.parse(text); } catch { malformed(); } };
const lineNumber = n => Number.isInteger(n) && n>0 && n<=999999999;
function identity(runner,test,name) {
  if (!test || !name) return;
  if (name.length>16384) malformed();
  const id=createHash('sha256').update(JSON.stringify([runner,test.path,name])).digest('hex');
  return {runner,id};
}

// A fresh TN is required for every SF. A path-only label attributes the
// block to a test file but cannot establish execution by an individual case.
function trace(text, explicit, lookup, record) {
  let test, label, file, hits, named=false;
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    if (line.length>16384) malformed();
    if (line.startsWith('TN:')) {
      if (file!==undefined || named) malformed();
      named=true;
      const id=line.slice(3), split=id.indexOf('::');
      test=id ? lookup(split<0?id:id.slice(0,split)) : undefined;
      if (explicit && id && test!==explicit) malformed();
      if (split>=0) label=identity('lcov',test,id.slice(split+2));
    } else if (line.startsWith('SF:')) {
      if (file!==undefined || !line.slice(3)) malformed();
      file=lookup(line.slice(3)) ?? null;
      hits=new Set();
    } else if (line.startsWith('DA:')) {
      const m=/^DA:([1-9]\d{0,8}),(\d{1,16})(?:,[^,]*)?$/.exec(line);
      if (!m || file===undefined) malformed();
      if (file && Number(m[2])>0) hits.add(Number(m[1]));
    } else if (line==='end_of_record') {
      if (file===undefined) malformed();
      record(file,explicit??test,hits,label);
      file=test=label=undefined;
      named=false;
    } else if (!/^(?:BRDA|BRF|BRH|FN|FNDA|FNL|FNA|FNF|FNH|LF|LH|VER|MCDC|MCDH|MCDF):/.test(line)) malformed();
  }
  if (file!==undefined || named) malformed();
}

function pythonContexts(text,lookup,targets,record) {
  const data=json(text);
  if (!data?.meta?.show_contexts || !data.files || typeof data.files!=='object' || Array.isArray(data.files)) malformed();
  for (const [path,info] of Object.entries(data.files)) {
    const source=lookup(path);
    if (!targets.has(source)) continue;
    if (!info?.contexts || typeof info.contexts!=='object' || Array.isArray(info.contexts) ||
        !Array.isArray(info.executed_lines) || !info.executed_lines.every(lineNumber)) malformed();
    const ran=new Set(info.executed_lines), groups=new Map();
    for (const [key,entries] of Object.entries(info.contexts)) {
      const n=Number(key);
      if (String(n)!==key || !ran.has(n) || !Array.isArray(entries)) malformed();
      for (const raw of entries) {
        if (typeof raw!=='string' || raw.length>16384) malformed();
        const node=raw.replace(/\|(?:run|setup|teardown)$/,'');
        const split=node.indexOf('::'), test=lookup(split<0?node:node.slice(0,split));
        const label=split<0?undefined:identity('pytest',test,node.slice(split+2));
        const groupKey=label?.id??test;
        if (!groups.has(groupKey)) {
          if (groups.size>=50000) malformed();
          groups.set(groupKey,{test,label,hits:new Set()});
        }
        groups.get(groupKey).hits.add(n);
      }
    }
    for (const {test,label,hits} of groups.values()) record(source,test,hits,label);
  }
}

// Normalized positive line hits from one isolated invocation per case.
// Test-runner summaries without per-case coverage do not fit this format.
function isolated(text,lookup,record,ids) {
  const data=json(text);
  if (data?.version!==1 || !Array.isArray(data.runs) || !data.runs.length) malformed();
  for (const run of data.runs) {
    if (!['go','jest','vitest','pytest','junit','node'].includes(run?.runner) ||
        typeof run.id!=='string' || !run.id.trim() || run.id.length>16384 ||
        typeof run.test!=='string' || !run.test || !Array.isArray(run.files) || !run.files.length) malformed();
    const test=lookup(run.test), label=identity(run.runner,test,run.id);
    if (label) {
      if (ids.has(label.id) || ids.size>=50000) malformed();
      ids.add(label.id);
    }
    const sources=new Set();
    for (const row of run.files) {
      if (typeof row?.path!=='string' || !row.path || !Array.isArray(row.lines) || !row.lines.every(lineNumber)) malformed();
      const file=lookup(row.path);
      if (file && sources.has(file)) malformed();
      sources.add(file);
      record(file,test,new Set(row.lines),label);
    }
  }
}

export function readReport(format,text,explicit,lookup,targets,record,ids) {
  if (format==='contexts') return pythonContexts(text,lookup,targets,record);
  if (format==='cases') return isolated(text,lookup,record,ids);
  trace(text,explicit,lookup,record);
}
