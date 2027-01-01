"""Second independent set. Do not tune a resolver against this set and call it unseen."""
import argparse
import json
from pathlib import Path
import sys
import tempfile

sys.dont_write_bytecode = True
import run as harness  # share the frozen launchers and six-commit fixture builder

# Each probe names one expected importer and one expected non-importer.
# All paths and labels are specified before the first measurement.
PROBES = [
    ("JS relative across folders",
     "web/pricing/math.js", "export const net = cents => cents - 1;",
     "web/checkout/widgets/summary.js", """import {
  net as subtotal
} from "../../pricing/math.js";
export const summary = cents => subtotal(cents);""",
     "web/checkout/widgets/template.js", """const example = 'import {net} from "../../pricing/math.js"';
export default example;"""),
    ("JS workspace export",
     "packages/currency/src/fees.js", "export const charge = i => i + 2;",
     "packages/client/src/pay.js", """import {charge} from '@shop/currency';
export const pay = i => charge(i);""",
     "packages/client/src/rates.js", """import {charge} from '@shop/rates';
export const rates = i => charge(i);"""),
    ("TS paths alias",
     "ui/domain/balance.ts", "export const balance = (n: number) => n * 2;",
     "ui/views/card.ts", """import {balance} from '@domain/balance';
export const card = (n: number) => balance(n);""",
     "ui/views/profile.ts", """import {balance} from '../person/balance';
export const profile = () => balance();"""),
    ("TS relative type import",
     "ui/models/address.ts", "export interface Address { city: string }",
     "ui/views/recipient.ts", """import type {
  Address as Destination
} from '../models/address';
export const city = (d: Destination) => d.city;""",
     "ui/views/help.ts", """/* import type {Address} from '../models/address'; */
export const cityHelp = "Enter city";"""),
    ("Python absolute package member",
     "pricing/discount.py", "def cut():\n    return 3",
     "checkout/due.py", "from pricing import discount as rebate\namount = 10 - rebate.cut()",
     "checkout/postage.py", "from shipping import discount as rebate\npostage = 4 - rebate.cut()"),
    ("Python parent and multiline",
     "store/stock/warehouse.py", "def capacity():\n    return 4",
     "store/orders/place.py", "from ..stock.warehouse import (\n    capacity as get_capacity,\n)\nslots = get_capacity()",
     "store/orders/notes.py", '"""from ..stock.warehouse import capacity"""\nmessage = "check stock"'),
    ("Java static member",
     "jvm/src/main/java/org/shop/pay/Fees.java", """package org.shop.pay;
public class Fees { public static int tax() { return 7; } }""",
     "jvm/src/main/java/org/shop/cart/Total.java", """package org.shop.cart;
import static org.shop.pay.Fees.tax;
public class Total { public int value() { return tax(); } }""",
     "jvm/src/main/java/org/shop/cart/TaxNote.java", """package org.shop.cart;
// import static org.shop.pay.Fees.tax;
public class TaxNote { public String title = "Tax"; }"""),
    ("Java package wildcard",
     "jvm/src/main/java/org/shop/inventory/Stock.java", """package org.shop.inventory;
public class Stock { public int units = 2; }""",
     "jvm/src/main/java/org/shop/cart/Order.java", """package org.shop.cart;
import org.shop.inventory.*;
public class Order { Stock line = new Stock(); }""",
     "jvm/src/main/java/org/shop/cart/StockNote.java", """package org.shop.cart;
public class StockNote { public String name = "Stock"; }"""),
    ("Kotlin aliased class",
     "jvm/src/main/kotlin/shop/discounts/Code.kt", "package shop.discounts\nclass Code(val id: String)",
     "jvm/src/main/kotlin/shop/orders/Promo.kt", """package shop.orders
import shop.discounts.Code as PromoCode
val promo = PromoCode("A")""",
     "jvm/src/main/kotlin/shop/orders/Status.kt", """package shop.orders
import shop.states.Code
val status = Code(5)"""),
    ("Kotlin top-level function",
     "jvm/src/main/kotlin/shop/pricing/Totals.kt", "package shop.pricing\nfun total(n: Int): Int = n * 3",
     "jvm/src/main/kotlin/shop/orders/Bill.kt", """package shop.orders
import shop.pricing.total as quote
val bill = quote(4)""",
     "jvm/src/main/kotlin/shop/orders/Hint.kt", """package shop.orders
// import shop.pricing.total
val helpText = "Order total" """),
    ("Go internal alias block",
     "internal/tariff/cost.go", "package tariff\n\nfunc Cost() int { return 9 }",
     "cmd/invoice/main.go", """package main

import (
    cost "example.org/shop/internal/tariff"
    "fmt"
)

func main() { fmt.Println(cost.Cost()) }""",
     "cmd/shipping/main.go", """package main

import cost "example.org/shop/internal/shipping"

func main() { println(cost.Cost()) }"""),
    ("Go package name differs from folder",
     "sdk/v2/codec/encode.go", "package bits\n\nfunc Encode(n int) int { return n * 2 }",
     "cmd/transmit/main.go", """package main

import "example.org/shop/sdk/v2/codec"

func main() { println(bits.Encode(8)) }""",
     "cmd/example/main.go", """package main

// import "example.org/shop/sdk/v2/codec"
func main() { println("Example payload") }"""),
]

# Keep resolution context available to both tools, including workspace and module declarations.
SUPPORT = {
    "go.mod": "module example.org/shop\n\ngo 1.21",
    "internal/shipping/cost.go": "package shipping\n\nfunc Cost() int { return 2 }",
    "sdk/v2/codec/decode.go": "package bits\n\nfunc Decode(n int) int { return n / 2 }",
    "package.json": '{"name":"example-shop","private":true,"type":"module","workspaces":["packages/*"]}',
    "packages/client/package.json": '{"name":"@shop/client","type":"module","dependencies":{"@shop/currency":"*","@shop/rates":"*"}}',
    "packages/currency/package.json": '{"name":"@shop/currency","version":"1.0.0","type":"module","exports":{".":"./src/fees.js"}}',
    "packages/rates/package.json": '{"name":"@shop/rates","version":"1.0.0","type":"module","exports":{".":"./src/tax.js"}}',
    "packages/rates/src/tax.js": "export const charge = rate => rate + 3;",
    "tsconfig.json": '{"compilerOptions":{"baseUrl":".","paths":{"@domain/*":["ui/domain/*"]}},"include":["ui/**/*.ts"]}',
    "ui/person/balance.ts": "export const balance = () => 99;",
    "shipping/discount.py": "def cut():\n    return 1",
    "jvm/src/main/kotlin/shop/states/Code.kt": "package shop.states\nclass Code(val id: Int)",
    **{f"{p}/__init__.py": f'"""{p} package."""' for p in
       ("pricing", "checkout", "shipping", "store", "store/stock", "store/orders")},
}


def measure(engine):
    with tempfile.TemporaryDirectory(prefix="devcore-holdout-") as tmp:
        repo, env, revision = harness.fixture(Path(tmp))
        version, selected, _ = engine(repo, env)
        hits = {label: use in selected[focus] for label, focus, _, use, *_ in PROBES}
        wrong = [label for label, focus, _, _, _, decoy, _ in PROBES if decoy in selected[focus]]
        return {"fixture": revision, "version": version, "hits": sum(hits.values()),
                "cases": hits, "decoys_returned": wrong}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", choices=["devcore", "repowise", "both"], default="devcore")
    args = parser.parse_args()
    harness.PAIRS = [probe[:5] for probe in PROBES]
    harness.EXTRA = dict(SUPPORT)
    harness.EXTRA.update({decoy: code for *_, decoy, code in PROBES})
    outputs = {fn.__name__: measure(fn) for fn in (harness.devcore, harness.repowise)
               if args.engine in ("both", fn.__name__)}
    if len({result["fixture"] for result in outputs.values()}) != 1:
        raise ValueError("Git fixtures differ")
    print(json.dumps(outputs, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
