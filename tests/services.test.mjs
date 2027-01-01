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
    [1,'routes.ts',2,[{kind:'supabase',table:'orders',line:4,access:'read'}]],
    [1,'routes.ts',6,[{kind:'prisma',table:'order',line:6,access:'write'}]],
    [1,'routes.ts',8,[{kind:'sql',table:'order_rows',line:10,access:'write'}]]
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
    [{root:1,path:'api/routes.ts',line:2,handler:{path,line:2},stores:[{kind:'prisma',table:'job',line:3,path,access:'read'}]}],
    [{root:1,path:'api/routes.ts',line:3,handler:{path,line:5},stores:[{kind:'sql',table:'jobs',line:6,path,access:'write'}]}]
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
  assert.deepEqual(a.candidates[0].stores,[{kind:'sql',table:'public.items',line:5,access:'read'}]);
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
  assert.deepEqual(result.calls[0].candidates[0].stores,[{kind:'prisma',table:'task',line:2,access:'read'}]);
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
    {kind:'sql',table:'lists',line:3,access:'write'},{kind:'supabase',table:'events',line:5,access:'write'}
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

test('nested and imported Express routers preserve call, mount and implementation locations', t => {
  const project=repo(t,{
    'web.ts':'fetch("/v2/shop/products/7"); fetch("/shop/products/7"); fetch("/products/7")',
    'app.ts':'import {shop as child} from "./api/shop";\napp.use("/v2", child)',
    'api/shop.ts':'import { products } from "./products";\nexport const shop = express.Router();\nshop.use("/shop", products)',
    'api/products.ts':'import {view} from "./handlers";\nexport const products=express.Router();\nproducts.get("/products/:id",view)',
    'api/handlers.ts':'import {lookup as load} from "./repo";\nexport async function view(req, res) {\nreturn load(req.params.id);\n}',
    'api/repo.ts':'export function lookup(id) {\nreturn prisma.product.findUnique({id})\n}'
  });
  const result=serviceTrace({project,focus:'web.ts'});
  assert.deepEqual(result.calls.map(c=>c.status),['matched','unresolved','unresolved']);
  const [route]=result.calls[0].candidates;
  assert.deepEqual(route.mounts,[{path:'app.ts',line:2},{path:'api/shop.ts',line:3}]);
  assert.deepEqual(route.handler,{path:'api/handlers.ts',line:2});
  assert.deepEqual(route.stores,[{kind:'prisma',table:'product',access:'read',line:2,path:'api/repo.ts',
    via:{path:'api/repo.ts',line:1},call:{path:'api/handlers.ts',line:3}}]);
});

test('FastAPI mounts and aliases follow local repositories without admitting shadowed or uncalled code',t=>{
  const project=repo(t,{
    'web.ts':'axios.post("/v2/shop/create"); axios.post("/shop/create"); axios.get("/v2/shop/items")',
    'server.py':'from .handlers import router as child\napp.include_router(child, prefix="/v2")',
    'handlers.py':[
      'from .repo import create_item as save',
      'router = APIRouter(prefix="/shop")',
      '@router.post("/create")',
      'async def add():',
      '    return await save()',
      '@router.get("/items")',
      'def read():',
      '    return fetch_items()',
      'def fetch_items():',
      '    return db.execute("SELECT id FROM inventory")'
    ].join('\n'),
    'repo.py':'async def create_item():\n    return db.execute("INSERT INTO inventory (id) VALUES (?)")\ndef unrelated():\n    return db.execute("DELETE FROM decoy")'
  });
  const result=serviceTrace({project,focus:'web.ts'});
  assert.deepEqual(result.calls.map(c=>c.status),['matched','unresolved','matched']);
  const [route]=result.calls[0].candidates;
  assert.deepEqual(route.stores,[{kind:'sql',table:'inventory',access:'write',line:2,path:'repo.py',
    via:{path:'repo.py',line:1},call:{path:'handlers.py',line:5}}]);
  assert.equal(result.calls[2].candidates[0].stores[0].access,'read');
  assert.equal(result.calls[2].candidates[0].stores[0].via.line,9);
  assert.doesNotMatch(JSON.stringify(result),/decoy|INSERT|DELETE|SELECT/);
});

test('targetRoot disambiguates identical HTTP endpoints without accepting an invalid root',t=>{
  const project=repo(t,{'client.js':'fetch("/info")'});
  const api=repo(t,{'server.ts':'app.get("/info", () => prisma.first.findMany())'});
  const alt=repo(t,{'routes.ts':'app.get("/info", () => prisma.second.findMany())'});
  const args={project,focus:'client.js',peers:[api,alt]};
  assert.equal(serviceTrace(args).calls[0].status,'ambiguous');
  for(const targetRoot of [-1,3,1.5,'1',null]) assert.throws(()=>serviceTrace({...args,targetRoot}),/root/i);
  const c=serviceTrace({...args,targetRoot:2}).calls[0];
  assert.equal(c.status,'matched');
  assert.equal(c.candidates[0].root,2);
  assert.equal(c.candidates[0].stores[0].table,'second');
});

test('dynamic and cyclic router mounts never create a bare or guessed match',t=>{
  const project=repo(t,{
    'client.js':'fetch("/x");fetch("/v1/x");fetch("/v2/x");',
    'routes.ts':'const a=express.Router();const b=express.Router();a.use("/v1",b);b.use("/v2",a);a.get("/x",fn)',
    'app.py':'router=APIRouter()\napp.include_router(router, prefix=dynamic)\n@router.get("/x")\ndef view(): pass'
  });
  const result=serviceTrace({project,focus:'client.js'});
  assert.ok(result.calls.every(c=>!c.candidates.length));
});

test('ESM default router imports remain scoped to an explicit default export and checkout', t=>{
  const project=repo(t,{
    'web.ts':'fetch("/api/orders"); fetch("/orders"); fetch("/api/unknown")',
    'app.ts':'import orders from "./orders"; import missing from "./missing";\napp.use("/api", orders); app.use("/api", missing)',
    'orders.ts':'const router=express.Router(); router.get("/orders", respond); export default router;',
    'missing.ts':'const local=express.Router(); local.get("/unknown",fn);'
  });
  const result=serviceTrace({project,focus:'web.ts'});
  assert.deepEqual(result.calls.map(c=>c.status),['matched','unresolved','unresolved']);
  assert.deepEqual(result.calls[0].candidates[0].mounts,[{path:'app.ts',line:2}]);
});

test('one data hop refuses rebinding, foreign scope, excluded or ambiguous lookup', t=>{
  const project=repo(t,{
    'client.js':['a','b','c','d','e','f'].map(s=>'fetch("/'+s+'")').join(';'),
    'routes.js':[
      'import { blocked } from "./db";',
      'import { find } from "./storage";',
      'function read() { return prisma.decoy.findMany() }',
      'app.get("/a", read => read());',
      'app.get("/b", () => { const read=dynamic; return read() });',
      'app.get("/c", req => req.read());',
      'app.get("/d", () => blocked());',
      'app.get("/e", () => find());',
      'app.get("/f", () => supabase.from("public_table"));'
    ].join('\n'),
    'storage.ts':'export function find() { return prisma.decoy.findMany() }',
    'storage.js':'export function find() { return prisma.decoy.findMany() }',
    'db.js':'export function blocked() { return prisma.decoy.findMany() }'
  });
  const result=serviceTrace({project,focus:'client.js',exclusions:['db.js']});
  assert.equal(result.calls.length,6);
  assert.ok(result.calls.slice(0,5).every(c=>c.candidates[0].stores.length===0));
  assert.equal(result.calls[5].candidates[0].stores[0].access,'unknown');
  assert.doesNotMatch(JSON.stringify(result),/decoy|db\.js|storage/);
});

test('Python relative import reassignments and local shadowing prevent false database hints', t=>{
  const project=repo(t,{
    'client.py':'httpx.get("/a")\nhttpx.get("/b")',
    'app.py':[
      'from .storage import get_row, find',
      'get_row = dynamic',
      '@app.get("/a")',
      'def read():',
      '    return get_row()',
      '@app.get("/b")',
      'def second(find):',
      '    return find()'
    ].join('\n'),
    'storage.py':'def get_row(): return db.execute("SELECT id FROM decoy")\ndef find(): return db.execute("SELECT id FROM decoy")'
  });
  const result=serviceTrace({project,focus:'client.py'});
  assert.equal(result.calls.length,2);
  assert.ok(result.calls.every(c=>c.candidates[0].stores.length===0));
});

test('a trailing slash cannot provide a missing parameter', t=>{
  const project=repo(t,{'client.js':'fetch("/item/"); fetch("/item/7")',
    'routes.js':'app.get("/item/:id",fn)'});
  assert.deepEqual(serviceTrace({project,focus:'client.js'}).calls.map(c=>c.status),['unresolved','matched']);
});

test('unpacked options and dynamic nested mounts do not synthesize root-level endpoints',t=>{
  const project=repo(t,{
    'client.js':'fetch("/v1/hidden");fetch("/hidden");fetch("/other");fetch("/v1/shown")',
    'app.py':[
      'backend = APIRouter(**kwargs)',
      '@backend.get("/other")',
      'def read(): pass'
    ].join('\n'),
    'app.js':[
      'const hidden=Router(), auth=authorize(); const shown=Router()',
      'app.use(prefix, hidden,); app.use("/v1", auth, shown,);',
      'hidden.get("/hidden", fn); shown.get("/shown", fn)'
    ].join('\n')
  });
  assert.deepEqual(serviceTrace({project,focus:'client.js'}).calls.map(c=>c.status),
    ['unresolved','unresolved','unresolved','matched']);
});

test('same-file named handler and repository evidence joins without fabricating a recursive path', t=>{
  const project=repo(t,{
    'web.ts':'fetch("/items")',
    'app.ts':[
      'app.get("/items", handle)',
      'async function handle(req: Request): Promise<Response> {',
      '  return load()',
      '}',
      'function load() {',
      '  unusedSecondHop();',
      '  return prisma.item.findFirstOrThrow()',
      '}',
      'function unusedSecondHop() { prisma.other.deleteMany() }'
    ].join('\n')
  });
  const [route]=serviceTrace({project,focus:'web.ts'}).calls[0].candidates;
  assert.deepEqual(route.handler,{path:'app.ts',line:2});
  assert.deepEqual(route.stores,[{kind:'prisma',table:'item',line:7,path:'app.ts',access:'read',
    via:{path:'app.ts',line:5},call:{path:'app.ts',line:3}}]);
});

test('an oversized router graph is explicitly partial',t=>{
  const project=repo(t,{
    'web.ts':'fetch("/a1/x")',
    'app.ts':'const router=express.Router(); router.get("/x",fn);\n'+
      Array.from({length:18},(_,i)=>'app.use("/a'+i+'",router);').join('\n')
  });
  const result=serviceTrace({project,focus:'web.ts'});
  assert.equal(result.truncated,true);
  assert.equal(result.calls[0].status,'partial');
  assert.equal(result.calls[0].candidates.length,1);
});

test('services CLI uses the chosen service index and prints operation + data provenance',t=>{
  const project=repo(t,{'cart.ts':'axios.delete("/cart/42")'});
  const api=repo(t,{'api.ts':'app.delete("/cart/:id", () => prisma.decoy.delete())'});
  const other=repo(t,{
    'routes.ts':'import { remove } from "./db";\napp.delete("/cart/:id",req => remove(req.params.id))',
    'db.ts':'export function remove(id) {\nreturn db.query("DELETE FROM cart_rows WHERE id = $1", [id])\n}'
  });
  const cli=fileURLToPath(new URL('../devcore.mjs',import.meta.url));
  const run=index=>execFileSync(process.execPath,[cli,'services','--project',project,'--peer',api,
    '--peer',other,'--target-root',index,'--focus','cart.ts'],{encoding:'utf8',stdio:'pipe'});
  assert.match(run('2'),/Root 2 routes\.ts:2\s+Data access db\.ts:1\s+sql cart_rows at db\.ts:2 \[write\]/);
  assert.doesNotMatch(run('2'),/decoy|DELETE FROM|\/cart/);
  assert.throws(()=>run('3'),/root/i);
  assert.throws(()=>run('1a'),/root/i);
});

test('Express retains mount prefix when the router precedes middleware or is in an array',t=>{
  for (const arg of ['r, errorHandler','[r]','[check, [r, errorHandler]]','check(), r, (err,req,res)=>{}']) {
    const project=repo(t,{
      'client.js':'fetch("/orders"); fetch("/api/orders")',
      'app.js':'const r=express.Router(); r.get("/orders", load); app.use("/api", '+arg+')'
    });
    const trace=serviceTrace({project,focus:'client.js'});
    assert.deepEqual(trace.calls.map(c=>c.status),['unresolved','matched'],arg);
  }
});

test('unused nested function declarations do not establish direct or helper store evidence', t=>{
  const project=repo(t,{
    'client.js':'fetch("/js");fetch("/py");fetch("/via")',
    'app.js':[
      'function read(){return prisma.decoy.findMany()}',
      'function show(){function later(){return read()} const f=()=>prisma.decoy.findFirst(); return []}',
      'app.get("/js", show)',
      'app.get("/via", () => lookup())',
      'function lookup(){ function nested(){return prisma.decoy.findMany()} return prisma.item.findMany() }'
    ].join('\n'),
    'app.py':[
      'def read(): return db.execute("SELECT id FROM decoy")',
      '@app.get("/py")',
      'def show():',
      '    def later():',
      '        read()',
      '        return db.execute("SELECT id FROM decoy")',
      '    return db.execute("SELECT id FROM orders")'
    ].join('\n')
  });
  const result=serviceTrace({project,focus:'client.js'});
  assert.deepEqual(result.calls.map(c=>c.candidates[0].stores.map(s=>s.table)),[[],['orders'],['item']]);
});

test('destructuring, callback parameters and comprehensions cannot borrow an outer helper', t=>{
  const project=repo(t,{
    'client.js':['a','b','c','d','e'].map(k=>'fetch("/'+k+'")').join(';'),
    'app.js':[
      'function read() { return db.query("SELECT * FROM wrong") }',
      'app.get("/a", req=>{const {read}=req; return read()});',
      'app.get("/b", req=>req.items.map((read)=>read()));',
      'app.get("/c", req=>{const [read]=req.items; return read()});'
    ].join('\n'),
    'app.py':[
      'def read(): return db.execute("SELECT id FROM wrong")',
      '@app.get("/d")',
      'def show(): return [read() for read in x]',
      '@app.get("/e")',
      'def other(): return list(map(lambda read: read(), x))'
    ].join('\n')
  });
  const result=serviceTrace({project,focus:'client.js'});
  assert.equal(result.calls.length,5);
  assert.ok(result.calls.every(c=>c.candidates[0].stores.length===0));
});
