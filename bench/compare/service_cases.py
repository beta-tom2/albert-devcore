"""Labeled, synthetic v1.4 HTTP matrix. Sources are text, never imported or executed."""
from dataclasses import dataclass
import hashlib
import json

# Every consumer sends a single request. A provider file registers a single route.
# Use path variables as standalone segments. A real request can also use literal IDs.
# Columns: client, method, request, provider route, persistence, object, handler shape.
EXPRESS = """
fetch GET /catalog/books /catalog/books sql books inline
axios POST /catalog/books /catalog/books prisma book named
fetch GET /catalog/books/34 /catalog/books/:id prisma book imported
axios PATCH /catalog/books/$id /catalog/books/:id sql catalog.books helper
axios DELETE /catalog/books/66 /catalog/books/:id supabase books remote
fetch GET /stock/available?limit=8 /stock/available supabase warehouse_stock named
requests PUT /stock/entries/270 /stock/entries/:sku prisma stock inline
fetch POST /invoices /invoices sql invoices imported
axios GET /invoices/$id/lines /invoices/:id/lines sql invoice_lines remote
fetch DELETE /invoices/42/lines/9 /invoices/:id/lines/:line prisma invoiceLine helper
axios GET /billing/customers /billing/customers supabase customers mounted
fetch POST /billing/customers /billing/customers sql billing.customers mounted
axios PATCH /billing/customers/5 /billing/customers/:id prisma customer nested
fetch GET /billing/reports/daily /billing/reports/daily supabase daily_totals nested
fetch GET /v2/receipts/12 /v2/receipts/:id sql receipts cross
axios POST /v2/receipts /v2/receipts prisma receipt cross
requests GET /dispatch/slots /dispatch/slots sql slots helper
axios POST /dispatch/slots/$id/claim /dispatch/slots/:id/claim prisma allocation named
fetch DELETE /dispatch/slots/$id /dispatch/slots/:id sql slots imported
fetch PUT /deliveries/9/label /deliveries/:id/label supabase labels remote
axios GET /warehouse/5/bins/39 /warehouse/:id/bins/:bin prisma binRecord inline
fetch GET /partners?sort=updated /partners sql partners imported
fetch POST /partners/5/notes /partners/:id/notes supabase notes helper
axios PUT /partners/18/rating /partners/:id/rating sql ratings remote
fetch PATCH /teams/8/members/3 /teams/:id/members/:member prisma membership named
httpx DELETE /teams/5/members/14 /teams/:id/members/:member supabase team_members inline
fetch GET /v3/exports/pending /v3/exports/pending prisma exportFile nested
axios POST /v3/exports/start /v3/exports/start sql export_runs cross
wrapper GET /reports/quarterly /reports/quarterly sql reports imported
wrapper GET /inbox/unseen /inbox/unseen supabase unread named
"""

FASTAPI = """
fetch GET /projects /projects sql projects inline
requests POST /projects /projects supabase projects inline
axios GET /projects/$id /projects/{project} sql projects helper
fetch PATCH /projects/2 /projects/{project} sql projects remote
axios DELETE /projects/39 /projects/{project} supabase projects helper
fetch POST /projects/$id/files /projects/{project}/files sql project_files inline
axios GET /projects/39/files/90 /projects/{project}/files/{file} sql project_files remote
fetch DELETE /projects/39/files/12 /projects/{project}/files/{file} supabase files inline
httpx GET /planning/milestones /planning/milestones sql milestones mounted
axios POST /planning/milestones /planning/milestones supabase milestones mounted
fetch PATCH /v1/plans/revise /v1/plans/revise sql plan_edits nested
fetch GET /v1/plans/open /v1/plans/open sql open_plans nested
axios GET /v1/bugs/$id /v1/bugs/{issue} supabase bugs cross
fetch DELETE /v1/bugs/7 /v1/bugs/{issue} sql bugs cross
requests PUT /documents/12/title /documents/{doc}/title sql documents remote
fetch GET /documents/73/revisions /documents/{doc}/revisions supabase document_versions helper
axios POST /search/history /search/history sql searches inline
fetch GET /search/suggestions?word=fee /search/suggestions supabase terms inline
fetch GET /staff/28/availability /staff/{member}/availability sql staff.remote_hours helper
requests POST /staff/28/appointments /staff/{member}/appointments supabase appointments remote
fetch PATCH /appointments/$id/time /appointments/{visit}/time supabase appointments inline
axios DELETE /appointments/8 /appointments/{visit} sql visits helper
httpx GET /analytics/usage /analytics/usage sql events remote
fetch POST /analytics/events /analytics/events supabase event_stream mounted
axios GET /v2/survey/results /v2/survey/results sql responses nested
fetch POST /v2/survey/votes /v2/survey/votes sql votes cross
axios PUT /floors/5/rooms/2 /floors/{floor}/rooms/{room} sql facility.rooms inline
fetch GET /floors/7/rooms/9 /floors/{floor}/rooms/{room} supabase rooms helper
wrapper GET /jobs/summary /jobs/summary sql job_stats remote
fetch DELETE /jobs/4/archive /jobs/{job}/archive sql archives inline
"""

# The other frameworks have HTTP labels only. No database claim follows from a file match.
OTHER = {
    "next": """
fetch GET /api/chat/channels /api/chat/channels
axios POST /api/chat/messages /api/chat/messages
fetch GET /api/chat/messages/$id /api/chat/messages/[message]
fetch PATCH /api/chat/messages/4/text /api/chat/messages/[message]/text
axios DELETE /api/chat/reactions/3 /api/chat/reactions/[reaction]
fetch PUT /api/preferences/theme /api/preferences/theme
fetch GET /api/profiles?sort=name /api/profiles
requests POST /api/profiles/8/invite /api/profiles/[member]/invite
axios GET /api/charts/2/legend /api/charts/[chart]/legend
fetch POST /api/feedback /api/feedback
""",
    "django": """
axios GET /boards /boards
fetch POST /boards/new /boards/new
fetch GET /boards/23 /boards/<int:board>
axios PATCH /boards/33/title /boards/<int:board>/title
requests DELETE /boards/2/remove /boards/<int:board>/remove
axios GET /cards/39/comments /cards/<int:card>/comments
fetch POST /cards/74/comment /cards/<int:card>/comment
fetch GET /labels?color=blue /labels
axios PUT /labels/9 /labels/<int:label>
fetch GET /mentions/recent /mentions/recent
""",
    "spring": """
fetch GET /finance/accounts /finance/accounts
requests POST /finance/accounts /finance/accounts
fetch GET /finance/accounts/$id /finance/accounts/{id}
axios PUT /finance/accounts/9 /finance/accounts/{id}
axios DELETE /finance/accounts/10 /finance/accounts/{id}
fetch POST /finance/transfers /finance/transfers
fetch GET /finance/transfers/14/status /finance/transfers/{id}/status
axios GET /finance/tax/rates?year=2026 /finance/tax/rates
fetch PATCH /finance/ledgers/8/name /finance/ledgers/{id}/name
axios GET /finance/ledgers/8/balance /finance/ledgers/{id}/balance
""",
    "aspnet": """
axios GET /fleet/cars /fleet/cars
fetch POST /fleet/cars /fleet/cars
httpx GET /fleet/cars/3 /fleet/cars/{id:int}
fetch DELETE /fleet/cars/3 /fleet/cars/{id:int}
axios PATCH /fleet/cars/4/model /fleet/cars/{id:int}/model
fetch GET /fleet/trips /fleet/trips
axios POST /fleet/trips /fleet/trips
fetch GET /fleet/trips/11 /fleet/trips/{id}
axios PUT /fleet/trips/7 /fleet/trips/{id}
fetch DELETE /fleet/drivers/3 /fleet/drivers/{id}
""",
}

# The expected outcome is no registration for each of these consumer paths.
NEGATIVE = """
method GET /dispatch/slots/8/claim
method PUT /catalog/books
method PATCH /stock/available
method DELETE /billing/customers/12
method POST /teams/7/members/3
method GET /projects/1/files
method POST /documents/2/title
method PATCH /v1/bugs/33
method PUT /api/chat/channels
method DELETE /boards/6/title
method PUT /finance/transfers
method GET /fleet/cars/4/model
version GET /v1/receipts/33
version POST /v3/receipts
version GET /v2/exports/pending
version GET /v2/plans/open
version GET /v2/bugs/7
version POST /v1/survey/votes
version GET /v1/finance/accounts
version GET /api/v2/charts/9/legend
prefix GET /customers
prefix GET /reports/daily
prefix POST /receipts
prefix GET /milestones
prefix GET /open
prefix GET /bugs/8
prefix POST /votes
prefix GET /accounts
prefix POST /trips
prefix GET /chat/channels
arity GET /catalog/books/3/chapters
arity GET /invoices/9
arity GET /warehouse/2/bins
arity GET /projects/3/files/2/info
arity GET /documents/revisions
arity GET /staff/availability
arity GET /boards/2/entries
arity GET /api/chat/messages
arity GET /finance/transfers/status
arity GET /fleet/cars/9/insurance
segment POST /dispatch/slots/3/release
segment GET /partners-v2
segment POST /analytics/metrics
segment GET /documents/39/history
segment PUT /api/preferences/color
segment GET /mentions/old
segment GET /finance/tax/brackets
segment GET /fleet/vans/4
comment GET /redacted/preview
comment POST /obsolete/runs
"""


@dataclass(frozen=True)
class Case:
    group: str
    method: str
    request: str
    pattern: str
    client: str
    target: str = ""
    shape: str = ""
    kind: str = ""
    table: str = ""
    access: str = ""
    store_path: str = ""
    store_line: int = 0


FILES = {k: {} for k in ("web", "node", "python", "pages", "compiled")}
CASES = {}


def add(root, path, source):
    if path in FILES[root]:
        raise ValueError(f"duplicate file {root}/{path}")
    FILES[root][path] = source.rstrip() + "\n"


def fields(spec):
    return [s.split() for s in spec.splitlines() if s]


def body(method, kind, table, python=False):
    if kind == "sql":
        verb = {"GET": "SELECT * FROM", "POST": "INSERT INTO", "DELETE": "DELETE FROM"}.get(method, "UPDATE")
        suffix = {"GET": " LIMIT 5", "POST": " (id) VALUES (9)", "DELETE": " WHERE id = 4"}.get(method, " SET n = 3")
        fn = "db.execute" if python else "db.query"
        return f'{fn}("{verb} {table}{suffix}")'
    if kind == "prisma":
        op = {"GET": "findMany", "POST": "create", "DELETE": "delete"}.get(method, "update")
        return f'prisma.{table}.{op}()'
    op = {"GET": 'select("*")', "POST": 'insert({})', "DELETE": 'delete()'}.get(method, "update({})")
    return f'supabase.table("{table}").{op}.execute()' if python else f'supabase.from("{table}").{op}'


def consumer(case_id, client, method, request):
    path = case_id + (".py" if client in ("httpx", "requests") else ".ts")
    if client in ("httpx", "requests"):
        code = f'import {client}\nresponse = {client}.{method.lower()}("{request}")'
    elif client == "wrapper":
        prefix, suffix = request.rsplit("/", 1)
        if prefix == "/reports":
            code = f'import axios from "axios";\nconst api = axios.create({{baseURL:"{prefix}"}});\napi.get("/{suffix}");'
        elif prefix == "/inbox":
            code = f'function load(path) {{return fetch("{prefix}" + path)}}\nload("/{suffix}");'
        else:
            code = f'import {{request}} from "./transport";\nrequest("{request}");'
    else:
        address = ('`' + request.replace('$id', '${id}') + '`' if '$id' in request else f'"{request}"')
        if client == "axios":
            code = f'import axios from "axios";\nexport const send = (id: string) => axios.{method.lower()}({address});'
        else:
            opts = '' if method == 'GET' else ', {method:"' + method + '"}'
            code = f'export const send = (id: string) => fetch({address}{opts});'
    add("web", path, code)
    return path


def mount(pattern, shape):
    bits = pattern.strip('/').split('/')
    n = 2 if shape == 'nested' else 1 if shape in ('mounted', 'cross') else 0
    return ['/' + s for s in bits[:n]], '/' + '/'.join(bits[n:])


def express(folder, shape, method, pattern, query):
    path = f"{folder}/routes.js"
    store = path
    bases, route = mount(pattern, shape)
    intro = 'const express = require("express");\nconst app = express();\n'
    registration = "app"
    suffix = ""
    if shape == "cross":
        add("node", f"{folder}/server.js", intro + 'import { router } from "./routes";\n'
            + f'app.use("{bases[0]}", router);')
        intro = 'import express from "express";\nexport const router = express.Router();\n'
        registration = "router"
    elif bases:
        registration = "router"
        intro += 'const router = express.Router();\n'
        if len(bases) == 1:
            suffix = f'app.use("{bases[0]}", router);'
        else:
            intro += 'const parent = express.Router();\n'
            suffix = f'parent.use("{bases[1]}", router);\napp.use("{bases[0]}", parent);'
    handler = f'async (req, res) => res.json(await {query})'
    if shape in ("named", "helper", "imported", "remote"):
        handler = "respond"
        if shape in ("imported", "remote"):
            intro += 'import { handle as respond } from "./handlers";\n'
            store = f"{folder}/handlers.js"
            pre = 'import { run } from "./queries";\n' if shape == "remote" else ''
            expression = 'run()' if pre else query
            add("node", store, pre + 'export async function handle(req, res) {\n'
                + f'  return res.json(await {expression});\n}}\n'
                + 'export function unrelated() {return prisma.decoy.findMany()}')
            if shape == "remote":
                store = f"{folder}/queries.js"
                add("node", store, f'export function run() {{\n  return {query};\n}}')
        else:
            if shape == "helper":
                intro += f'function loadRows() {{\n  return {query};\n}}\n'
                query = "loadRows()"
            intro += f'async function respond(req, res) {{\n  return res.json(await {query});\n}}\n'
    add("node", path, intro + f'{registration}.{method.lower()}("{route}", {handler});\n' + suffix)
    return path, store


def fastapi(folder, shape, method, pattern, query):
    path = f"{folder}/routes.py"
    store = path
    bases, route = mount(pattern, shape)
    intro = 'from fastapi import FastAPI, APIRouter\napp = FastAPI()\n'
    registration = "app"
    suffix = ""
    if shape == "cross":
        add("python", f"{folder}/server.py", intro + 'from .routes import router as child\n'
            + f'app.include_router(child, prefix="{bases[0]}")')
        intro = 'from fastapi import APIRouter\nrouter = APIRouter()\n'
        registration = "router"
    elif bases:
        registration = "router"
        if len(bases) == 1:
            intro += f'router = APIRouter(prefix="{bases[0]}")\n'
            suffix = 'app.include_router(router)'
        else:
            intro += 'parent = APIRouter()\nrouter = APIRouter()\n'
            suffix = f'parent.include_router(router, prefix="{bases[1]}")\napp.include_router(parent, prefix="{bases[0]}")'
    if shape == "remote":
        intro += 'from .queries import load_rows\n'
        store = f"{folder}/queries.py"
        add("python", store, f'def load_rows():\n    return {query}\n\ndef unrelated():\n    return supabase.table("decoy")')
        query = "load_rows()"
    elif shape == "helper":
        intro += f'def load_rows():\n    return {query}\n\n'
        query = "load_rows()"
    params = ", ".join(e[1:-1] + ": int" for e in pattern.split("/") if e.startswith("{"))
    add("python", path, intro + f'@{registration}.{method.lower()}("{route}")\n'
        + f'async def handle({params}):\n    return {query}\n' + suffix)
    return path, store


def extra(group, folder, method, pattern, i):
    verb = method.title()
    if group == "next":
        root = "pages"
        path = ("src/" if i % 2 else "") + "app" + pattern + "/route.ts"
        code = f'export async function {method}() {{\n  return Response.json([]);\n}}'
    elif group == "django":
        root = "python"
        path = f"{folder}/urls.py"
        view = 'from django.views.decorators.http import require_http_methods\n' + (
            f'@require_http_methods(["{method}"])\ndef handle(request, **kwargs):\n    return HttpResponse("ok")\n')
        if i % 2:
            add(root, f"{folder}/views.py", 'from django.http import HttpResponse\n' + view)
            view = 'from .views import handle\n'
        code = ('from django.http import HttpResponse\nfrom django.urls import path\n' + view
                + f'urlpatterns = [\n    path("{pattern[1:]}", handle),\n]')
    elif group == "spring":
        root = "compiled"
        path = f"spring/Finance{i}Controller.java"
        prefix = '@RequestMapping("/finance")\n' if i % 2 else ''
        route = pattern[len('/finance'):] if prefix else pattern
        code = ('import org.springframework.web.bind.annotation.*;\n@RestController\n'
                + prefix + f'public class Finance{i}Controller {{\n'
                + f'  @{verb}Mapping("{route}")\n  public String handle() {{ return "ok"; }}\n}}')
    else:
        root = "compiled"
        path = f"fleet/Fleet{i}.cs"
        if i < 6:
            code = ('var app = WebApplication.CreateBuilder(args).Build();\n'
                    + f'app.Map{verb}("{pattern}", () => Results.Ok());\napp.Run();')
        else:
            code = ('using Microsoft.AspNetCore.Mvc;\n[ApiController]\n[Route("fleet")]\n'
                    + f'public class Fleet{i}Controller : ControllerBase {{\n'
                    + f'  [Http{verb}("{pattern[len("/fleet/"):]}")]\n'
                    + '  public IActionResult Handle() => Ok();\n}')
    add(root, path, code)
    return root + "/" + path


def compile_fixture():
    add("web", "transport.ts", "export const request = path => fetch(path);")
    for group, spec, root, handler in (("express", EXPRESS, "node", express), ("fastapi", FASTAPI, "python", fastapi)):
        for i, (client, method, url, route, kind, table, shape) in enumerate(fields(spec), 1):
            ident = group + str(i)
            query = body(method, kind, table, group == "fastapi")
            path, store = handler(ident, shape, method, route, query)
            lines = [n for n, line in enumerate(FILES[root][store].splitlines(), 1) if query in line]
            if len(lines) != 1:
                raise ValueError(f"{ident} needs one labeled store")
            CASES[consumer(ident, client, method, url)] = Case(
                group, method, url, route, client, root + "/" + path, shape, kind, table,
                "read" if method == "GET" else "write", store, lines[0])
    for group, spec in OTHER.items():
        for i, (client, method, url, route) in enumerate(fields(spec), 1):
            ident = group + str(i)
            target = extra(group, ident, method, route, i)
            CASES[consumer(ident, client, method, url)] = Case(group, method, url, route, client, target)
    add("node", "retired.js", '// app.get("/redacted/preview", oldHandler);')
    add("python", "retired.py", '# @app.post("/obsolete/runs")')
    for i, (group, method, url) in enumerate(fields(NEGATIVE), 1):
        client = ("axios", "fetch", "requests")[i % 3]
        CASES[consumer("miss" + str(i), client, method, url)] = Case(group, method, url, "", client)
    # Duplicate signatures and dynamic requests are separate controls, not true negatives.
    for i, method in enumerate(("GET", "POST", "PUT", "DELETE"), 1):
        url = f"/status/shared/{i}"
        add("node", f"shared{i}.js", 'const express = require("express");\nconst app = express();\n'
            + f'app.{method.lower()}("{url}", (req, res) => res.sendStatus(200));')
        add("python", f"shared{i}.py", 'from fastapi import FastAPI\napp = FastAPI()\n'
            + f'@app.{method.lower()}("{url}")\ndef handle():\n    return True')
        CASES[consumer("ambiguous" + str(i), "axios", method, url)] = Case("ambiguous", method, url, url, "axios")
    for i, raw in enumerate(('fetch(base + "/catalog/books")', 'axios.get(path)',
                             'fetch(`/staff/${a + b}/availability`)', 'fetch("/projects", {method: verb})'), 1):
        path = f"computed{i}.ts"
        add("web", path, raw)
        CASES[path] = Case("computed", "", "", "", "dynamic")
    targets = [case.target for case in CASES.values() if case.target]
    if len(set(targets)) != 100 or len(CASES) != 158 or sum(bool(c.table) for c in CASES.values()) != 60:
        raise ValueError("Unexpected number of labels")
    keys = [(c.method, c.request) for c in CASES.values() if c.request]
    if len(keys) != len(set(keys)):
        raise ValueError("Repeated HTTP pair")


compile_fixture()
DIGEST = hashlib.sha256(json.dumps([FILES, {p: vars(c) for p, c in CASES.items()}], sort_keys=True).encode()).hexdigest()
