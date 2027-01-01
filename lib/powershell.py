"""Static PowerShell command hints. Never load a module or invoke a shell."""
import re
from collections import defaultdict


def normalize(raw):
    """Retry a rejected tree with opaque arguments. Keep every byte offset.

    The pinned grammar misreads native flags as redirections or expressions,
    property lists as pipelines, and some escaped newlines as comment starts.
    Never use a token changed in this pass as a declaration or a call.
    """
    raw = re.sub(rb"(?i)(?<=\s)--(?:[a-z][\w-]*(?:=(?:[\w:.-]*(?:'[^'\r\n]*'|\$\w+)?)?)?)?(?=\s|$)",
                 lambda m: b'X'*len(m[0]), raw)
    raw = re.sub(rb"(?i)(?<=\s)-[a-z][a-z-]*\d+(?=\s|$)", lambda m:b'-'+b'x'*(len(m[0])-1), raw)
    raw = re.sub(rb"(?i)(?<=\s)-cnotin\b", b'-notin ', raw)
    raw = re.sub(rb"(?i)\b((?:Sort-Object|Group-Object|Format-Table|Export-ModuleMember -Function)[ \t]+)([\w, ]+)",
                 lambda m:m[1]+m[2].replace(b",", b" "), raw)
    return re.sub(rb"\x60[rnt]", b"..", raw)


def literal_list(value):
    """Read an explicit export list. Unknown patterns grant no visibility."""
    value = value.strip()
    if value.startswith("@(") and value.endswith(")"):
        value = value[2:-1]
    result = set()
    for part in value.split(","):
        match = re.fullmatch(r"""(['"]?)([\w-]+|\*)\1""", part.strip())
        if not match:
            return set()
        result.add(match[2].casefold())
    return result


class PowerShell:
    def __init__(self, data):
        self.modules = data["modules"]
        self.files = data["files"]
        self.partial = False
        self.local = defaultdict(list)
        self.public = defaultdict(list)
        self.imports = defaultdict(set)
        self.parents = {}
        self.exports = {}
        self.explicit = set()
        self.lookups = 0

    def parse(self, parser, raw, stats):
        self.raw = raw
        tree = parser.parse(raw)
        if tree.root_node.has_error:
            retry = normalize(raw)
            if retry != raw:
                tree = parser.parse(retry)
                if not tree.root_node.has_error:
                    stats["powershellNormalized"] += 1
        return tree

    def visit(self, i, lang, n, owner, kind, token):
        line = n.start_point.row + 1
        if self.files[i][0] == "psd1":
            # Module manifests describe visibility, never executable callers.
            if n.type == "hash_entry":
                entry = self.raw[n.start_byte:min(n.end_byte, n.start_byte+4096)].decode("utf8", "ignore")
                if re.match(r"(?i)(RootModule|ModuleToProcess)\s*=", entry):
                    self.imports[i,-1].add(self.modules[i].get(str(line)))
                if re.match(r"(?i)FunctionsToExport\s*=", entry):
                    self.exports[i] = literal_list(entry.split("=",1)[1]) if n.end_byte-n.start_byte <= 4096 else set()
            return None, None, None
        if n.type == "function_statement":
            target = next((x for x in n.named_children if x.type=="function_name"), None)
        elif n.type == "command":
            target = n.child_by_field_name("command_name")
            if n.children and n.children[0].text == b"." or target and target.text.lower() == b"import-module":
                self.explicit.add(i)
                self.imports[owner].add(self.modules[i].get(str(line)))
                return None, None, None
        else:
            return None, None, None
        if not target or target.end_byte-target.start_byte > 256:
            return None, None, None
        raw = self.raw[target.start_byte:target.end_byte]
        if target.text != raw:
            return None, None, None
        name = raw.decode("utf8").casefold()
        if not re.fullmatch(r"[\w][\w-]*", name):
            return None, None, None
        if n.type == "function_statement":
            child = i,n.start_byte
            self.parents[child] = owner
            self.local[owner,name].append((child,line))
            if owner[1] == -1 and self.files[i][0] == "ps1":
                self.public[name].append((child,line))
            return "def", name, line
        if name == "export-modulemember":
            self.exports.setdefault(i,set())
            if n.end_byte-n.start_byte <= 4096:
                body = self.raw[n.start_byte:n.end_byte].decode("utf8")
                match = re.fullmatch(r"(?is)Export-ModuleMember\s+(?:-Function\s+)?(.+)",body)
                if match:
                    self.exports[i].update(literal_list(match[1]))
            return None, None, None
        return "call", name, line

    def imported(self, owner, name):
        found = set()
        for module in self.imports.get(owner, ()):
            if module is None:
                continue
            self.lookups += 1
            if self.lookups > 1_000_000:
                self.partial = True
                return ()
            if self.files[module][0] == "psd1":
                if not self.visible(module,name):
                    continue
                roots = self.imports.get((module,-1), ())
                if len(roots) != 1:
                    continue
                module = next(iter(roots))
            if module is not None and self.visible(module,name):
                found.update(self.local.get(((module,-1),name), ())[:2])
            if len(found)>1:
                break
        return list(found)

    def visible(self, module, name):
        names = self.exports.get(module)
        return names is None or "*" in names or name in names

    def resolve(self, owner, key, offset):
        name = key[1]
        for _ in range(32):
            local = self.local.get((owner,name))
            if local:
                return local, "local"
            imported = self.imported(owner,name)
            if imported:
                return imported, "imported"
            if owner[1] == -1:
                if owner[0] in self.explicit:
                    return (), "unresolved"
                return self.public.get(name,()), "fallback"
            owner = self.parents[owner]
        self.partial = True
        return (), "unresolved"
