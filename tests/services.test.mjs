import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { serviceTrace } from '../lib/services.mjs';

function repo(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'devcore local trace '));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  execFileSync('git', ['init','--quiet','--template=',root]);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root,path)), {recursive:true});
    writeFileSync(join(root,path),content);
  }
  return root;
}

test('joins HTTP method and path, isolates callback scope, omits URLs and absolute paths', t => {
  const project = repo(t, { 'orders.ts': [
    '// fetch("/not-a-call")',
    "const hint = 'axios.get(\"/skip\")'",
    'fetch(`/orders/${id}?key=secretvalue`, {headers: {method: "POST"}})',
    'axios.post("/orders", data)',
    'fetch("/orders", { method: "DELETE" })',
    'fetch("/absent")',
  ].join('\n') });
  const api = repo(t, {
    'routes.ts': [
      '/* app.get("/orders/:id", fake) */',
      'app.get("/orders/:id", async (req, res) => {',
      '  const doc = "supabase.from(\\\"decoy\\\")";',
      '  return supabase.from("orders").select("*")',
      '})',
      'app.post("/orders", async (req, res) => prisma.order.create({data:req.body}))',
      'app.get("/other", () => prisma.other.findFirst())',
      'app.delete("/orders", removeOrder)',
      'async function removeOrder(req, res) {',
      '  return db.query("DELETE FROM order_rows WHERE id = $1", [req.id])',
      '}',
    ].join('\n'),
    'private.ts':'app.get("/orders/:id", fake)',
    'ignored.js':'app.get("/orders/:id", fake)'
  });
  const trace = serviceTrace({ project, peers:[api], focus:'orders.ts', exclusions:['ignored.js'] });
  assert.equal(trace.roots, 2);
  assert.equal(trace.truncated, false);
  assert.deepEqual(trace.calls.map(c=>[c.line,c.method,c.status]), [
    [3,'GET','matched'],[4,'POST','matched'],[5,'DELETE','matched'],[6,'GET','unresolved']
  ]);
  assert.deepEqual(trace.calls.flatMap(c=>c.candidates.map(s=>[s.root,s.path,s.line,s.stores])),[
    [1,'routes.ts',2,[{kind:'supabase',table:'orders',line:4}]],
    [1,'routes.ts',6,[{kind:'prisma',table:'order',line:6}]],
    [1,'routes.ts',8,[{kind:'sql',table:'order_rows',line:10}]]
  ]);
  for (const hidden of [project,api,'secretvalue','/orders','DELETE FROM','decoy']) {
    assert.equal(JSON.stringify(trace).includes(hidden),false);
  }
});

test('named ESM imports resolve within the route checkout and include handler and store locations', t => {
  const project=repo(t,{
    'client.js':'fetch("/jobs"); axios.post("/jobs", data)',
    'handlers.ts':'export function list() { prisma.wrong.findMany() }'
  });
  const peer=repo(t,{
    'api/routes.ts':[
      'import { list as show, save } from "../handlers.js";',
      'app.get("/jobs", check, show);',
      'app.post("/jobs", save);'
    ].join('\n'),
    'handlers.ts':[
      'throw new Error("never execute")',
      'export async function list(req: Request, res: Response): Promise<Response> {',
      '  return prisma.job.findMany()',
      '}',
      'export function save() {',
      '  db.query("INSERT INTO jobs (id) VALUES ($1)")',
      '}',
      'function unrelated() { supabase.from("decoy") }'
    ].join('\n')
  });
  const result=serviceTrace({project,peers:[peer],focus:'client.js'});
  const path='handlers.ts';
  assert.deepEqual(result.calls.map(c=>c.candidates),[
    [{root:1,path:'api/routes.ts',line:2,handler:{path,line:2},stores:[{kind:'prisma',table:'job',line:3,path}]}],
    [{root:1,path:'api/routes.ts',line:3,handler:{path,line:5},stores:[{kind:'sql',table:'jobs',line:6,path}]}]
  ]);
  assert.doesNotMatch(JSON.stringify(result),/decoy|wrong|INSERT|never execute|\/jobs/);
  const cmd=fileURLToPath(new URL('../devcore.mjs',import.meta.url));
  const output=execFileSync(process.execPath,[cmd,'services','--project',project,'--peer',peer,
    '--focus','client.js'],{encoding:'utf8'});
  assert.match(output,/    Handler handlers\.ts:5\r?\n    sql jobs at handlers\.ts:6/);
  assert.doesNotMatch(output,/decoy|wrong|INSERT|never execute|\/jobs/);
});

test('unresolved or shadowed imports leave the route visible without handler evidence', t => {
  const fn='export function read() { return prisma.decoy.findMany() }';
  const cases=[
    'import {read} from "./hidden";', 'import {read} from "./credentials";',
    'import {read} from "./.hidden";', 'import {read} from "./otherRoot";',
    'import {read} from "../outside";', 'import {read} from "./ambiguous";',
    'import {read} from "./duplicate";', 'import {read} from "./barrel";',
    'import {read} from "./local";', 'import {read} from "./good"+"Suffix";',
    'import type {read} from "./good";', 'import {read} from "./good"; import {read} from "./otherRoot";',
    'import {read} from "./good"; const read = () => {};',
    'import {read} from "./good"; function mount(read) {'
  ];
  const project=repo(t,{
    'client.js':cases.map((_,i)=>'fetch("/r'+i+'")').join(';'),
    'hidden.js':fn,'credentials.js':fn,'.hidden.js':fn,'good.js':fn,
    'ambiguous.js':fn,'ambiguous.ts':fn,'duplicate.js':fn+'\n'+fn,
    'barrel.js':'export {read} from "./good"','local.js':fn.slice(7),
    ...Object.fromEntries(cases.map((decl,i)=>['r'+i+'.js',decl+' app.get("/r'+i+'", read);'+(decl.endsWith('{')?'}':'')]))
  });
  const peer=repo(t,{'otherRoot.js':fn});
  const result=serviceTrace({project,peers:[peer],focus:'client.js',exclusions:['hidden.js']});
  assert.equal(result.calls.length,cases.length);
  for (const [i,call] of result.calls.entries()) {
    assert.equal(call.status,'matched');
    assert.deepEqual(call.candidates,[{root:0,path:'r'+i+'.js',line:1,stores:[]}],cases[i]);
  }
});

test('a JS handler cut off by the token limit cannot establish a unique export', t => {
  const project=repo(t,{
    'client.js':'fetch("/read")',
    'route.js':'import {read} from "./source"; app.get("/read", read);',
    'source.js':'export function read() { prisma.wrong.findMany() }'+';'.repeat(66000)
  });
  const [call]=serviceTrace({project,focus:'client.js'}).calls;
  assert.equal(call.status,'partial');
  assert.deepEqual(call.candidates,[{root:0,path:'route.js',line:1,stores:[]}]);
});

test('FastAPI handler + SQL, duplicate route ambiguity, and ignored siblings', t => {
  const project = repo(t, {'client.js':'axios.get("/items/17"); fetch("/items/18", {method:"POST"})'});
  const api = repo(t, {'api.py':[
    '# @router.get("/items/{id}")',
    '@router.get("/items/{id}")',
    'async def read_item(id: int):',
    '    """db.execute("select * from decoy")"""',
    '    return db.execute("SELECT id FROM public.items WHERE id=?", [id])',
    'def irrelevant():',
    '    return db.execute("select * from decoy")'
  ].join('\n')});
  const other = repo(t, {'different.js':'app.get("/items/:item", () => {})'});
  const [a,b] = serviceTrace({project,peers:[api,other],focus:'client.js'}).calls;
  assert.equal(a.status,'ambiguous');
  assert.equal(a.candidates.length,2);
  assert.deepEqual(a.candidates[0].stores,[{kind:'sql',table:'public.items',line:5}]);
  assert.equal(b.status,'unresolved');
});

test('unknown HTTP methods, unsafe paths and computed routes create no confident match', t => {
  const project = repo(t, {
    'app.js':[
      'fetch("/items", options)',
      'fetch("/items", {method: verb})',
      'fetch("/items", {...defaults})',
      'fetch("/items" + suffix)',
      'fetch("https://remote.example/items")',
      'fetch("/items")',
      'app.get("/items" + suffix, fn)',
      'app.post("/items", fn)'
    ].join('\n'),
    'credentials.ts':'fetch("/items")'
  });
  const r = serviceTrace({project,focus:'app.js'});
  assert.equal(r.calls.length,1);
  assert.equal(r.calls[0].status,'unresolved');
  assert.throws(()=>serviceTrace({project,focus:'credentials.ts'}),/excluded/);
  assert.throws(()=>serviceTrace({project,focus:'../app.js'}),/relative/);
  assert.throws(()=>serviceTrace({project,focus:'app.js',peers:[project]}),/distinct/);
  assert.throws(()=>serviceTrace({project,focus:'app.js',peers:Array(5).fill(project)}),/four/);
});

test('bounded results mark a truncated scan as partial', t => {
  const project = repo(t, {'a.js':'fetch("/x");\n'.repeat(300),'b.js':'app.get("/x",fn)'});
  const r = serviceTrace({project,focus:'a.js'});
  assert.equal(r.truncated,true);
  assert.equal(r.calls.length,256);
  assert.equal(r.calls[0].status,'partial');
});

test('dynamic path segments require a declared parameter and never guess a literal endpoint', t => {
  const project = repo(t, {
    'client.js':'fetch(`/tasks/${row.id}`); fetch("/tasks/me"); fetch("/tasks/other")',
    'routes.ts':[
      'app.get("/tasks/me", () => prisma.profile.findFirst())',
      'app.get("/tasks/:id", () => prisma.task.findFirst())',
    ].join('\n')
  });
  const result=serviceTrace({project,focus:'client.js'});
  assert.deepEqual(result.calls.map(c=>c.status), ['matched','ambiguous','matched']);
  assert.deepEqual(result.calls[0].candidates[0].stores,[{kind:'prisma',table:'task',line:2}]);
  assert.equal(result.calls[0].candidates[0].root,0);
});

test('scopes Python stores to a decorated handler and refuses dynamic SQL', t => {
  const project = repo(t, {
    'client.py': 'httpx.patch("/lists/7")',
    'api.py': [
      '@app.patch("/lists/{item}")',
      'def update_list(item):',
      '    db.execute(text("UPDATE lists SET modified = CURRENT_TIMESTAMP"))',
      '    db.execute("UPDATE " + name)',
      '    supabase.table("events").insert({})',
      'db.execute("DELETE FROM unrelated")'
    ].join('\n')
  });
  const [call] = serviceTrace({project,focus:'client.py'}).calls;
  assert.equal(call.status,'matched');
  assert.deepEqual(call.candidates[0].stores,[
    {kind:'sql',table:'lists',line:3},{kind:'supabase',table:'events',line:5}
  ]);
});

test('services CLI composes same-file Express and Python mounts without inventing root-level endpoints',t=>{
  const project=repo(t,{'shop.js':[
    'fetch("/v2/items/5");','fetch("/items/5");','fetch("/api/v3/cart");',
    'fetch("/cart");','fetch("/debug");'
  ].join('\n')});
  const peer=repo(t,{'items.js':[
    'const shopRoutes = express.Router();',
    'shopRoutes.get("/items/:id", (req,res) => prisma.item.findMany());',
    'app.use("/v2", shopRoutes);'
  ].join('\n'),'cart.py':[
    'api = APIRouter(prefix="/v3")','@api.get("/cart")',
    'def cart():','    return supabase.table("cart").select("*")',
    'app.include_router(api, prefix="/api")'
  ].join('\n'),'debug.js':'app.use(dynamicPath, router); router.get("/debug", handle)'});
  const cmd=fileURLToPath(new URL('../devcore.mjs',import.meta.url));
  const result=JSON.parse(execFileSync(process.execPath,[cmd,'services','--project',project,'--peer',peer,
    '--focus','shop.js','--json'],{encoding:'utf8'}));
  assert.deepEqual(result.calls.map(c=>c.status),['matched','unresolved','matched','unresolved','unresolved']);
  assert.deepEqual(result.calls[0].candidates[0].stores.map(s=>s.table),['item']);
  assert.deepEqual(result.calls[2].candidates[0].stores.map(s=>s.table),['cart']);
});
