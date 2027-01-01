"""Score exact declaration lines or check the generated programs with local compilers.

Default: DEVCORE_TEST_PYTHON=/absolute/path/to/python python3 -B bench/compare/symbol_matrix.py
Oracle:  python3 -B bench/compare/symbol_matrix.py --verify
Only the latter executes code, exclusively from the built-in synthetic fixtures.
Use a disposable, unprivileged Linux runner with the compilers installed.
"""
import argparse
from collections import defaultdict
from dataclasses import asdict
from hashlib import sha256
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
from symbol_cases import build, LANGUAGES

ROOT = Path(__file__).resolve().parents[2]
PROGRAM = """
import {readFileSync} from "node:fs";
import {syntaxHints} from "./lib/syntax.mjs";
const files = JSON.parse(readFileSync(0,'utf8'));
const records = Object.entries(files).map(([path,text])=>({path,text,reasons:[]}));
console.log(JSON.stringify(syntaxHints(process.argv[1],records)));
"""


def measure(fixture):
    python = os.environ.get("DEVCORE_TEST_PYTHON", sys.executable)
    raw = subprocess.run(["node", "--input-type=module", "-e", PROGRAM, "--", python],
                         cwd=ROOT, input=json.dumps(fixture.files), text=True, check=True,
                         stdout=subprocess.PIPE, timeout=45)
    result = json.loads(raw.stdout)
    if result["stats"]["errors"] or result["stats"]["truncated"]:
        raise ValueError(f'Incomplete analysis: {result["stats"]}')
    return score(fixture, result["edges"])


def score(fixture, edges):
    """Count every cross-file proposal on a scored line. Wrong destinations
    incur both a false positive and a missed true call. Local edges are
    outside the task. Extra cross-file links elsewhere are reported separately.
    """
    proposals = defaultdict(list)
    for e in edges:
        if e["from"] != e["to"]:
            proposals[e["from"],e["line"]].append((e["to"],e["definition"]))
    hits = proposed = rejected = positives = negatives = 0
    misses = []
    for kind, path, line, target, definition in fixture.probes:
        found = proposals.pop((path,line),[])
        proposed += len(found)
        if target:
            positives += 1
            if (target,definition) in found:
                hits += 1
                found.remove((target,definition))
                if not found:
                    continue
        else:
            negatives += 1
            if not found:
                rejected += 1
                continue
        misses.append([kind,path,line,target,definition,found])
    if positives != 50 or negatives != 25:
        raise ValueError("Invalid probe count")
    return dict(positives=positives, negatives=negatives, correct=hits, proposed=proposed,
                false_positives=proposed-hits, false_negatives=positives-hits,
                rejected=rejected, precision=hits/proposed if proposed else None,
                recall=hits/positives, unscored_edges=sum(map(len,proposals.values())),
                errors=misses)


def verify(ext, fixture):
    """Verify actual bound return values including all decoys on a local toolchain."""
    with tempfile.TemporaryDirectory(prefix="devcore-markers-") as tmp:
        base = Path(tmp)
        for path, contents in {**fixture.files, **fixture.driver}.items():
            file = base / path
            file.parent.mkdir(parents=True,exist_ok=True)
            file.write_text(contents,encoding="utf-8")
        env = dict(os.environ, GOWORK="off", GOPROXY="off", GOTOOLCHAIN="local",
                   DOTNET_CLI_TELEMETRY_OPTOUT="1", DOTNET_NOLOGO="1",
                   DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE="1")
        sources = [k for k in (*fixture.files, *fixture.driver) if k.endswith("."+ext)]

        def run(*cmd):
            proc = subprocess.run(cmd, cwd=base, env=env, text=True, stdout=subprocess.PIPE,
                                  stderr=subprocess.STDOUT, timeout=90)
            if proc.returncode:
                raise RuntimeError(f"{cmd[0]} failed: {proc.stdout[-2800:]}")
            return proc.stdout.strip()

        if ext == "py":
            output = run(sys.executable,"-B","-E","-s","run.py")
        elif ext in ("js","ts","tsx"):
            if ext != "js":
                run("tsc","--target","es2020","--module","es2020","--jsx","react",
                    "--jsxFactory","create","--strict","false","--skipLibCheck","--noEmitOnError",*sources)
            output = run("node","run.js")
        elif ext == "go":
            output = run("go","run",".")
        elif ext == "rs":
            run("rustc","--edition=2021","main.rs","-o","run")
            output = run("./run")
        elif ext == "java":
            run("javac","-proc:none",*sources)
            output = run("java","-cp",".","Run")
        elif ext == "kt":
            run("kotlinc",*sources,"-include-runtime","-d","run.jar")
            output = run("java","-jar","run.jar")
        else:
            version = int(run("dotnet","--version").split(".")[0])
            (base/"verify.csproj").write_text(
                '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType>'
                f'<TargetFramework>net{version}.0</TargetFramework></PropertyGroup></Project>',encoding="utf-8")
            (base/"NuGet.Config").write_text(
                '<configuration><packageSources><clear /></packageSources></configuration>',encoding="utf-8")
            run("dotnet","build","verify.csproj","--nologo","-o","out")
            output = run("dotnet","out/verify.dll")
        if output.split() != list(map(str,range(101,176))):
            raise ValueError(f"Marker mismatch for {ext}: {output[:400]}")
        return {"verified":75}


def check(ext):
    f = build(ext)
    expected = []
    for i,(_,src,line,dst,decl) in enumerate(f.probes):
        if dst:
            if str(101+i) not in f.files[dst].splitlines()[decl-1]:
                raise ValueError("Declaration and marker disagree")
            expected.append(dict(zip(("from","line","to","definition"),(src,line,dst,decl))))
    if score(f,expected)["correct"] != 50:
        raise ValueError("Positive control failed")
    _,src,line,_,_ = f.probes[-1]
    result = score(f,expected[1:]+[dict(expected[0],definition=999),dict(expected[0],**{"from":src,"line":line})])
    if (result["correct"],result["false_positives"],result["rejected"]) != (49,2,24):
        raise ValueError("Negative controls failed")
    return f


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--verify",action="store_true",help="Compile and execute only generated probes")
    mode.add_argument("--labels",action="store_true",help="Dump generated fixtures and labels")
    mode.add_argument("--check",action="store_true",help="Check labels and scorer without a compiler or parser")
    parser.add_argument("--only",nargs="+",choices=LANGUAGES,default=LANGUAGES)
    args = parser.parse_args()
    output = {}
    for ext in args.only:
        f = check(ext)
        encoded = json.dumps(asdict(f),sort_keys=True,separators=(",",":")).encode()
        row = dict(fixture=sha256(encoded).hexdigest())
        if args.labels:
            row.update(asdict(f))
        elif args.verify:
            row.update(verify(ext,f))
        elif not args.check:
            row.update(measure(f))
        output[ext] = row
    print(json.dumps(output,separators=(",",":")))
