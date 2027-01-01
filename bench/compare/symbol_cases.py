"""Generated programs for source-line call resolution. No project input or dependencies.

Each domain has ten cross-file calls and five same-file decoys. Distinct,
observable return markers let a second check compile and run every call.
Five repetitions per pattern stress collisions, not statistical independence.
"""
from dataclasses import dataclass, field

LANGUAGES = ("js", "ts", "tsx", "py", "java", "cs", "kt", "go", "rs")
DOMAINS = ("billing", "shipping", "inventory", "pricing", "returns")
NAMES = ("rate", "total", "cost", "count", "tax", "quote", "price", "credit", "bonus", "limit")


@dataclass
class Fixture:
    files: dict = field(default_factory=dict)
    probes: list = field(default_factory=list)
    driver: dict = field(default_factory=dict)

    def source(self, path, lines):
        if path in self.files:
            raise ValueError(path)
        self.files[path] = "\n".join(lines) + "\n"

    def caller(self, path, lines, target, definitions, calls, end):
        for index, (category, expression) in enumerate(calls):
            lines.append("    " + expression + ("," if index < len(calls)-1 else ""))
            dst = (target, definitions[index]) if index < len(definitions) else (None, None)
            self.probes.append((category, path, len(lines), *dst))
        self.source(path, [*lines, *end])


def ecma(f, ext, domain, start):
    target = domain+"."+ext
    source = []
    for i, method in enumerate(NAMES):
        if i == 7:
            source.append(f"export const {method} = () => {start+i};")
        else:
            prefix = "default " if i == 9 else ""
            source.append(f"export {prefix}function {method}() {{return {start+i};}}")
    f.source(target, source)
    f.source(f"{domain}_api.{ext}", [
        f'export {{price as current}} from "./{domain}.js";',
        f'export {{bonus}} from "./{domain}.js";'])
    lines = [
        f'import ceiling, {{rate, total as sum, count, tax as vat, credit, quote as offer}} from "./{domain}.js";',
        f'import * as source from "./{domain}.js";',
        f'import {{current, bonus as extra}} from "./{domain}_api.js";',
        f'const local = {{cost() {{return {start+12};}}, tax() {{return {start+13};}}}};',
        f'function price() {{return {start+14};}}',
        'export function collect(rate = () => '+str(start+10)+', sum = () => '+str(start+11)+') {',
        '  return [']
    # Preserve the imported alias and its shadow as separate bindings.
    lines[0] = lines[0].replace('rate, total as sum', 'rate as raw, total as subtotal')
    lines.insert(1, f'import {{rate, total as sum}} from "./{domain}.js";')
    if ext == 'tsx':
        lines.insert(3, 'function create(_type: unknown, _props: unknown, value: number) { return value; }')
    calls = [
        ("aliased", "raw()"), ("aliased", "subtotal()"), ("namespace", "source.cost()"),
        ("named", "count()"), ("alias", "vat()"), ("alias", "offer()"),
        ("re-export", "current()"), ("arrow", "credit()"), ("re-export alias", "extra()"),
        ("default", "ceiling()"), ("shadow", "rate()"), ("shadow alias", "sum()"),
        ("local object", "local.cost()"), ("local object", "local.tax()"), ("local function", "price()")]
    if ext == "tsx":
        calls = [(k, "<span>{"+s+"}</span>") for k,s in calls]
    f.caller(f"{domain}_view.{ext}", lines, target, list(range(1,11)), calls, ["];","}"])


def python_case(f, domain, start):
    target = f"{domain}/rates.py"
    f.source(f"{domain}/__init__.py", [])
    f.source(f"{domain}/fees.py", ["unit = 1"])
    f.source(target, [f"def {name}(): return {start+i}" for i,name in enumerate(NAMES)])
    lines = ["from .rates import rate as raw, total as subtotal, count",
             "from .rates import (rate, total as value, quote as offer)",
             f"from {domain}.rates import credit, bonus as extra",
             f"import {domain}.fees as fees, {domain}.rates as book",
             "from . import rates as local_rates",
             f"import {domain}.rates as values",
             "class Local:",
             f"    def cost(self): return {start+12}",
             f"    def tax(self): return {start+13}",
             f"def price(): return {start+14}",
             f"def collect(rate=lambda: {start+10}, value=lambda: {start+11}):",
             "    local = Local()", "    return ["]
    calls = [("relative alias", "raw()"), ("relative alias", "subtotal()"),
             ("multiple imports", "book.cost()"), ("relative", "count()"),
             ("from package", "local_rates.tax()"), ("parenthesized", "offer()"),
             ("namespace", "values.price()"), ("absolute", "credit()"),
             ("absolute alias", "extra()"), ("namespace", "values.limit()"),
             ("shadow", "rate()"), ("shadow alias", "value()"),
             ("local method", "local.cost()"), ("local method", "local.tax()"),
             ("local function", "price()")]
    f.caller(f"{domain}/view.py", lines, target, list(range(1,11)), calls, ["    ]"])


def go_case(f, domain, start):
    target = f"{domain}/rates.go"
    group = domain in ("shipping","pricing")
    name = "fees" if group else domain
    label = "rates" if domain == "returns" else domain
    f.source(target, ["package "+label] + [
        f"func {method.title()}() int {{ return {start+i} }}" for i,method in enumerate(NAMES)])
    ref = f'"shop.test/{domain}"'
    if group:
        imports = ["import (", "    fees "+ref, ")"]
    else:
        name = label
        imports = ["import "+ref]
    type_name = domain+"Local"
    lines = ["package main", *imports, "type "+type_name+" struct{}"] + [
        f"func ({type_name}) {n.title()}() int {{ return {start+10+i} }}" for i,n in enumerate(NAMES[:3])]
    lines += [f"func {domain}View() []int {{", "    local := "+type_name+"{}",
              "    Count := func() int { return "+str(start+13)+" }",
              "    Tax := func() int { return "+str(start+14)+" }", "    return []int{"]
    mode = "grouped alias" if group else "declared package" if name != domain else "package"
    calls = [(mode, name+"."+n.title()+"()") for n in NAMES] + [
        ("local receiver", "local."+n.title()+"()") for n in NAMES[:3]] + [
        ("local function", "Count()"), ("local function", "Tax(),")]
    f.caller(domain+"_view.go", lines, target, list(range(2,12)), calls, ["    }","}"])


def rust_case(f, domain, start):
    target = domain+".rs"
    f.source(target, [f"pub fn {n}() -> i32 {{ {start+i} }}" for i,n in enumerate(NAMES)])
    lines = [f"use crate::{domain} as api;", f"use crate::{domain}::rate as raw;",
             f"use crate::{domain}::{{total, cost as amount, count}};",
             f"fn tax() -> i32 {{ {start+10} }}", f"fn price() -> i32 {{ {start+11} }}",
             f"fn credit() -> i32 {{ {start+12} }}", "pub fn collect() -> [i32; 15] {",
             f"    let bonus = || {start+13};", f"    let limit = || {start+14};", "    ["]
    calls = [("alias","raw()"),("group","total()"),("group alias","amount()"),("group","count()"),
             ("module alias","api::tax()"),("module alias","api::quote()")]
    calls += [("absolute",f"crate::{domain}::{n}()") for n in NAMES[6:]]
    calls += [("local function",n+"()") for n in ["tax","price","credit"]]
    calls += [("closure",n+"()") for n in ["bonus","limit"]]
    f.caller(domain+"_view.rs", lines, target, list(range(1,11)), calls, ["    ]", "}"])


def nominal_case(f, ext, domain, start):
    java = ext == "java"
    title = domain.title()+"View"
    target = domain+"/Rates."+ext
    text_type = "String" if java else "string"
    prefix = ["package "+domain+";"] if java else ["namespace "+domain+" {"]
    # The last operation is inherited. Overloads have distinct source lines.
    prefix += [("class" if java else "public class")+" Catalog {",
               "  public int limit() { return "+str(start+9)+"; }", "}",
               "public class Rates "+("extends" if java else ":")+" Catalog {"]
    signatures = ["rate()", "rate(int n)", "rate("+text_type+" s)", "count()",
                  "tax()", "quote()", "price()", "credit()", "bonus()"]
    methods = ["  public "+("static " if i < 6 else "")+"int "+sig+
               " { return "+str(start+i)+"; }" for i,sig in enumerate(signatures)]
    f.source(target, [*prefix,*methods,"}"] + ([] if java else ["}"]))
    if java:
        imports = [f"import {domain}.Rates;",f"import static {domain}.Rates.quote;"]
        name = "Rates"
    elif domain in ("shipping","pricing"):
        imports = [f"using Book = {domain}.Rates;"]
        name = "Book"
    else:
        imports = [f"using {domain};"]
        name = "Rates"
    lines = [*imports, "class "+title+" {"]
    lines += ["  static int "+n+"() { return "+str(start+10+i)+"; }"
              for i,n in enumerate(NAMES[:5])]
    lines += ["  public static int[] collect("+name+" book) {", "    return new int[] {"]
    calls = [("overload arity",name+".rate()"),("overload int",name+".rate(4)"),
             ("overload string",name+'.rate("x")'),("class",name+".count()"),
             ("qualified",domain+".Rates.tax()"),
             ("static import","quote()") if java else ("class",name+".quote()")]
    calls += [("typed parameter","book."+n+"()") for n in NAMES[6:9]]
    calls += [("inherited","book.limit()")]
    calls += [("local homonym",n+"()") for n in NAMES[:5]]
    f.caller(title+"."+ext,lines,target,list(range(6,15))+[3],calls,["    };","  }","}"])


def kotlin_case(f, domain, start):
    target = domain+"/Rates.kt"
    lines = [f"package {domain}", "open class Catalog {",
             f"    fun limit(): Int = {start+9}", "}", "class Rates : Catalog() {"]
    signatures = ["rate()", "rate(n: Int)", "rate(s: String)", "count()", "tax()"]
    lines += [f"    fun {sig}: Int = {start+i}" for i,sig in enumerate(signatures)]
    lines += ["}"] + [f"fun {n}(): Int = {start+i}" for i,n in enumerate(NAMES[5:9],5)]
    f.source(target,lines)
    lines = [f"import {domain}.Rates",f"import {domain}.quote as offer",
             f"import {domain}.price",f"import {domain}.credit as score"]
    lines += [f"private fun {n}(): Int = {start+10+i}" for i,n in enumerate(NAMES[:5])]
    lines += [f"fun {domain}View(book: Rates): IntArray {{","  return intArrayOf("]
    calls = [("overload arity","book.rate()"), ("overload int","book.rate(4)"),
             ("overload string",'book.rate("x")'), ("typed parameter","book.count()"),
             ("typed parameter","book.tax()"), ("alias","offer()"), ("named","price()"),
             ("alias","score()"), ("qualified",domain+".bonus()"), ("inherited","book.limit()")]
    calls += [("local homonym",n+"()") for n in NAMES[:5]]
    f.caller(domain+"_view.kt", lines, target, [6,7,8,9,10,12,13,14,15,3], calls, ["  )","}"])


def drivers(ext):
    # The runner is excluded from all measured calls. It supplies concrete
    # arguments and emits every result in frozen marker order.
    if ext in ("js", "ts", "tsx"):
        imports = [f'import {{collect as {d}}} from "./{d}_view.js";' for d in DOMAINS]
        lines = [f'for (const n of {d}()) console.log(n);' for d in DOMAINS]
        return {"run.js":"\n".join(imports+lines), "package.json":'{"type":"module"}'}
    if ext == "py":
        return {"run.py":"\n".join(f"from {d}.view import collect\nprint(*collect())" for d in DOMAINS)}
    if ext == "go":
        return {"main.go":'package main\nimport "fmt"\nfunc main(){\n'+"\n".join(
            "for _, n := range "+d+"View() { fmt.Println(n) }" for d in DOMAINS)+"\n}"}
    if ext == "rs":
        return {"main.rs":"\n".join(f"mod {d}; mod {d}_view;" for d in DOMAINS)
                +"\nfn main() {\n"+"\n".join("for n in "+d+'_view::collect() { println!("{}", n); }'
                                                for d in DOMAINS)+"\n}"}
    if ext == "kt":
        return {"Run.kt":"fun main() {\n"+"\n".join(
            f"for (n in {d}View({d}.Rates())) println(n)" for d in DOMAINS)+"\n}"}
    if ext == "java":
        return {"Run.java":"public class Run { public static void main(String[] args) {\n"+"\n".join(
            f"for(int n : {d.title()}View.collect(new {d}.Rates())) System.out.println(n);"
            for d in DOMAINS)+"\n}}"}
    return {"Run.cs":"class Run { static void Main() {\n"+"\n".join(
        f"foreach(int n in {d.title()}View.collect(new {d}.Rates())) System.Console.WriteLine(n);"
        for d in DOMAINS)+"\n}}"}


def build(ext):
    if ext not in LANGUAGES:
        raise ValueError(ext)
    f = Fixture(driver=drivers(ext))
    if ext == "go":
        f.source("go.mod", ["module shop.test", "", "go 1.20"])
    for index, domain in enumerate(DOMAINS):
        start = 101 + 15*index
        if ext in ("js","ts","tsx"):
            ecma(f,ext,domain,start)
        elif ext in ("java","cs"):
            nominal_case(f,ext,domain,start)
        else:
            {"kt":kotlin_case,"go":go_case,"rs":rust_case,"py":python_case}[ext](f,domain,start)
    if len(set((p,l) for _,p,l,_,_ in f.probes)) != 75:
        raise ValueError("Expected 75 distinct invocation sites")
    if len({(p,l) for _,_,_,p,l in f.probes if p}) != 50:
        raise ValueError("Expected 50 distinct cross-file declarations")
    return f
