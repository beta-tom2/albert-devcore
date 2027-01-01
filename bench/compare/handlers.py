"""Small DevCore-only check of cross-file Express evidence. Run in an isolated checkout."""
import json
from pathlib import Path
import sys
import tempfile

sys.dont_write_bytecode = True
from history import environment
from run import DEVCORE, command

CLIENT = [
    'fetch(`/orders/${id}`)',
    'axios.post("/cart", payload)',
    'axios.get("/deliveries")',
    'axios.get("/no-export")',
    'axios.get("/blocked")',
    'axios.get("/unavailable")',
    'axios.delete("/cart")',
    'axios.get("/v2/orders/7")',
]
FILES = {
    "routes.ts": [
        'import { readOrder as view } from "./orders"',
        'import { createCart } from "./cart"',
        'import { deliveries } from "./dispatch"',
        'import { hidden } from "./internal"',
        'import { ignoreMe } from "./omit"',
        'import { other } from "./missing"',
        'app.get("/orders/:id", middleware, view)',
        'app.post("/cart", createCart)',
        'app.get("/deliveries", deliveries)',
        'app.get("/no-export", hidden)',
        'app.get("/blocked", ignoreMe)',
        'app.get("/unavailable", other)',
    ],
    "orders.ts": [
        'export async function readOrder(req, res) {',
        '  return db.query("SELECT invoice FROM billing.orders WHERE id = $1", [req.id])',
        '}',
        'export function other() {return prisma.decoy.findMany()}',
    ],
    "cart.ts": ['export function createCart() {return prisma.cart.create({})}'],
    "dispatch.ts": ['export function deliveries() {return supabase.from("delivery").select("*")}'],
    "internal.ts": ['function hidden() {return prisma.decoy.findMany()}'],
    "omit.ts": ['export function ignoreMe() {return prisma.decoy.findMany()}'],
}
POSITIVE = [
    ("orders.ts",1,"sql","billing.orders",2),
    ("cart.ts",1,"prisma","cart",1),
    ("dispatch.ts",1,"supabase","delivery",1),
]


def check():
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp)
        env = environment(base / "isolated-home")
        for name, files in [("web",{"client.ts":CLIENT}),("api",FILES)]:
            root = base / name
            command(base, env, "git", "init", "--quiet", "--template=", root)
            for path, lines in files.items():
                (root / path).write_text("\n".join(lines)+"\n", encoding="utf-8")
        raw = command(base, env, "node", DEVCORE, "services", "--project", base/"web",
                      "--peer", base/"api", "--focus", "client.ts", "--exclude", "omit.ts", "--json")
        if any(token in raw for token in ("SELECT", "invoice", "decoy", "omit.ts", "/orders/", base.name)):
            raise ValueError("Unexpected content in trace")
        report = json.loads(raw)
        if report["truncated"] or len(report["calls"]) != len(CLIENT):
            raise ValueError("Incomplete report")
        hits = 0
        for line, call in enumerate(report["calls"],1):
            if call["line"] != line or call["path"] != "client.ts":
                raise ValueError("Wrong client provenance")
            if line >= 7:
                if call["candidates"] or call["status"] != "unresolved":
                    raise ValueError("Wrong method or version accepted")
                continue
            if call["status"] != "matched" or len(call["candidates"]) != 1:
                raise ValueError("Expected one static registration")
            route, = call["candidates"]
            if route["path"] != "routes.ts" or route["root"] != 1 or route["line"] != 6+line:
                raise ValueError("Wrong registration provenance")
            if line >= 4:
                if route.get("handler") or route["stores"]:
                    raise ValueError("Linked an unexported, excluded or missing handler")
                continue
            path, definition, kind, table, at = POSITIVE[line-1]
            if (route.get("handler") == {"path":path, "line":definition}
                    and route["stores"] == [{"path":path, "kind":kind, "table":table, "line":at,
                                             "access":"write" if kind=="prisma" else "read"}]):
                hits += 1
        print(json.dumps({"complete_chains":hits, "expected":len(POSITIVE), "decoys_rejected":5}))
        return hits == len(POSITIVE)


if __name__ == "__main__":
    sys.exit(0 if check() else 1)
