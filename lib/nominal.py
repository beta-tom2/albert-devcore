"""Conservative source-level links for Java, C# and Kotlin, over admitted ASTs."""
import re
from collections import defaultdict

IDENT = r"[^\W\d]\w*"
PATH = rf"{IDENT}(?:\.{IDENT})*"
TYPES = {"class_declaration", "struct_declaration", "interface_declaration",
         "object_declaration", "record_declaration", "enum_declaration"}
SCOPES = TYPES | {"block", "method_declaration", "function_declaration", "constructor_declaration",
                  "lambda_expression", "lambda_literal", "anonymous_method_expression", "for_statement"}
PARAMS = {"parameter", "formal_parameter", "class_parameter", "catch_formal_parameter"}
ARGS = {"value_arguments", "argument_list"}
FOREIGN = {"lambda_expression", "lambda_literal", "anonymous_method_expression", "local_function_statement"}


def text(n):
    return n.text.decode("utf8") if n and n.end_byte-n.start_byte <= 512 else ""


def child(n, *types):
    if n and n.named_child_count <= 128:
        return next((c for c in n.named_children if c.type in types), None)


def join(prefix, suffix):
    return prefix+"."+suffix if prefix else suffix


def typename(node):
    if node.type in {"parameter", "class_parameter", "variable_declaration"} and ":" in text(node):
        t = text(node).partition(":")[2].strip().split("=", 1)[0].strip()
    else:
        t = text(node.child_by_field_name("type"))
    return t if t and t != "var" and re.fullmatch(PATH,t) else None


def signature(node):
    args = node.child_by_field_name("parameters") or child(node,"function_value_parameters","parameter_list","formal_parameters")
    if args is None or args.named_child_count > 32:
        return None
    return tuple(typename(p) for p in args.named_children if p.type in PARAMS or p.type == "spread_parameter")


def argument_type(n):
    value = text(n)
    if re.fullmatch(r"\d+", value):
        return "int"
    if value.startswith('"'):
        return "string"
    if value in ("true", "false"):
        return "bool"
    return None


def normalize(t):
    return {"Int":"int","String":"string","Boolean":"bool","boolean":"bool"}.get(t,t)


def call_info(n, lang):
    if lang == "java":
        obj = n.child_by_field_name("object")
        prefix = text(obj) if obj else None
        method = text(n.child_by_field_name("name"))
    else:
        fn = n.child_by_field_name("function") or n.named_child(0)
        prefix, _, method = text(fn).rpartition(".")
        prefix = prefix or None
    args = n.child_by_field_name("arguments") or child(n,*ARGS) or child(child(n,"call_suffix"),"value_arguments")
    if not args or args.named_child_count > 32 or not re.fullmatch(IDENT,method):
        return None
    if prefix is not None and not re.fullmatch(PATH,prefix):
        return None
    return prefix, method, tuple(argument_type(a) for a in args.named_children if not a.type.endswith("comment"))


class Nominal:
    def __init__(self, data):
        self.partial = False
        self.packages = defaultdict(str)
        self.names = defaultdict(dict)
        self.wild = defaultdict(set)
        self.bases = {}
        self.methods = defaultdict(list)
        self.vars = defaultdict(list)
        self.calls = {}
        self.count = 0

    def context(self, i, node):
        outer = node.parent
        parts, local, scope = [], False, None
        for _ in range(48):
            if not outer:
                return join(self.packages[i], ".".join(reversed(parts))).rstrip("."), local, scope
            if outer.type in TYPES or outer.type == "namespace_declaration":
                label = text(outer.child_by_field_name("name") or child(outer,"type_identifier","simple_identifier","identifier","qualified_name"))
                if not label:
                    return None, True, None
                parts.append(label)
            if outer.type in FOREIGN:
                local = True
            if not scope and outer.type in SCOPES:
                scope = outer
            outer = outer.parent
        self.partial = True
        return None, True, None

    def use(self, i, lang, n):
        value = text(n).strip().rstrip(";").strip()
        match = re.fullmatch(rf"(?:global\s+)?(?:import|using)\s+(static\s+)?(?:({IDENT})\s*=\s*)?({PATH})(\.\*)?(?:\s+as\s+({IDENT}))?",value)
        if not match:
            return
        static, alias, target, wildcard, rename = match.groups()
        if wildcard or (lang=="csharp" and not alias):
            self.wild[i].add(target)
        else:
            local = alias or rename or target.rsplit(".",1)[-1]
            if self.names[i].setdefault(local,target) != target:
                self.names[i][local] = None

    def variable(self,i,n,scope):
        if not scope:
            return
        key = text(n.child_by_field_name("name") or child(n,"simple_identifier","identifier"))
        if not key:
            return
        decl = n.parent if n.type == "variable_declarator" else n
        typ = typename(decl)
        if not typ:
            value = n.child_by_field_name("value") or child(n,"object_creation_expression")
            if value and value.type=="object_creation_expression":
                typ = typename(value)
        start = scope.start_byte if scope.type in TYPES or n.type in PARAMS else n.start_byte
        self.vars[i,key].append((start,scope.end_byte,typ))

    def visit(self,i,lang,n,owner,kind,token):
        k = n.type
        if k not in TYPES | PARAMS | {"package_declaration","package_header","file_scoped_namespace_declaration",
                "import_declaration","import_header","using_directive","import","variable_declarator","variable_declaration"} and not kind:
            return
        self.count += 1
        if self.count > 200_000:
            self.partial = True
            return
        if k in {"package_declaration","package_header","file_scoped_namespace_declaration"}:
            match = re.match(rf"(?:namespace|package)\s+({PATH})",text(n))
            if match:
                self.packages[i] = match[1]
            return
        if k in {"import_declaration","import_header","using_directive","import"}:
            self.use(i,lang,n)
            return
        context, nested, scope = self.context(i,n)
        if context is None or nested:
            return
        if k in TYPES:
            local = text(n.child_by_field_name("name") or child(n,"type_identifier","simple_identifier","identifier"))
            base = n.child_by_field_name("superclass") or child(n,"base_list","delegation_specifiers","delegation_specifier")
            match = re.fullmatch(rf"(?:extends\s+|:\s*)?({PATH})(?:\(\))?",text(base))
            if match and local:
                self.bases[lang,join(context,local)] = i,match[1]
            return
        if k in PARAMS or k == "variable_declarator" or (lang=="kotlin" and k=="variable_declaration"):
            self.variable(i,n,scope)
            return
        if kind=="def" and token:
            params = signature(n)
            if params is not None:
                name = n.child_by_field_name("name") or child(n,"simple_identifier","identifier") or n
                self.methods[lang,context,token,len(params)].append((((i,n.start_byte),name.start_point.row+1),params))
        elif kind=="call":
            info = call_info(n,lang)
            if info:
                self.calls[i,n.start_byte] = context,info
                return "call",info[1],n.start_point.row+1

    def candidates(self,i,typ):
        first,_,tail = typ.partition(".")
        if first in self.names[i]:
            dest = self.names[i][first]
            return {join(dest,tail) if tail else dest} if dest else set()
        if "." in typ:
            return {typ}
        if len(self.wild[i])>32:
            self.partial = True
            return set()
        return {join(base,typ) for base in self.wild[i] | {self.packages[i]}}

    def lookup(self,lang,contexts,token,args):
        items = []
        for context in contexts:
            for _ in range(8):
                choices = self.methods.get((lang,context,token,len(args)))
                if choices:
                    if len(choices)>128:
                        self.partial = True
                        return []
                    for item,signature in choices:
                        if all(not actual or not declared or actual==normalize(declared)
                               for actual,declared in zip(args,signature)):
                            items.append(item)
                    break
                parent = self.bases.get((lang,context))
                if not parent:
                    break
                candidates = self.candidates(*parent)
                if len(candidates)!=1:
                    break
                context = next(iter(candidates))
        return items

    def resolve(self,caller,key,offset):
        i,lang = caller[0],key[0]
        record = self.calls.get((i,offset))
        if not record:
            return [],"qualified"
        context,(receiver,token,args) = record
        bindings = self.vars.get((i,receiver or token),())
        if len(bindings)>256:
            self.partial=True
            return [],"shadowed"
        matches = [v for v in bindings if v[0]<=offset<v[1]]
        if matches:
            typ = max(matches,key=lambda v:v[0])[2]
            if not typ or not receiver:
                return [],"shadowed"
            return self.lookup(lang,self.candidates(i,typ),token,args),"qualified"
        if receiver and receiver!="this":
            return self.lookup(lang,self.candidates(i,receiver),token,args),"qualified"
        local = self.lookup(lang,{context},token,args)
        if local or receiver:
            return local,"local"
        if token in self.names[i]:
            target = self.names[i][token]
            if target:
                base,_,actual = target.rpartition(".")
                return self.lookup(lang,{base},actual,args),"imported"
            return [],"shadowed"
        if len(self.wild[i])>32:
            self.partial=True
            return [],"imported"
        return self.lookup(lang,self.wild[i],token,args),"imported"
