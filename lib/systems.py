"""Go package and Rust module call hints. All destinations are filtered numeric IDs."""
from collections import defaultdict
import re


def text(node, limit=256):
    if node and node.end_byte - node.start_byte <= limit:
        return node.text.decode("utf-8")
    return ""


def enclosing(node, kinds):
    for _ in range(32):
        node = node.parent
        if not node or node.type in kinds:
            return node
    return None


def simple_type(node):
    # Explicit, simple named types only. Do not guess from return types or traits.
    value = re.sub(r"^[*&]\s*(?:mut\s+)?", "", text(node))
    return value if re.fullmatch(r"\w+(?:(?:\.|::)\w+)*", value) else ""


def rust_uses(node, prefix="", depth=0):
    """Expand a bounded explicit use tree, including grouped aliases."""
    if not node or depth > 12:
        return
    if node.type in {"scoped_use_list", "use_list"}:
        if node.type == "scoped_use_list":
            path = text(node.child_by_field_name("path"))
            if not path:
                return
            prefix += path + "::"
            node = node.child_by_field_name("list")
        if node:
            for leaf in node.named_children:
                yield from rust_uses(leaf, prefix, depth+1)
        return
    alias = ""
    if node.type == "use_as_clause":
        alias = text(node.child_by_field_name("alias"))
        node = node.child_by_field_name("path")
    path = prefix + text(node)
    if path.endswith("::self"):
        path = path[:-6]
    if re.fullmatch(r"\w+(?:::\w+)*", path):
        yield alias or path.split("::")[-1], path


class Systems:
    def __init__(self, data):
        self.modules = data["modules"]
        self.packages = {}
        self.names = defaultdict(set)
        self.imports = defaultdict(list)
        self.aliases = {}
        self.declarations = defaultdict(list)
        self.calls = {}
        self.partial = False
        self.entries = 0
        self.active_file = None
        self.shadows = defaultdict(list)
        self.inline = 0
        self.implementations = []

    def store(self):
        self.entries += 1
        if self.entries > 100_000:
            self.partial = True
            return False
        return True

    def go_file(self, i):
        return self.modules[i].get(".", i), self.packages.get(i, "")

    def bind(self, n, identifier, declared=""):
        if not identifier or not self.store():
            return
        scope = enclosing(n, {"block", "function_item", "closure_expression", "func_literal",
                              "function_declaration", "method_declaration", "for_statement",
                              "if_statement", "expression_switch_statement", "source_file"})
        if not scope:
            self.partial = True
            return
        # The RHS of 'let x = x()' still sees the previous binding.
        self.shadows[identifier].append((n.end_byte, scope.end_byte, declared))

    def shadow(self, identifier, offset):
        options = self.shadows.get(identifier, [])
        while options and options[-1][1] <= offset:
            options.pop()
        for start, _, declared in reversed(options[-32:]):
            if start <= offset:
                return declared
        return None

    def visit(self, i, lang, n, owner, kind, token):
        if self.partial:
            return
        if self.active_file != i:
            self.active_file = i
            self.shadows.clear()
            self.inline = 0
            self.implementations.clear()
        if n.start_byte < self.inline:
            return
        field = n.child_by_field_name
        t = n.type
        go = lang == "go"
        while self.implementations and n.start_byte >= self.implementations[-1][0]:
            self.implementations.pop()
        impl = self.implementations[-1][1] if self.implementations else None
        if go and t == "package_clause":
            self.packages[i] = text(n.named_children[-1])
            folder, package = self.go_file(i)
            if not package.endswith("_test"):
                self.names[folder].add(package)
        elif go and t == "import_spec":
            spec = text(field("path"), 1024)[1:-1]
            alias = text(field("name"))
            if alias not in {".", "_"} and self.store():
                self.imports[i].append((alias, self.modules[i].get(spec)))
        elif not go and t == "use_declaration":
            for alias, path in rust_uses(field("argument")):
                if not self.store():
                    return
                if n.parent.type == "source_file":
                    self.imports[i].append((alias, path))
                else:
                    self.bind(n, alias)
        elif not go and t in {"mod_item", "trait_item"} and field("body"):
            # Inline module paths and trait dispatch need their own namespace.
            self.inline = n.end_byte
        elif not go and t == "impl_item":
            self.implementations.append((n.end_byte, "" if field("trait") else simple_type(field("type"))))
        elif go and t in {"parameter_declaration", "variadic_parameter_declaration", "var_spec", "const_spec"}:
            for ident in n.children_by_field_name("name"):
                self.bind(n, text(ident), simple_type(field("type")))
        elif go and t in {"short_var_declaration", "range_clause"}:
            lhs = field("left")
            if lhs:
                for ident in lhs.named_children:
                    if ident.type == "identifier":
                        self.bind(n, text(ident))
        elif not go and t in {"parameter", "let_declaration"}:
            pattern = field("pattern")
            if pattern and pattern.type == "identifier":
                self.bind(n, text(pattern), simple_type(field("type")))
        elif not go and t == "closure_parameters":
            for ident in n.named_children:
                if ident.type == "identifier":
                    self.bind(n, text(ident))
        if not token or kind not in {"call", "def"} or not self.store():
            return
        if kind == "def":
            if owner[1] != -1:
                self.bind(n, token)
                return
            receiver = ""
            if go and t == "method_declaration":
                args = field("receiver")
                receiver = simple_type(args.named_children[0].child_by_field_name("type")) if args and args.named_child_count else ""
                if not receiver:
                    return
            if impl is not None:
                if not impl:
                    return
                receiver = impl
            name = field("name") or n
            dest = self.go_file(i) if go else i
            self.declarations[dest, receiver, token].append(((i,n.start_byte),name.start_point.row+1))
        else:
            fn = field("function")
            if not fn:
                return
            path = text(fn)
            # A nested value such as package.client.Cost is a call through
            # client, never evidence for a top-level package.Cost.
            if not re.fullmatch(r"\w+(?:(?:::\w+)+|\.\w+)?", path):
                return
            first = re.split(r"::|\.", path, 1)[0]
            binding = impl if first in {"self", "Self"} and impl is not None else self.shadow(first, n.start_byte)
            self.calls[i,n.start_byte] = path, binding

    def imported(self, i, go):
        if i not in self.aliases:
            aliases = {}
            for name, target in self.imports[i]:
                if go:
                    choices = self.names.get(target, ())
                    if len(choices) == 1:
                        package = next(iter(choices))
                        name = name or package
                        target = target, package
                    else:
                        target = None
                if name:
                    aliases[name] = target if name not in aliases else None
            self.aliases[i] = aliases
        return self.aliases[i]

    def resolve(self, caller, key, offset):
        i = caller[0]
        lang, token = key
        path, binding = self.calls.get((i,offset), ("", None))
        if self.partial or not path:
            return [], "local"
        go = lang == "go"
        aliases = self.imported(i, go)
        dest = self.go_file(i) if go else i
        receiver = ""
        evidence = "local"
        if binding is not None:
            if not binding or "." not in path and "::" not in path:
                return [], "shadowed"
            receiver = binding
            evidence = "qualified"
            if go and "." in receiver:
                package, receiver = receiver.split(".",1)
                dest = aliases.get(package)
            elif not go:
                typed = aliases.get(receiver, receiver)
                if not typed:
                    return [], "shadowed"
                if "::" in typed:
                    module, receiver = typed.rsplit("::",1)
                    dest = self.modules[i].get(module)
        elif go and "." in path:
            dest = aliases.get(path.split(".")[0])
            evidence = "imported"
        elif not go:
            if "." in path:
                return [], "qualified"
            head, _, tail = path.partition("::")
            if head in aliases:
                prefix = aliases[head]
                if not prefix:
                    return [], "shadowed"
                path = prefix + ("::"+tail if tail else "")
            if "::" in path:
                module, token = path.rsplit("::",1)
                if module in self.modules[i]:
                    dest = self.modules[i][module]
                    evidence = "imported"
                elif "::" in module:
                    module, receiver = module.rsplit("::",1)
                    dest = self.modules[i].get(module)
                    evidence = "qualified"
                elif module != "self":
                    receiver = module
                    evidence = "qualified"
            else:
                token = path
        if dest is None or (go and dest != self.go_file(i) and not token[0].isupper()):
            return [], evidence
        return self.declarations.get((dest,receiver,token), ()), evidence
