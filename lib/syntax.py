"""Local-only syntax worker. Module hints point to numeric slots in filtered text."""
import json
import re
import sys
import runpy
from pathlib import Path
from collections import defaultdict, deque

from tree_sitter_language_pack import get_parser

# The grammar is selected here, never by code or configuration in a checkout.
GROUPS = {
    "python":"py pyi", "javascript":"js jsx cjs mjs", "typescript":"ts cts mts", "tsx":"tsx",
    "java":"java", "kotlin":"kt kts", "go":"go", "rust":"rs", "c":"c h", "cpp":"cc cpp cxx hh hpp hxx",
    "csharp":"cs", "ruby":"rb", "php":"php", "scala":"scala", "swift":"swift", "dart":"dart",
    "lua":"lua", "luau":"luau", "bash":"bash sh", "powershell":"ps1 psm1 psd1", "elixir":"ex exs",
    "erlang":"erl", "haskell":"hs", "ocaml":"ml", "julia":"jl", "r":"r", "perl":"pl", "zig":"zig",
    "gdscript":"gd", "solidity":"sol", "fortran":"f90", "objc":"m", "cuda":"cu", "clojure":"clj",
    "fsharp":"fs fsx", "nim":"nim", "d":"d", "matlab":"matlab", "glsl":"glsl", "hlsl":"hlsl",
    "starlark":"bzl"
}
GRAMMARS = {ext:lang for lang, exts in GROUPS.items() for ext in exts.split()}
DECLARATIONS = set("""generator_function_declaration function_definition function_declaration function_item method_declaration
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


SCOPED = {"ecma", "python"}


def adapters(data):
    # -I deliberately excludes both sys.path[0] and the checkout. The siblings
    # are part of this installation, never modules chosen by the scanned code.
    root = Path(__file__).resolve().parent
    nominal = runpy.run_path(str(root / "nominal.py"))["Nominal"](data)
    systems = runpy.run_path(str(root / "systems.py"))["Systems"](data)
    powershell = runpy.run_path(str(root / "powershell.py"))["PowerShell"](data)
    return dict(powershell=powershell, java=nominal, csharp=nominal, kotlin=nominal, go=systems, rust=systems)


def bindings(node, family, modules):
    """Yield (local name, file number, remote name). None means unresolved,
    not permission to guess a matching name elsewhere."""
    field = node.child_by_field_name
    if family == "ecma" and node.type == "import_statement":
        source = field("source")
        clause = child(node, "import_clause")
        if not source or not clause:
            return
        dest = modules.get(source.text[1:-1].decode("utf-8"))
        if any(c.type == "type" for c in node.children):
            dest = None
        for item in clause.named_children:
            if item.type == "identifier":
                yield name(item), dest, "default"
            elif item.type == "namespace_import":
                yield name(child(item, "identifier")), dest, "*"
            elif item.type == "named_imports":
                for spec in item.named_children:
                    if spec.type != "import_specifier":
                        continue
                    original = name(spec.child_by_field_name("name"))
                    local = name(spec.child_by_field_name("alias")) or original
                    type_only = any(c.type == "type" for c in spec.children)
                    yield local, None if type_only else dest, original
    if family == "python" and node.type in {"import_from_statement", "import_statement"}:
        module = field("module_name")
        for item in node.children_by_field_name("name"):
            original = item.child_by_field_name("name") or item
            remote = original.text.decode("utf-8")
            alias = name(item.child_by_field_name("alias"))
            if module:
                parent = module.text.decode("utf-8")
                child_spec = parent + ("" if parent.endswith(".") else ".") + remote
                if child_spec in modules:
                    yield alias or remote, modules[child_spec], "*"
                else:
                    yield alias or remote, modules.get(parent), remote
            else:
                yield alias or remote, modules.get(remote), "*"


def common_import(n, modules):
    """Literal const imports only. Unsupported module names still mask fallback."""
    value, lhs = n.child_by_field_name("value"), n.child_by_field_name("name")
    if not value or not lhs or n.parent.children[0].type != "const":
        return
    member = "*"
    if value.type == "member_expression":
        member = name(value.child_by_field_name("property"))
        value = value.child_by_field_name("object")
    if not value or value.type != "call_expression" or not member:
        return
    fn = value.child_by_field_name("function")
    args = value.child_by_field_name("arguments")
    if not fn or fn.type != "identifier" or name(fn) != "require" or not args or args.named_child_count != 1:
        return
    literal = args.named_children[0]
    dest = modules.get(literal.text[1:-1].decode("utf-8")) if literal.type == "string" else None
    if lhs.type == "identifier":
        yield name(lhs), dest, member
    elif lhs.type == "object_pattern" and member == "*":
        for node in lhs.named_children:
            if node.type == "shorthand_property_identifier_pattern":
                yield name(node), dest, name(node)
            elif node.type == "pair_pattern":
                key, val = node.child_by_field_name("key"), node.child_by_field_name("value")
                if key and key.type == "property_identifier" and val and val.type == "identifier":
                    yield name(val), dest, name(key)


def common_exports(n):
    left, right = n.child_by_field_name("left"), n.child_by_field_name("right")
    if not left or not right or left.end_byte-left.start_byte > 256:
        return
    if left.type == "subscript_expression" and right.type == "identifier":
        base, index = left.child_by_field_name("object"), left.child_by_field_name("index")
        if base and base.text in (b"exports", b"module.exports") and index and index.type=="string":
            yield index.text[1:-1].decode("utf-8"), name(right)
    if left.type != "member_expression":
        return
    if left.text == b"module.exports" and right.type == "object":
        for item in right.named_children:
            if item.type == "shorthand_property_identifier":
                yield name(item), name(item)
            elif item.type == "pair":
                key, value = item.child_by_field_name("key"), item.child_by_field_name("value")
                if key and key.type == "property_identifier" and value and value.type == "identifier":
                    yield name(key), name(value)
    elif right.type == "identifier":
        match = re.fullmatch(r"(?:module\.)?exports\.([$\w]+)", left.text.decode("utf-8"))
        if match:
            yield match[1], name(right)


def receiver(node, target, family):
    """Only direct identifiers are supported. A compound receiver must not
    collapse to a free function that happens to have the same final token."""
    if family not in SCOPED:
        return None
    if family == "java":
        base = node.child_by_field_name("object")
    elif target.type in {"attribute", "member_expression", "member_access_expression"}:
        base = target.child_by_field_name("object") or target.child_by_field_name("expression")
        if not base:
            return ""
    else:
        return None
    if not base:
        return None
    if family == "python" and base.type == "attribute" and base.end_byte-base.start_byte <= 512:
        text = base.text.decode("utf-8")
        return text if re.fullmatch(r"\w+(?:\.\w+)+", text) else ""
    return (name(base) or "") if base.type in {"identifier", "this"} else ""


def names_in_pattern(node, depth=0):
    if not node or depth>16:
        return
    if node.type in {"identifier","shorthand_property_identifier_pattern"}:
        yield name(node)
    elif node.type in {"object_pattern","array_pattern","tuple_pattern","list_pattern","rest_pattern"}:
        for part in node.named_children:
            yield from names_in_pattern(part,depth+1)
    else:
        child_node = (node.child_by_field_name("pattern") or node.child_by_field_name("name")
                      or node.child_by_field_name("left"))
        if node.type == "pair_pattern":
            child_node = node.child_by_field_name("value")
        if node.type in {"typed_parameter","list_splat_pattern","dictionary_splat_pattern"}:
            child_node = child(node,"identifier")
        yield from names_in_pattern(child_node,depth+1)


def parameters(node):
    if node.type == "variable_declarator":
        node = node.child_by_field_name("value")
    args = node.child_by_field_name("parameters")
    items = args.named_children if args else [node.child_by_field_name("parameter")]
    for arg in items:
        yield from names_in_pattern(arg)


class Scope:
    """Small indexes keep resolution bounded for common names such as run()."""

    def __init__(self):
        self.parents = {}
        self.local = defaultdict(list)
        self.public = defaultdict(list)
        self.methods = defaultdict(list)
        self.aliases = {}
        self.exports = {}
        self.forward = {}
        self.stars = defaultdict(list)
        self.partial = False
        self.lookups = 0
        self.shadowed = set()

    def define(self, parent, key, item, cls, node):
        owner, _ = item
        self.parents[owner] = parent
        if cls and parent[1] == -1:
            self.methods[cls, key].append(item)
        else:
            self.local[parent, key].append(item)
            if parent[1] == -1:
                self.public[key].append(item)
                if key[0] == "ecma":
                    decl = node.parent
                    if node.type == "variable_declarator":
                        decl = decl.parent
                    if decl and decl.type == "export_statement":
                        token = "default" if any(c.type == "default" for c in decl.children) else key[1]
                        self.exports[owner[0], token] = key
        for param in parameters(node):
            self.shadowed.add((owner, param))

    def export(self, i, node, modules):
        source = node.child_by_field_name("source")
        dest = modules.get(source.text[1:-1].decode("utf-8")) if source else i
        clause = child(node,"export_clause")
        if any(c.type=="type" for c in node.children):
            return
        if clause:
            for spec in clause.named_children:
                if spec.type != "export_specifier" or any(c.type=="type" for c in spec.children):
                    continue
                remote = name(spec.child_by_field_name("name"))
                local = name(spec.child_by_field_name("alias")) or remote
                if local and remote:
                    index = i, local
                    self.forward[index] = (dest,remote) if index not in self.forward else None
        elif source and any(c.type=="*" for c in node.children):
            self.stars[i].append(dest)
        elif node.child_by_field_name("value") and node.child_by_field_name("value").type=="identifier":
            self.forward[i,"default"] = i,name(node.child_by_field_name("value"))

    def imported(self, family, i, token, seen=frozenset()):
        # Resolve export lists without linking callers to a barrel as a
        # declaration. A cycle or unknown star branch never justifies a guess.
        self.lookups += 1
        if len(seen)>=24 or self.lookups>250_000:
            self.partial = True
            return None
        idx = i,token
        if i is None or idx in seen:
            return None
        seen = seen | {idx}
        if family=="ecma" and idx in self.forward:
            edge = self.forward[idx]
            if not edge:
                return None
            if edge[0]!=i:
                return self.imported(family,*edge,seen)
            token=edge[1]
        elif family=="ecma" and idx not in self.exports:
            if token=="default":
                return ()
            found = set()
            for other in self.stars.get(i,()):
                targets = self.imported(family,other,token,seen)
                if targets is None:
                    return None
                found.update(targets)
                if len(found)>1:
                    break
            return tuple(found)
        elif family=="ecma":
            exported = self.exports[idx]
            if not exported:
                return None
            token = exported[1]
        owner = i,-1
        if (owner,token) in self.shadowed:
            return ()
        if (owner,token) in self.aliases:
            target, original = self.aliases[owner,token]
            if original=="*":
                return ()
            return self.imported(family,target,original,seen)
        return self.local.get((owner,(family,token)),())

    def resolve(self, owner, key, base, cls):
        family, token = key
        lookup = token if base is None else base
        if base in {"this", "self", "cls"} and cls:
            return self.methods.get((cls, key), ()), "qualified"
        for _ in range(32):
            if ((owner,lookup) in self.shadowed or
                    (family=="python" and "." in lookup and
                     ((owner,lookup.split(".")[0]) in self.shadowed or
                      (owner,lookup.split(".")[0]) in self.aliases))):
                return (), "shadowed"
            if (owner, lookup) in self.aliases:
                file, remote = self.aliases[owner, lookup]
                if file is None or (base is not None) != (remote == "*"):
                    return (), "unresolved"
                member = token if base is not None else remote
                return self.imported(family,file,member) or (), "imported"
            if base is None:
                local = self.local.get((owner, key))
                if local:
                    return local, "local"
            if owner[1] == -1:
                break
            owner = self.parents[owner]
        else:
            return (), "unresolved"
        if base is not None:
            return self.methods.get((base, key), ()), "qualified"
        return self.public.get(key, ()), "fallback"


def analyze(data):
    parsers, definitions, calls = {}, defaultdict(list), []
    stats = dict(parsed=0, errors=0, powershellNormalized=0, unsupported=0, truncated=data.get("partial", False), ambiguous=0,
                 imported=0, local=0, qualified=0, fallback=0, shadowed=0, unresolved=0)
    scope = Scope()
    resolvers = adapters(data)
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
        raw = source.encode("utf-8")
        tree = (resolvers[lang].parse(parsers[lang],raw,stats) if lang == "powershell"
                else parsers[lang].parse(raw))
        if tree.root_node.has_error:
            stats["errors"] += 1
            stats["truncated"] = True
            continue
        stats["parsed"] += 1
        family = "ecma" if lang in ("javascript","typescript","tsx") else lang
        modules = data["modules"][i]
        resolver = resolvers.get(family)
        stack = [(tree.root_node, (i,-1), None, (i,-1))]
        capped = False
        while stack:
            n, owner, cls, lexical = stack.pop()
            visited += 1
            if (visited > 2_000_000 or len(calls) >= 100_000 or len(definitions) >= 100_000
                    or len(scope.forward) + len(scope.exports) >= 100_000
                    or len(scope.parents) >= 100_000 or len(scope.aliases) + len(scope.shadowed) >= 100_000):
                stats["truncated"] = capped = True
                break
            kind, target = classify(n,lang)
            token = name(target)
            line = target.start_point.row+1 if target else None
            if resolver:
                override = resolver.visit(i,lang,n,owner,kind,token)
                if override:
                    kind,token,line = override
            if family in SCOPED:
                if family=="ecma" and n.type=="export_statement":
                    scope.export(i,n,modules)
                if ((family=="ecma" and n.type in {"statement_block","catch_clause","for_statement","for_in_statement",
                                                    "arrow_function","function_expression"}) or
                        (family=="python" and n.type in {"lambda","list_comprehension","set_comprehension",
                                                       "dictionary_comprehension","generator_expression"})):
                    parent, lexical = lexical,(i,-2-n.start_byte)
                    scope.parents[lexical]=parent
                    for param in parameters(n):
                        scope.shadowed.add((lexical,param))
                if family=="ecma" and n.type=="function_expression":
                    ident=name(n.child_by_field_name("name"))
                    if ident:
                        scope.shadowed.add((lexical,ident))
                if ((family=="ecma" and n.type=="for_in_statement") or
                        (family=="python" and n.type in {"for_statement","for_in_clause"})):
                    for ident in names_in_pattern(n.child_by_field_name("left")):
                        scope.shadowed.add((lexical,ident))
                if n.type in {"class_declaration", "class_definition", "struct_declaration"}:
                    cls = name(n.child_by_field_name("name"))
                if family == "ecma" and n.type == "assignment_expression" and owner[1] == -1:
                    left,right=n.child_by_field_name("left"),n.child_by_field_name("right")
                    if (left and left.end_byte-left.start_byte<32 and left.text==b"module.exports"
                            and right and right.type=="call_expression" and right.end_byte-right.start_byte<1024):
                        req=re.fullmatch(rb"""require\(\s*(['"])([^'"]+)\1\s*\)""",right.text)
                        if req:
                            scope.stars[i].append(modules.get(req[2].decode("utf-8")))
                    for exported, actual in common_exports(n):
                        if len(scope.exports) >= 100_000:
                            stats["truncated"] = True
                            break
                        if exported and actual:
                            index = i, exported
                            scope.exports[index] = (family, actual) if index not in scope.exports else None
                if family == "ecma" and n.type == "variable_declarator":
                    for local, dest, remote in common_import(n, modules):
                        if len(scope.aliases) >= 100_000:
                            stats["truncated"] = True
                            break
                        if local:
                            if (lexical, local) in scope.aliases:
                                scope.shadowed.add((lexical, local))
                            scope.aliases[lexical, local] = dest, remote
                if n.type in {"import_from_statement", "import_statement"}:
                    for local, dest, remote in bindings(n, family, modules):
                        if local:
                            if (lexical, local) in scope.aliases:
                                scope.shadowed.add((lexical, local))
                            scope.aliases[lexical, local] = dest, remote
                if n.type in {"assignment", "assignment_expression", "variable_declarator"} and not kind:
                    lhs = n.child_by_field_name("left") or n.child_by_field_name("name")
                    for binding in names_in_pattern(lhs):
                        if n.type != "variable_declarator" or (lexical,binding) not in scope.aliases:
                            scope.shadowed.add((lexical,binding))
            if token:
                key = (family, token.casefold() if lang in {"powershell","fortran"} else token)
                if kind == "def":
                    parent, owner = lexical, (i,n.start_byte)
                    lexical = owner
                    item = owner, line
                    definitions[key].append(item)
                    if family in SCOPED:
                        scope.define(parent, key, item, cls, n)
                elif kind == "call":
                    calls.append((owner,key,line,receiver(n,target,family),cls,n.start_byte,lexical))
            stack.extend((c,owner,cls,lexical) for c in reversed(n.named_children))
        if capped:
            break

    edges, incoming, outgoing = [], defaultdict(list), defaultdict(list)
    for caller, key, line, base, cls, offset, lexical in calls:
        if key[0] in resolvers:
            targets, evidence = resolvers[key[0]].resolve(caller, key, offset)
        elif key[0] in SCOPED:
            targets, evidence = scope.resolve(lexical, key, base, cls)
        else:
            targets, evidence = definitions.get(key,()), "fallback"
        if len(targets) > 1:
            stats["ambiguous"] += 1
        if not targets:
            stats["shadowed" if evidence == "shadowed" else "unresolved"] += 1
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
        stats[evidence] += 1
    stats["truncated"] |= scope.partial or any(m.partial for m in resolvers.values())
    stats["edges"] = len(edges)
    stats["grammars"] = sorted(parsers)
    result = {"stats":stats, "edges":edges}
    if "symbol" in data:
        focus, symbol = data["focus"], data["symbol"]
        selection = re.fullmatch(r"(.+)@([1-9][0-9]{0,8})", symbol)
        if selection:
            symbol = selection[1]
        roots = [item for (lang, token), items in definitions.items()
                 if token == (symbol.casefold() if lang in {"powershell","fortran"} else symbol)
                 for item in items if item[0][0] == focus and (not selection or item[1] == int(selection[2]))]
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
