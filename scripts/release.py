"""Build the portable, editor and skills artifacts from a clean DevCore source tree."""
from pathlib import Path
import argparse
import hashlib
import json
import re
import subprocess
import sys
import zipfile

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("out", type=Path, help="empty output directory")
out = parser.parse_args().out.resolve()
if out == root or root in out.parents:
    sys.exit("Choose an empty directory outside this checkout.")
out.mkdir(exist_ok=True, parents=True)
if any(out.iterdir()):
    sys.exit("Output directory must be empty.")
version = json.loads((root / 'vscode/package.json').read_text('utf-8'))['version']
if not re.fullmatch(r'\d+\.\d+\.\d+',version):
    sys.exit("Expected a stable version.")
if subprocess.check_output(['node', 'devcore.mjs','--version'],cwd=root,text=True).strip() != version:
    sys.exit("Version mismatch.")

def pack(filename, files):
    with zipfile.ZipFile(out / filename, 'x') as archive:
        for path, target in sorted(files):
            source = root / path
            if source.resolve() != source or not source.is_file():
                sys.exit(f"Unsafe input: {path}")
            info = zipfile.ZipInfo(target)
            # Match the VSIX writer. Otherwise ZIP records the build host OS.
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info,source.read_bytes().replace(b'\r\n',b'\n'),zipfile.ZIP_DEFLATED)

def checksum(path):
    return hashlib.sha256(path.read_bytes()).hexdigest() + '  ' + path.name + '\n'

portable = ['lib/powershell.py','docs/POWERSHELL.md','lib/impact-reports.mjs','docs/IMPACT_NATIVE.md',
            'lib/nominal.py','lib/systems.py',
            'tests/nominal.test.mjs','tests/systems.test.mjs','tests/bindings.test.mjs',
            'lib/service-data.mjs','lib/service-mounts.mjs','lib/frameworks.mjs','lib/messaging.mjs','lib/http-client.mjs',
            'tests/frameworks.test.mjs','tests/messaging.test.mjs','tests/http-client.test.mjs',
            'docs/FRAMEWORKS.md','docs/MESSAGING.md','lib/impact.mjs','lib/services.mjs','tests/impact.test.mjs','tests/services.test.mjs',
            'docs/IMPACT.md','docs/SERVICES.md','docs/HISTORY.md','docs/SYMBOLS.md','LICENSE','SECURITY.md','devcore.mjs','lib/plan.mjs','lib/relations.mjs','lib/scan.mjs',
            'lib/mcp.mjs','lib/history.mjs','lib/predict.mjs','lib/languages.mjs','lib/aliases.mjs','lib/syntax.mjs','lib/syntax.py',
            'docs/IMPORTS.md','docs/ALIASES.md','docs/GRAPH.md','docs/PORTABLE.md','docs/PORTABLE_RU.md','docs/MCP.md',
            'tests/portable.test.mjs','tests/mcp.test.mjs','tests/history.test.mjs','tests/predict.test.mjs',
            'tests/languages.test.mjs','tests/aliases.test.mjs','tests/graph.test.mjs',
            'tests/syntax.test.mjs','tests/syntax.json']
pack(f'devcore-portable-{version}.zip',[(name,name) for name in portable] +
     [('bench/compare/impact_native.py','scripts/impact_native.py')])
skills = [(folder,folder.removeprefix('skills/')) for folder in
          sorted(p.relative_to(root).as_posix() for p in (root / 'skills').glob('albert-*/**/*')
                 if p.is_file() and p.suffix in ('.md','.json'))]
if len([p for p,t in skills if p.endswith('/SKILL.md')]) != 3:
    sys.exit("Check the skill bundle.")
skill_zip = f'devcore-skills-{version}.zip'
pack(skill_zip, skills + [('LICENSE','LICENSE')])
(out / f'devcore-skills-{version}.sha256').write_bytes(checksum(out / skill_zip).encode())
subprocess.run([sys.executable,str(root / 'scripts/package-vsix.py'),
                str(out / f'albert-devcore-{version}.vsix')],check=True)
manifest = ''.join(checksum(p) for p in sorted(out.iterdir()))
(out / 'SHA256SUMS.txt').write_bytes(manifest.encode())
print(manifest,end='')
