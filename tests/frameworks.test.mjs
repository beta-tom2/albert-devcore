import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { serviceTrace } from '../lib/services.mjs';

function example(t,calls,files,exclusions=[]) {
  const project=mkdtempSync(join(tmpdir(),'devcore framework '));
  t.after(()=>rmSync(project,{recursive:true,force:true}));
  execFileSync('git',['init','-q','--template=',project]);
  for (const [path,body] of Object.entries({...files,'client.ts':calls.map(c=>'axios.'+c[0]+'("'+c[1]+'")').join('\n')})) {
    const file=join(project,path);
    mkdirSync(dirname(file),{recursive:true});
    writeFileSync(file,body);
  }
  const out=serviceTrace({project,focus:'client.ts',exclusions});
  assert.equal(out.truncated,false);
  assert.equal(out.calls.length,calls.length);
  assert.doesNotMatch(JSON.stringify(out),/sensitivevalue|sensitiveword|notallowed|SELECT/);
  return out.calls;
}

test('Next App Router resolves methods, route groups and single parameters only',t=>{
  const path='src/app/(store)/api/items/[id]/route.ts';
  const calls=example(t,[['get','/api/items/12'],['delete','/api/items/12'],['post','/api/items/1'],
    ['get','/api/items/1/edit'],['get','/unlisted'],['get','/api/more/1'],['get','/internal']],{
    [path]:'// export function POST(){}\nexport async function GET(req: Request) { return prisma.item.findMany() }\nexport function DELETE() {return prisma.item.delete({})}',
    'app/api/more/[...slug]/route.ts':'export function GET() {}',
    'app/_internal/route.ts':'export function GET(){}',
    'app/unlisted/route.ts':'function GET(){}; const example="export function GET(){}"'
  });
  assert.deepEqual(calls.map(c=>c.candidates.map(c=>c.line)),[[2],[3],[],[],[],[],[]]);
  assert.equal(calls[0].candidates[0].path,path);
  assert.equal(calls[0].candidates[0].stores[0].table,'item');
});

test('Spring composes static class and method mappings without leaking prefixes',t=>{
  const calls=example(t,[['put','/v2/receipts/7'],['get','/v2/receipts'],['put','/receipts/7'],['get','/receipts'],
    ['get','/v2/ignored'],['post','/nested'],['get','/v3/receipts']],{
    'Orders.java':`@RestController
@RequestMapping(path = "/v2")
public class Orders {
  @PutMapping("/receipts/{id}")
  public void update() { db.execute("UPDATE receipts SET sensitiveword=1"); }
  @GetMapping(value="/receipts")
  public Object view() { return null; }
  // @GetMapping("/ignored")
}
@RestController @RequestMapping(DYNAMIC)
class Other { @PostMapping("/nested") void other() {} }`,
    'Plain.java':'class Plain { @GetMapping("/receipts") void read() {} }'
  });
  assert.deepEqual(calls.map(c=>c.candidates.map(c=>c.line)),[[4],[6],[],[],[],[],[]]);
  assert.equal(calls[0].candidates[0].stores[0].table,'receipts');
});

test('ASP.NET minimal and controller forms respect constraints, class prefix and literal paths',t=>{
  const calls=example(t,[['get','/api/orders/7'],['get','/api/orders/abc'],['post','/api/orders'],
    ['delete','/remove/3'],['get','/remove/3'],['get','/account'],['get','/api/orders/hidden']],{
    'OrdersController.cs':`[ApiController]
[Route("api/[controller]")]
public class OrdersController : ControllerBase {
  [HttpGet("{id:int}")]
  public Order Read(int id) { return null; }
  [HttpPost]
  public void Save() {}
}`,
    'Program.cs':'app.MapDelete("/remove/{id}", (int id) => Results.Ok());\napp.MapGet(prefix + "/account", GetAccount);',
    'Other.cs':'[ApiController] [Route(BASE)] public class OtherController { [HttpGet("/account")] public void Read() {} }'
  });
  assert.deepEqual(calls.map(c=>c.candidates.map(c=>c.line)),[[4],[],[6],[1],[],[],[]]);
});

test('Django requires explicit method evidence and respects URL converters, slash and filtered imports',t=>{
  const calls=example(t,[['get','/jobs/42/'],['post','/jobs/42/'],['get','/jobs/42'],
    ['get','/jobs/error/'],['delete','/clear'],['get','/untyped'],['get','/admin']],{
    'shop/urls.py':`from .views import read as show
from .notallowed import other
@require_http_methods(["DELETE"])
def clear(request):
    return None

urlpatterns = [
    path("jobs/<int:id>/", show, name="job"),
    path("untyped", untyped),
    path("clear", clear),
    path("admin", other),
]`,
    'shop/views.py':`@require_GET
def read(request, id):
    return db.execute("SELECT sensitiveword FROM jobs")

def untyped(request):
    return None`,
    'shop/notallowed.py':'@require_GET\ndef other(request): return None'
  },['shop/notallowed.py']);
  assert.deepEqual(calls.map(c=>c.candidates.map(c=>c.line)),[[8],[],[],[],[10],[],[]]);
  const route=calls[0].candidates[0];
  assert.deepEqual(route.handler,{path:'shop/views.py',line:2});
  assert.equal(route.stores[0].table,'jobs');
  assert.equal(route.stores[0].path,'shop/views.py');
});

test('Next static arrow exports and single-parameter routes stay scoped to their module',t=>{
  const calls=example(t,[['get','/orders'],['delete','/orders'],['get','/other'],['get','/orders/child']],{
    'app/orders/route.js':'export const GET = async () => {return prisma.order.findMany()};\nexport const DELETE = buildHandler();',
    'app/other/route.ts':'export const GET = (req:Request) => handleRequest(req)',
    'app/orders/child/route.ts':'export default function GET() { return null }'
  });
  assert.deepEqual(calls.map(c=>c.candidates.map(c=>c.line)),[[1],[],[1],[]]);
  assert.equal(calls[0].candidates[0].stores[0].table,'order');
  assert.equal(calls[2].candidates[0].stores.length,0);
});

test('qualified Django views require an explicit sibling module and literal method set',t=>{
  const files={
    'urls.py':'from . import views\nurlpatterns = [path("direct", views.one),path("dynamic",views.two),path("untyped",views.plain)]',
    'views.py':'@api_view(["POST"])\ndef one(req): return None\n@api_view(verbs)\ndef two(req): return None\ndef plain(req): return None'
  };
  const names=[['post','/direct'],['get','/direct'],['get','/dynamic'],['get','/untyped']];
  assert.deepEqual(example(t,names,files).map(c=>c.status),['matched','unresolved','unresolved','unresolved']);
  assert.ok(example(t,names,files,['views.py']).every(c=>c.status==='unresolved'));
});

test('controller paths never fall back to root for dynamic or multiple prefixes',t=>{
  const calls=example(t,[['get','/catalog'],['get','/v1/catalog'],['get','/v2/catalog']],{
    'BadController.java':'@RestController @RequestMapping(PREFIX + "/v1") class BadController { @GetMapping("/catalog") public void read() {} }',
    'AmbiguousController.cs':'[ApiController] [Route("v1")] [Route("v2")] public class AmbiguousController { [HttpGet("catalog")] public void Get() {} }',
    'Example.cs':'// app.MapGet("/v1/catalog", () => null);\napp.MapGet("/v1/catalog"+suffix, read);',
    'private.java':'@RestController class Sample { @GetMapping("/catalog") void read() {} }'
  });
  assert.ok(calls.every(c=>c.status==='unresolved'));
});
