import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { serviceTrace } from '../lib/services.mjs';

function repo(t, files) {
  const root=mkdtempSync(join(tmpdir(),'devcore wrappers '));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  execFileSync('git',['init','-q','--template=',root]);
  for(const [name,code] of Object.entries(files)) writeFileSync(join(root,name),code);
  return root;
}

test('relative ES import aliases, axios clients and one-argument helpers link to the selected root', t=>{
  const project=repo(t,{
    'client.js':[
      'import {request as view, instance} from "./transport";',
      'const api=axios.create({baseURL:"/api/"});',
      'api.post("/orders", data);',
      'view("/status?email=private");',
      'function read(p){ return fetch("/api" + p) }',
      'read("/stock");',
      'instance.patch(`/stock/${id}`, item);',
    ].join('\n'),
    'transport.ts':'export const request = path => fetch(path);\nexport const instance=axios.create({baseURL:"/api"})'
  });
  const api=repo(t,{'routes.js':'app.post("/api/orders",save);app.get("/status",ping);app.get("/api/stock",view);app.patch("/api/stock/:id",patch);'});
  const other=repo(t,{'routes.js':'app.post("/api/orders",alsoSave)'});
  const config={project,focus:'client.js',peers:[api,other]};
  const raw=serviceTrace(config);
  assert.equal(raw.calls[0].status,'ambiguous');
  const data=serviceTrace({...config,targetRoot:1});
  assert.deepEqual(data.calls.map(c=>[c.line,c.method,c.status,c.client.path,c.client.line]),[
    [3,'POST','matched','client.js',2],[4,'GET','matched','transport.ts',1],
    [6,'GET','matched','client.js',5],[7,'PATCH','matched','transport.ts',2]
  ]);
  assert.doesNotMatch(JSON.stringify(data),/private|orders|\/api/);
  const stdout=execFileSync(process.execPath,[fileURLToPath(new URL('../devcore.mjs',import.meta.url)),
    'services','--project',project,'--peer',api,'--peer',other,'--target-root','1','--focus','client.js'],{encoding:'utf8'});
  assert.match(stdout,/Client transport\.ts:1/);
  assert.doesNotMatch(stdout,/Root 2|private|orders/);
});

test('unsupported transports, ambiguous definitions and excluded sources do not become evidence', t=>{
  const project=repo(t,{
    'web.js':[
      'import {a} from "./secret";import {b} from "./omitted";',
      'a("/no");b("/no");',
      'const off=axios.create({baseURL:"https://another.example"}); off.get("/no");',
      'const dynamic=axios.create({baseURL:base});dynamic.get("/no");',
      'const send=p=>fetch(p,{method:"POST"}); send("/no");',
      'function fetchOne(p){return fetch(p)} obj.fetchOne("/no");fetchOne(path);',
      'const load=p=>fetch(p);const load=p=>fetch(p);load("/no");',
      'function maybe(p){return fetch("/prefix" + p + "/fixed")} maybe("/no");'
    ].join('\n'),
    'secret.js':'export const a=p=>fetch(p)',
    'omitted.js':'export const b=p=>fetch(p)'
  });
  assert.deepEqual(serviceTrace({project,focus:'web.js',exclusions:['omitted.js']}).calls,[]);
});

test('simple function bodies retain imported clients while shadowed receivers are ignored',t=>{
  const project=repo(t,{
    'web.ts':[
      'const api=axios.create({baseURL:"/api"});',
      'export function show() { return api.get("/invoices") }',
      'export function other(api) { return api.get("/shadow") }',
      'export function local() { const api=getClient(); return api.get("/wrong") }',
      'export const start=()=>api.get("/invoices")',
      'const sub=(api)=>api.get("/wrong")'
    ].join('\n'),
    'server.ts':'app.get("/api/invoices",read)'
  });
  const result=serviceTrace({project,focus:'web.ts'});
  assert.deepEqual(result.calls.map(c=>[c.line,c.status]),[[2,'matched'],[5,'matched']]);
});
