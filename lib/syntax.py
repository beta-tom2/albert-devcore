"""Local-only syntax worker. Input is filtered text and extensions, output numeric positions."""
import json
import re
import sys
from collections import defaultdict, deque

from tree_sitter_language_pack import get_parser

# The grammar is selected here, never by code or configuration in a checkout.
GROUPS = {
    "python":"py pyi", "javascript":"js jsx cjs mjs", "typescript":"ts cts mts", "tsx":"tsx",
    "java":"java", "kotlin":"kt kts", "go":"go", "rust":"rs", "c":"c h", "cpp":"cc cpp cxx hh hpp hxx",
    "csharp":"cs", "ruby":"rb", "php":"php", "scala":"scala", "swift":"swift", "dart":"dart",
    "lua":"lua", "luau":"luau", "bash":"bash sh", "powershell":"ps1 psm1", "elixir":"ex exs",
    "erlang":"erl", "haskell":"hs", "ocaml":"ml", "julia":"jl", "r":"r", "perl":"pl", "zig":"zig",
    "gdscript":"gd", "solidity":"sol", "fortran":"f90", "objc":"m", "cuda":"cu", "clojure":"clj",
    "fsharp":"fs fsx", "nim":"nim", "d":"d", "matlab":"matlab", "glsl":"glsl", "hlsl":"hlsl",
    "starlark":"bzl"
}
GRAMMARS = {ext:lang for lang, exts in GROUPS.items() for ext in exts.split()}
DECLARATIONS = set("""function_definition function_declaration function_item method_declaration
    method method_definition function_signature function_statement function_clause function
    subroutine_declaration_statement subroutine_statement proc_declaration""".split())
CALLS = set("""call call_expression method_invocation invocation_expression function_call_expression
    function_call command apply application_expression subroutine_call member_call_expression""".split())


def child(node, *kinds):
    if node:
        return next((n for n in node.named_children if n.type in kinds), None)


def name(node):
    # An identifier or a simple qualified selection, never an arbitrary expression.
    for _ in range(6):
        if not node or node.end_byte - node.start_byte > 256:
            return None
        if node.type in {"member_expression", "member_access_expression", "selector_expression",
                         "field_expression", "dot", "attribute", "scoped_identifier", "qualified_identifier",
                         "long_identifier_or_op", "value_path", "navigation_expression", "expression",
                         "function_declarator", "command_name", "sym_lit"} and node.named_child_count:
            node = node.child_by_field_name("declarator") or node.named_children[-1]
        else:
            if node.named_child_count and node.type not in {"function_name", "command_name"}:
                return None
            return node.text.decode("utf-8")


def classify(n, lang):
    """Return kind and a name node. Ambiguous forms are left out."""
    k = n.type
    field = n.child_by_field_name
    if k == "variable_declarator" and field("value") and field("value").type in {"arrow_function","function_expression"}:
        return "def", field("name")
    if k == "function_definition" and lang == "julia":
        return "def", child(child(child(n,"signature"),"call_expression"),"identifier")
    if k == "call_expression" and lang == "julia" and n.parent.type == "signature":
        return None, None
    if k == "let_binding" and child(n, "parameter"):
        return "def", field("pattern")
    if k == "binary_operator" and lang == "r" and field("rhs") and field("rhs").type == "function_definition":
        return "def", field("lhs")
    if k == "Decl" and lang == "zig" and child(n, "FnProto"):
        return "def", child(n, "FnProto").child_by_field_name("function")
    if k == "SuffixExpr" and lang == "zig" and child(n,"FnCallArguments"):
        return "call", field("variable_type_function")
    if k == "function_or_value_defn" and child(n, "function_declaration_left"):
        return "def", child(child(n, "function_declaration_left"), "identifier")
    if k == "list_lit" and lang == "clojure":
        items = n.named_children
        if items and name(items[0]) in ("defn","defn-") and len(items) > 1:
            return "def", items[1]
        return "call", child(n,"sym_lit")
    if k == "selector" and lang == "dart" and child(n, "argument_part"):
        return "call", n.prev_named_sibling
    if k == "call" and lang == "elixir":
        if name(field("target")) in {"def","defp"}:
            sig = child(child(n,"arguments"),"call")
            return "def", sig and sig.child_by_field_name("target")
        return "call", field("target")
    if k in DECLARATIONS:
        return "def", (field("name") or field("declarator")
                       or child(n,"simple_identifier","function_name","identifier"))
    if k in CALLS:
        return "call", (field("function") or field("name") or field("method") or field("expr")
                        or field("subroutine") or field("command_name")
                        or child(n,"simple_identifier","identifier","long_identifier_or_op"))
    return None, None


def analyze(data):
    parsers, definitions, calls = {}, defaultdict(list), []
    stats = dict(parsed=0, errors=0, unsupported=0, truncated=False, ambiguous=0)
    # A vertex identifies a declaration, not just its file. Module-level calls
    # have a separate sentinel owner. Never mix sibling functions on a trace.
    visited = 0
    for i, (ext, source) in enumerate(data["files"]):
        lang = GRAMMARS.get(ext)
        if ext == "m":
            # .m is shared by MATLAB and Objective-C. Never force an ambiguous
            # call such as run() into a language just because parsing succeeds.
            if source.lstrip().startswith(("function ", "%", "classdef ")):
                lang = "matlab"
            elif not re.search(r"(?m)^[ \t]*(?:#(?:import|include)|@(?:interface|implementation)|[\w*][\w *]*\([^;\n]*\)\s*\{)",source):
                lang = None
        if not lang:
            stats["unsupported"] += 1
            continue
        if lang not in parsers:
            parsers[lang] = get_parser(lang)
        tree = parsers[lang].parse(source.encode("utf-8"))
        if tree.root_node.has_error:
            stats["errors"] += 1
            stats["truncated"] = True
            continue
        stats["parsed"] += 1
        stack = [(tree.root_node, (i,-1))]
        capped = False
        while stack:
            n, owner = stack.pop()
            visited += 1
            if visited > 2_000_000 or len(calls) >= 100_000 or len(definitions) >= 100_000:
                stats["truncated"] = capped = True
                break
            kind, target = classify(n,lang)
            token = name(target)
            if token:
                family = "ecma" if lang in ("javascript","typescript","tsx") else lang
                key = (family, token.casefold() if lang in {"powershell","fortran"} else token)
                if kind == "def":
                    owner = (i,n.start_byte)
                    definitions[key].append((owner, target.start_point.row+1))
                elif kind == "call":
                    calls.append((owner,key,target.start_point.row+1))
            stack.extend((c,owner) for c in reversed(n.named_children))
        if capped:
            break

    edges, incoming, outgoing = [], defaultdict(list), defaultdict(list)
    for caller, key, line in calls:
        targets = definitions.get(key,())
        if len(targets) > 1:
            stats["ambiguous"] += 1
        if len(targets) != 1:
            continue
        callee, definition = targets[0]
        if caller == callee:
            continue
        if len(edges) >= 32768:
            stats["truncated"] = True
            break
        incoming[callee].append((caller,line))
        outgoing[caller].append((callee,definition))
        edges.append([caller[0],callee[0],line,definition])
    stats["edges"] = len(edges)
    stats["grammars"] = sorted(parsers)
    result = {"stats":stats, "edges":edges}
    if "symbol" in data:
        focus, symbol = data["focus"], data["symbol"]
        roots = [items[0] for (lang, token), items in definitions.items()
                 if token == (symbol.casefold() if lang in {"powershell","fortran"} else symbol)
                 and len(items) == 1 and items[0][0][0] == focus]
        if len(roots) != 1:
            return {"missing":True}
        root, result["line"] = roots[0]
        routes = {}
        for direction, graph in (("consumers",incoming),("dependencies",outgoing)):
            queue, seen = deque([(root,[focus],0)]), {root}
            while queue:
                current, trace, hops = queue.popleft()
                if hops == data["depth"]:
                    continue
                for target, line in graph[current]:
                    if target in seen:
                        continue
                    seen.add(target)
                    file = target[0]
                    chain = trace if file == trace[-1] else trace+[file]
                    if file != focus and (file not in routes or routes[file][3] > hops+1):
                        routes[file] = [chain,direction,line,hops+1]
                    queue.append((target,chain,hops+1))
        result["routes"] = list(routes.values())
    return result


if __name__ == "__main__":
    json.dump(analyze(json.load(sys.stdin)),sys.stdout,separators=(",",":"))
